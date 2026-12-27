// Renderer + post-processing stack (ambient occlusion, bloom, filmic tone mapping, SMAA, vignette).
import * as THREE from 'three';
import { EffectComposer, RenderPass, EffectPass, BloomEffect, SMAAEffect, SMAAPreset, ToneMappingEffect, ToneMappingMode, VignetteEffect, HueSaturationEffect, BrightnessContrastEffect, GodRaysEffect, KernelSize } from 'postprocessing';
import { N8AOPostPass } from 'n8ao';
import { FrameGate } from './frame-gate.mjs';

const DRAW_BUFFER_LIMITS = {
  high: { pixelRatio: 1.75, pixels: 3000000 },
  medium: { pixelRatio: 1.25, pixels: 1800000 },
  low: { pixelRatio: 1, pixels: 1250000 },
};

class VisibleGodRays extends GodRaysEffect {
  update(renderer, input, dt) {
    if (this.blendMode.opacity.value > 0) super.update(renderer, input, dt);
  }
}

export class Renderer {
  constructor(canvas) {
    const r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: true });
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.NoToneMapping;
    r.shadowMap.enabled = true;
    // Reflections and the AO transparency passes reuse the main scene's shadow maps.
    r.shadowMap.autoUpdate = false;
    // Count the scene, shadow, and post-process draws together for the FPS display.
    r.info.autoReset = false;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.r = r;
    this.frameGate = new FrameGate(r.getContext());
    canvas.addEventListener('webglcontextlost', () => this.frameGate.reset());
    this.quality = 'high';
    this.composer = null;
  }
  async prepareEffects() {
    // The default SMAA constructor loads these lookup images after setup.
    // Decode them first so that the loading screen can draw the complete effect.
    this.smaaImages = await Promise.all([SMAAEffect.searchImageDataURL, SMAAEffect.areaImageDataURL].map(async (url) => {
      const image = new Image();
      image.src = url;
      await image.decode();
      return image;
    }));
  }
  setup(scene, camera, quality) {
    this.frameGate.reset();
    this.scene = scene; this.camera = camera; this.quality = quality;
    if (this.composer) this.composer.dispose();
    if (this.sunMesh) {
      this.sunMesh.geometry.dispose();
      this.sunMesh.material.dispose();
      this.sunMesh = null;
    }
    const r = this.r;
    const shadows = quality !== 'low';
    if (r.shadowMap.enabled !== shadows) {
      r.shadowMap.enabled = shadows;
      scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => { m.needsUpdate = true; }); });
    }
    const composer = new EffectComposer(r, { frameBufferType: THREE.HalfFloatType });
    this.renderPass = new RenderPass(scene, camera);
    composer.addPass(this.renderPass);
    const w = innerWidth, h = innerHeight;
    if (quality !== 'low') {
      const ao = new N8AOPostPass(scene, camera, w, h);
      ao.configuration.aoRadius = 3.2;
      ao.configuration.distanceFalloff = 1.2;
      ao.configuration.intensity = 2.6;
      ao.configuration.aoSamples = quality === 'high' ? 16 : 8;
      ao.configuration.denoiseSamples = quality === 'high' ? 8 : 4;
      ao.configuration.denoiseRadius = 10;
      // Depth-aware upsampling preserves contact edges while tracing one quarter as many pixels.
      ao.configuration.halfRes = true;
      ao.configuration.gammaCorrection = false;
      ao.configuration.color = new THREE.Color(0, 0, 0);
      composer.addPass(ao);
      this.ao = ao;
    } else this.ao = null;
    // sun shafts: a sun disc far along the sun direction, occluded by the scene's depth, smeared radially
    this.godRays = null;
    if (quality !== 'low') {
      this.sunMesh = new THREE.Mesh(new THREE.SphereGeometry(95, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffd9a8, transparent: true, fog: false, depthWrite: false }));
      this.godRays = new VisibleGodRays(camera, this.sunMesh, { density: 0.96, decay: 0.94, weight: 0.6, exposure: 0.85, samples: quality === 'high' ? 60 : 40, resolutionScale: 0.5, blur: true, kernelSize: KernelSize.SMALL });
      this.godRays.blendMode.opacity.value = 0;
    }
    this.bloom = new BloomEffect({ mipmapBlur: true, luminanceThreshold: 0.92, luminanceSmoothing: 0.25, intensity: 0.85, radius: 0.72 });
    this.tone = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC });
    this.vignette = new VignetteEffect({ darkness: 0.42, offset: 0.32 });
    this.grade = new HueSaturationEffect({ saturation: 0.08 });
    this.contrast = new BrightnessContrastEffect({ contrast: 0.04 });
    composer.addPass(this.godRays ? new EffectPass(camera, this.godRays, this.bloom, this.grade, this.contrast, this.vignette, this.tone) : new EffectPass(camera, this.bloom, this.grade, this.contrast, this.vignette, this.tone));
    const preset = quality === 'high' ? SMAAPreset.HIGH : SMAAPreset.MEDIUM;
    const smaa = this.smaaImages ? new SMAAEffect(...this.smaaImages, preset) : new SMAAEffect({ preset });
    composer.addPass(new EffectPass(camera, smaa));
    this.composer = composer; this.current = scene;
    this.resize(true);
  }
  setScene(s) {
    if (this.current === s) return; this.current = s;
    if (this.renderPass) this.renderPass.mainScene = s;
    if (this.ao) this.ao.scene = s;
    this.scene = s;
  }
  // place the shaft source along the sun direction from the camera; strength 0..1 fades the effect
  setSun(dir, strength, color) {
    if (!this.godRays || !this.camera) return;
    const visibleStrength = strength >= 0.003 ? strength : 0;
    this.godRays.blendMode.opacity.value = visibleStrength;
    if (!visibleStrength) return;
    this.sunMesh.position.copy(this.camera.position).addScaledVector(dir, 3800);
    if (color) this.sunMesh.material.color.copy(color);
  }
  setExposure(exposure, night = 0, brightness = 1) {
    // The daytime contrast curve clips the darkest 2% of linear light to
    // black. Relax it after sunset, before tone mapping, to retain detail.
    this.contrast.contrast = 0.04 - 0.045 * night;
    this.r.toneMappingExposure = exposure * (1 + night * (brightness - 1));
  }
  resize(force = false) {
    const width = Math.max(1, innerWidth), height = Math.max(1, innerHeight);
    const { pixelRatio, pixels } = DRAW_BUFFER_LIMITS[this.quality] ?? DRAW_BUFFER_LIMITS.medium;
    const ratio = Math.min(devicePixelRatio || 1, pixelRatio, Math.sqrt(pixels / (width * height)));
    const changedRatio = this.r.getPixelRatio() !== ratio;
    if (!force && !changedRatio && this.width === width && this.height === height) return;
    this.width = width;
    this.height = height;
    if (changedRatio) this.r.setPixelRatio(ratio);
    if (this.camera) { this.camera.aspect = width / height; this.camera.updateProjectionMatrix(); }
    if (this.composer) this.composer.setSize(width, height, false);
    else this.r.setSize(width, height, false);
  }
  render(dt) {
    this.r.info.reset();
    this.r.shadowMap.needsUpdate = this.r.shadowMap.enabled;
    if (this.composer) this.composer.render(dt);
    else this.r.render(this.scene, this.camera);
  }
  async waitForGpu() {
    const gl = this.r.getContext();
    const contextLost = 'WebGL context lost while preparing the first frame';
    if (gl.isContextLost()) throw new Error(contextLost);
    const fence = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!fence) {
      // WebGL 1 has no GPU fences.
      gl.finish();
      if (gl.isContextLost()) throw new Error(contextLost);
      return;
    }
    gl.flush();
    try {
      for (;;) {
        if (gl.isContextLost()) throw new Error(contextLost);
        const status = gl.clientWaitSync(fence, 0, 0);
        if (status === gl.ALREADY_SIGNALED || status === gl.CONDITION_SATISFIED) return;
        if (status !== gl.TIMEOUT_EXPIRED) throw new Error('WebGL could not confirm the first frame was drawn');
        await new Promise(requestAnimationFrame);
      }
    } finally {
      gl.deleteSync(fence);
    }
  }
}
