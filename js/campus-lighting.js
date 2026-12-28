// One filtered lookup for the campus lamp field, including the taller lights
// over the Harvard Bridge roadway. Bake horizontal falloff and direction at
// load time. Height and the receiving surface normal are evaluated in-game,
// so the same light reaches the pavement, a passing rider and nearby walls.
import * as THREE from 'three';
import { campusShadows, DISTANT_SHADE, APPLY_SHADE } from './campus-shadows.js';

function lampField(world) {
  const cell = 1.5, pad = 24;
  const x0 = world.bounds.x0 - pad, z0 = world.bounds.z0 - pad;
  const width = Math.ceil((world.bounds.x1 + pad - x0) / cell);
  const height = Math.ceil((world.bounds.z1 + pad - z0) / cell);
  const pixels = new Uint8Array(width * height * 4);
  const pts = world.lampPts;
  for (let i = 0; i < pts.length; i += 2) {
    const head = world.bridgeLampHeads?.[i / 2 - world.roadLampCount];
    const x = head?.x ?? pts[i], z = head?.z ?? pts[i + 1];
    const y = head?.y ?? world.gradeAt(x, z) + 4.42;
    const reach = head ? 20 : 13, h = head ? 8.15 : 4.42;
    const cx = (x - x0) / cell - 0.5, cz = (z - z0) / cell - 0.5;
    const radius = reach / cell;
    for (let row = Math.max(0, Math.ceil(cz - radius)); row <= Math.min(height - 1, cz + radius); row++) {
      const dz = (cz - row) * cell;
      for (let col = Math.max(0, Math.ceil(cx - radius)); col <= Math.min(width - 1, cx + radius); col++) {
        const dx = (cx - col) * cell, r2 = dx * dx + dz * dz;
        if (r2 >= reach * reach) continue;
        const weight = (1 - (r2 / (reach * reach)) ** 2) ** 2 / (1 + r2 / (h * h));
        const energy = Math.round((head ? 115 : 142) * weight);
        if (!energy) continue;
        const j = 4 * (row * width + col);
        // A weighted mean direction prevents a seam between adjoining lamps.
        const old = pixels[j + 3], total = old + energy;
        pixels[j] = Math.round((old * pixels[j] + energy * (128 + dx * 6)) / total);
        pixels[j + 1] = Math.round((old * pixels[j + 1] + energy * (128 + dz * 6)) / total);
        pixels[j + 2] = Math.min(255, Math.round((old * pixels[j + 2] + energy * (y + 4) * 12) / total));
        pixels[j + 3] = Math.min(255, total);
      }
    }
  }
  const map = new THREE.DataTexture(pixels, width, height);
  map.minFilter = map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return { map, transform: new THREE.Vector4(x0, z0, 1 / (width * cell), 1 / (height * cell)) };
}

const STREET = /* glsl */`
uniform sampler2D uLampField;
uniform vec4 uLampTransform;
uniform float uCampusLights;

vec3 streetLight(vec3 p, vec3 n) {
  if (p.y > 14.0 || p.y < -1.0) return vec3(0.0);
  vec4 lamp = texture2D(uLampField, (p.xz - uLampTransform.xy) * uLampTransform.zw);
  vec2 dxz = (lamp.rg * 255.0 - 128.0) / 6.0;
  float dy = lamp.b * 21.25 - 4.0 - p.y;
  vec3 toLight = vec3(dxz.x, dy, dxz.y);
  float incidence = max(0.0, dot(toLight, n)) * inversesqrt(max(1.0, dot(toLight, toLight)));
  return vec3(1.0, 0.66, 0.37) * (4.0 * lamp.a * smoothstep(0.0, 2.0, dy) * incidence);
}
`;

