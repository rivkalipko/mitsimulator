// Drifting cloud shadows: dims the sun on the ground and on buildings under passing clouds. Every lit material reads
// one shared uniform object (passed by reference through ShaderLib), and the patch sits in three's own shader chunks,
// so it reaches built-in and customised materials alike. Must be imported before any material compiles.
import * as THREE from 'three';

// x: time (s), y: strength 0..1, z/w: wind direction
export const CLOUD = { x: 0, y: 0, z: 0.9, w: 0.42 };
for (const k of ['standard', 'physical', 'lambert', 'phong', 'toon']) if (THREE.ShaderLib[k]) THREE.ShaderLib[k].uniforms.uCloud = { value: CLOUD };

const C = THREE.ShaderChunk;
const GUARD = '#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0';
C.shadowmap_pars_vertex += `\n${GUARD}\nvarying vec3 vCloudW;\n#endif\n`;
C.shadowmap_vertex += `\n${GUARD}\nvCloudW = worldPosition.xyz;\n#endif\n`;
C.shadowmap_pars_fragment += `
${GUARD}
varying vec3 vCloudW; uniform vec4 uCloud;
float cloudHash(vec2 p) { p = fract(p * vec2(234.34, 435.345)); p += dot(p, p + 34.23); return fract(p.x * p.y); }
float cloudNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(cloudHash(i), cloudHash(i + vec2(1.0, 0.0)), f.x), mix(cloudHash(i + vec2(0.0, 1.0)), cloudHash(i + vec2(1.0, 1.0)), f.x), f.y); }
float cloudShade() {
  if (uCloud.y <= 0.001) return 1.0;
  vec2 p = vCloudW.xz * 0.0058 - uCloud.zw * uCloud.x * 0.0065;
  float n = 0.55 * cloudNoise(p) + 0.3 * cloudNoise(p * 2.07 + 3.7) + 0.15 * cloudNoise(p * 4.31 + 7.1);
  return 1.0 - uCloud.y * smoothstep(0.5, 0.62, n) * 0.85;
}
#endif
`;
const DIR_SHADOW = 'directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;\n\t\t#endif';
if (C.lights_fragment_begin.includes(DIR_SHADOW)) {
  C.lights_fragment_begin = C.lights_fragment_begin.replace(DIR_SHADOW, DIR_SHADOW + '\n\t\t#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )\n\t\tdirectLight.color *= cloudShade();\n\t\t#endif');
}

// strength from cloud cover: none when clear, strongest for broken cloud, fading when overcast (no direct sun anyway)
export function setClouds(time, cover, night) {
  const s = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  CLOUD.x = time; CLOUD.y = CLOUD.off ? 0 : s(0.2, 0.38, cover) * (1 - s(0.72, 0.9, cover)) * (1 - night);
}
