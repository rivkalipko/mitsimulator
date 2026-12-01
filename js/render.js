// Renderer + post-processing stack (ambient occlusion, bloom, filmic tone mapping, SMAA, vignette).
import * as THREE from 'three';
import { EffectComposer, RenderPass, EffectPass, BloomEffect, SMAAEffect, SMAAPreset, ToneMappingEffect, ToneMappingMode, VignetteEffect, HueSaturationEffect, BrightnessContrastEffect, GodRaysEffect, KernelSize } from 'postprocessing';
import { N8AOPostPass } from 'n8ao';

export class Renderer {
  constructor(canvas) {
    const r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: true });
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.NoToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.r = r;
    this.quality = 'high';
    this.composer = null;
  }
  setup(scene, camera, quality) {
    this.scene = scene; this.camera = camera; this.quality = quality;
    if (this.composer) { this.composer.dispose(); this.composer = null; }
    const r = this.r;
    const dpr = Math.min(devicePixelRatio || 1, quality === 'high' ? 1.75 : quality === 'medium' ? 1.25 : 1);
    r.setPixelRatio(dpr);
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
      ao.configuration.halfRes = quality !== 'high';
      ao.configuration.gammaCorrection = false;
      ao.configuration.color = new THREE.Color(0, 0, 0);
      composer.addPass(ao);
      this.ao = ao;
    } else this.ao = null;
    // sun shafts: a sun disc far along the sun direction, occluded by the scene's depth, smeared radially
    this.sunMesh = new THREE.Mesh(new THREE.SphereGeometry(95, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffd9a8, transparent: true, fog: false, depthWrite: false }));
    this.godRays = quality !== 'low' ? new GodRaysEffect(camera, this.sunMesh, { density: 0.96, decay: 0.94, weight: 0.6, exposure: 0.85, samples: quality === 'high' ? 60 : 40, resolutionScale: 0.5, blur: true, kernelSize: KernelSize.SMALL }) : null;
    if (this.godRays) this.godRays.blendMode.opacity.value = 0;
    this.bloom = new BloomEffect({ mipmapBlur: true, luminanceThreshold: 0.92, luminanceSmoothing: 0.25, intensity: 0.85, radius: 0.72 });
    this.tone = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC });
    this.vignette = new VignetteEffect({ darkness: 0.42, offset: 0.32 });
    this.grade = new HueSaturationEffect({ saturation: 0.08 });
    this.contrast = new BrightnessContrastEffect({ contrast: 0.04 });
    composer.addPass(this.godRays ? new EffectPass(camera, this.godRays, this.bloom, this.grade, this.contrast, this.vignette, this.tone) : new EffectPass(camera, this.bloom, this.grade, this.contrast, this.vignette, this.tone));
    composer.addPass(new EffectPass(camera, new SMAAEffect({ preset: quality === 'high' ? SMAAPreset.HIGH : SMAAPreset.MEDIUM })));
    this.composer = composer; this.current = scene;
    this.resize();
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
    this.sunMesh.position.copy(this.camera.position).addScaledVector(dir, 3800);
    if (color) this.sunMesh.material.color.copy(color);
    this.godRays.blendMode.opacity.value = strength;
  }
  setExposure(e) { this.r.toneMappingExposure = e; if (this.tone) this.tone.exposure = e; }
  resize() {
    const w = innerWidth, h = innerHeight;
    this.r.setSize(w, h, false);
    if (this.camera) { this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
    this.composer?.setSize(w, h, false);
  }
  render(dt) {
    if (this.composer) this.composer.render(dt);
    else this.r.render(this.scene, this.camera);
  }
}
