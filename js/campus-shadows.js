// A fixed, sun-aligned depth map covers the full campus outside the moving
// high-resolution shadow camera. Rebuild only when the sun has moved enough
// to matter. Distant casters use the same footprints as the collision map.
import * as THREE from 'three';
import { Acc, addFlatPoly, addWalls } from './world.js';

export const DISTANT_SHADE = /* glsl */`
uniform sampler2D uCampusDepth;
uniform mat4 uCampusProjection;
uniform vec2 uCampusShadow;
float campusShade(vec3 pos, vec3 n, float weight) {
  if (weight <= 0.0) return 1.0;
  // Normal bias keeps a roof or facade from casting a shadow on itself.
  vec3 p = (uCampusProjection * vec4(pos + n * uCampusShadow.y, 1.0)).xyz * .5 + .5;
  if (max(abs(p.x - .5), abs(p.y - .5)) > .498) return 1.0;
  float px = uCampusShadow.x;
  vec2 q = p.xy / px - .5;
  vec2 uv = (floor(q) + .5) * px;
  vec2 f = fract(q);
  vec4 depths = vec4(texture2D(uCampusDepth, uv).r,
    texture2D(uCampusDepth, uv + vec2(px, 0.)).r,
    texture2D(uCampusDepth, uv + vec2(0., px)).r,
    texture2D(uCampusDepth, uv + px).r);
  vec4 occ = smoothstep(vec4(.00012), vec4(.0007), vec4(p.z) - depths);
  return 1.0 - .78 * weight * mix(mix(occ.x, occ.y, f.x), mix(occ.z, occ.w, f.x), f.y);
}`;

export const APPLY_SHADE = /* glsl */`
  float farWeight = 1.0;
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
    vec2 localUV = abs(vDirectionalShadowCoord[0].xy - .5);
    if (receiveShadow) farWeight = smoothstep(.46, .50, max(localUV.x, localUV.y));
  #endif
  if (farWeight > 0.0) {
    vec3 wp = cameraPosition - (vec4(vViewPosition, 0.0) * viewMatrix).xyz;
    float visibility = campusShade(wp, (vec4(normal, 0.0) * viewMatrix).xyz, farWeight);
    reflectedLight.directDiffuse *= visibility;
    reflectedLight.directSpecular *= visibility;
  }`;

export function campusShadows(world, trees, renderer) {
  if (!renderer.capabilities.isWebGL2 && !renderer.extensions.has('WEBGL_depth_texture')) return null;
  const size = Math.min(renderer.capabilities.maxTextureSize, world.quality === 'low' ? 1024 : 2048);
  const depth = new THREE.DepthTexture(size, size, THREE.UnsignedShortType);
  const target = new THREE.WebGLRenderTarget(size, size, { depthTexture: depth, stencilBuffer: false });
  const scene = new THREE.Scene();
  const material = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
  const acc = new Acc(), white = new THREE.Color(1, 1, 1);
  for (const b of world.buildings) {
    if (!b.ring || b.duplicate || b.hidden || b.area < 10 || b.top < 3) continue;
    const top = b.roof === 'flat' ? b.top : (b.wallTop + b.top) * .5;
    const holes = b.holes || [];
    addWalls(acc, b.ring, b.base, top, white, 1);
    for (const hole of holes) addWalls(acc, hole, b.base, top, white, -1);
    addFlatPoly(acc, b.ring, holes, top, white);
  }
  const blocks = new THREE.BufferGeometry();
  blocks.setAttribute('position', new THREE.Float32BufferAttribute(acc.pos, 3));
  scene.add(new THREE.Mesh(blocks, material));
  // Reuse instance transforms so transplanted trees and their shadows agree.
  for (const mesh of trees.meshes) {
    if (!mesh.isInstancedMesh || !mesh.instanceColor) continue;
    const shape = new THREE.IcosahedronGeometry(1, 0);
    shape.scale(3.2, 2.9, 3.2).translate(0, 6.25, 0);
    const crowns = new THREE.InstancedMesh(shape, material, mesh.count);
    crowns.instanceMatrix.copy(mesh.instanceMatrix);
    scene.add(crowns);
  }
  const center = new THREE.Vector3(-190, 10, 345);
  const extent = 1460;
  const camera = new THREE.OrthographicCamera(-extent, extent, extent, -extent, 1, 3600);
  const projection = new THREE.Matrix4(), last = new THREE.Vector3();
  return {
    uniforms: {
      uCampusDepth: { value: depth }, uCampusProjection: { value: projection },
      uCampusShadow: { value: new THREE.Vector2(1 / size, extent * 1.9 / size) },
    },
    update(dir) {
      if (last.dot(dir) > .99997) return;
      last.copy(dir);
      camera.position.copy(center).addScaledVector(dir, 1800);
      camera.lookAt(center);
      camera.updateMatrixWorld();
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      const previous = renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(previous);
    },
  };
}