const ARCHITECTURE = /* glsl */`
uniform vec4 uDome;
uniform vec4 uCourt, uMassAve;

// Grazing light catches the flutes, bases, capitals and engraved friezes.
// The direction is derived from the entrance frame, including its rotation.
float colonnade(vec3 p, vec3 n, vec4 frame, float width, float base, float cornice) {
  vec2 v = p.xz - frame.xy;
  float side = dot(v, vec2(frame.w, -frame.z));
  float depth = dot(v, frame.zw);
  float mask = (1.0 - smoothstep(width - 2.4, width + 2.4, abs(side))) *
     smoothstep(-1.0, 1.35, depth) * (1.0 - smoothstep(5.6, 8.2, depth));
  if (mask <= 0.0) return 0.0;
  float front = dot(n.xz, frame.zw);
  float raking = max(0.0, front * 0.78 - n.y * 0.63);
  float y = (p.y - base) / (cornice - base);
  float shafts = 0.23 + 1.25 / (1.0 + 9.0 * y * y);
  float frieze = 0.50 * smoothstep(0.78, 1.0, y);
  float bounce = 0.15 + 0.28 * max(n.y, 0.0);
  return mask * (bounce + raking * (shafts + frieze)) *
    (1.0 - smoothstep(cornice + 4.8, cornice + 8.0, p.y));
}

vec3 floodlight(vec3 p, vec3 n) {
  float light = colonnade(p, n, uCourt, uDome.w, 0.9, 15.5)
              + colonnade(p, n, uMassAve, 13.0, 2.2, 14.6);
  vec2 r = p.xz - uDome.xy;
  if (p.y > 30.0 && dot(r, r) < 484.0) {
    float height = p.y - uDome.z;
    float wash = smoothstep(30.0, 31.6, p.y);
    float crown = 1.0 - smoothstep(-5.0, 4.6, height);
    float rim = 0.59 + 0.38 * dot(n.xz, uCourt.zw) + 0.24 * dot(n.xz, vec2(-uCourt.w, uCourt.z));
    // Overlapping uplights, strongest close to the base of the drum.
    float beam = 0.5 + 0.5 * cos(12.0 * atan(r.y, r.x));
    rim *= mix(0.58 + 0.42 * beam, 1.0, smoothstep(31.0, 42.0, p.y));
    light += wash * rim * (0.21 + 1.56 * crown) * (0.25 + 0.75 * (1.0 - abs(n.y)));
  }
  return light * vec3(1.0, 0.78, 0.52);
}
`;

export function campusLighting(world, landmarks, trees, renderer) {
  const shadows = campusShadows(world, trees, renderer);
  const { map, transform } = lampField(world);
  const power = { value: 0 };
  const uniforms = { uLampField: { value: map }, uLampTransform: { value: transform }, uCampusLights: power };
  const gd = world.greatDome;
  const architectural = new Set();
  if (gd && landmarks.courtFrame && landmarks.massAveFrame) {
    for (const m of [world.facadeMat, world.trimMat, landmarks.stoneMaterial, landmarks.lobbyStoneMaterial, landmarks.lobbyStairMaterial]) if(m)architectural.add(m);
    uniforms.uDome = { value: new THREE.Vector4(gd.cx, gd.cz, gd.wallTop, landmarks.courtWidth / 2 + 3) };
    uniforms.uCourt = { value: landmarks.courtFrame };
    uniforms.uMassAve = { value: landmarks.massAveFrame };
  }
  const lit = new WeakSet();
  function bind(material) {
    if (!material.isMeshStandardMaterial || lit.has(material)) return;
    lit.add(material);
    const architecture = architectural.has(material);
    const compile = material.onBeforeCompile, key = material.customProgramCacheKey();
    material.customProgramCacheKey = () => key + (architecture ? '-portico' : '-street');
    material.onBeforeCompile = function (sh, renderer) {
      compile.call(this, sh, renderer);
      if (sh.uniforms.uCampusLights) return; // swimmer wraps the original student material
      Object.assign(sh.uniforms, uniforms);
      if (shadows) {
        Object.assign(sh.uniforms, shadows.uniforms);
        sh.fragmentShader = DISTANT_SHADE + '\n' + sh.fragmentShader.replace('#include <lights_fragment_begin>',
          '#include <lights_fragment_begin>\n' + APPLY_SHADE);
      }
      sh.fragmentShader = STREET + (architecture ? ARCHITECTURE : '') + sh.fragmentShader
        .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
          if (uCampusLights > 0.0) {
            vec3 p = cameraPosition - (vec4(vViewPosition, 0.0) * viewMatrix).xyz;
            vec3 n = (vec4(normal, 0.0) * viewMatrix).xyz;
            irradiance += uCampusLights * (streetLight(p, n)${architecture ? ' + floodlight(p, n)' : ''});
          }`);
    };
  }
  return {
    apply(root) {
      root.traverse(({ material }) => {
        if (Array.isArray(material)) material.forEach(bind);
        else if (material) bind(material);
      });
    },
    update(night, lightDir) {
      power.value = THREE.MathUtils.smoothstep(night, 0.01, 0.65);
      if (lightDir) shadows?.update(lightDir);
    },
  };
}
