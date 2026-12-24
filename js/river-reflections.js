import * as THREE from 'three';

export const RIVER_REFLECTION_RANGE = 360;
const CELL = 48;

// At a grazing angle small changes in wave slope spread the reflected lights
// vertically much more than sideways. Sample the existing mirror, including
// its occluders, so the trails follow the actual windows, signs and lamps.
export const RIVER_MIRROR = /* glsl */`
  uniform mat4 textureMatrix;

  vec3 riverReflection(vec4 projected, vec2 river, vec2 distortion, vec3 eyeDirection, vec3 surfaceNormal, float eyeDistance) {
    vec2 uv = projected.xy / projected.w;
    vec3 mirror = texture2D(mirrorSampler, uv + distortion).rgb;
    if (riverNight <= 0.0) return mirror;

    // Project world up into the reflection. This accounts for camera pitch
    // and lens angle without having to assume an aspect ratio for the mirror.
    vec2 up = (textureMatrix[1].xy - uv * textureMatrix[1].w) * (eyeDistance / projected.w);
    vec2 fine = texture2D(normalSampler, river * 0.29 + time * vec2(0.084, -0.11)).rg * 2.0 - 1.0;
    float wind = mix(0.65, 1.12, riverWind);
    float tilt = dot(eyeDirection.xz, surfaceNormal.xz * 0.56 + fine * 1.22);
    float reach = wind * smoothstep(0.45, 0.96, length(eyeDirection.xz));
    vec2 ripple = distortion * 0.58 + fine * 0.048 * reach;
    vec2 glint = uv + ripple + up * clamp(tilt, -0.19, 0.19) * reach;
    // A narrow core with softer wings. Restrict the extra energy to bright
    // reflections rather than brightening the entire sky and riverbank.
    vec2 spread = up * (0.022 * reach);
    vec3 light = texture2D(mirrorSampler, glint).rgb * 0.58
               + texture2D(mirrorSampler, glint - spread).rgb * 0.21
               + texture2D(mirrorSampler, glint + spread).rgb * 0.21;
    vec2 edge = min(glint, 1.0 - glint) - abs(spread);
    float visible = smoothstep(0.0, 0.018, min(edge.x, edge.y));
    vec3 highlights = max(light - vec3(0.065), vec3(0.0));
    return mix(mirror, light + highlights * 0.65, riverNight * 0.83 * reach * visible);
  }
`;

// The water mesh extends under the whole campus. Index the parts that can
// actually be seen through the terrain so inland views do not render a mirror.
export function riverReflectionView(rings, level, contains) {
  const cells = new Map();
  function addCell(ix, iz) {
    const key = `${ix},${iz}`;
    if (cells.has(key)) return;
    cells.set(key, new THREE.Box3(
      new THREE.Vector3(ix * CELL, level - .02, iz * CELL),
      new THREE.Vector3((ix + 1) * CELL, level + .02, (iz + 1) * CELL),
    ));
  }
  for (const ring of rings) {
    let left = Infinity, right = -Infinity, near = Infinity, far = -Infinity;
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
      const x0 = Math.floor(Math.min(ring[i], ring[j]) / CELL);
      const x1 = Math.floor(Math.max(ring[i], ring[j]) / CELL);
      const z0 = Math.floor(Math.min(ring[i + 1], ring[j + 1]) / CELL);
      const z1 = Math.floor(Math.max(ring[i + 1], ring[j + 1]) / CELL);
      // Include every shoreline cell, even when water misses its center.
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) addCell(x, z);
      left = Math.min(left, x0); right = Math.max(right, x1);
      near = Math.min(near, z0); far = Math.max(far, z1);
    }
    for (let z = near; z <= far; z++) for (let x = left; x <= right; x++) {
      if (contains((x + .5) * CELL, (z + .5) * CELL, ring)) addCell(x, z);
    }
  }
  const boxes = [...cells.values()];
  const point = new THREE.Vector3(), projection = new THREE.Matrix4(), frustum = new THREE.Frustum();
  return (camera, eye) => {
    if (eye.y <= level) return false;
    projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projection);
    const limit = RIVER_REFLECTION_RANGE ** 2;
    for (const box of boxes) {
      if (box.clampPoint(eye, point).distanceToSquared(eye) < limit && frustum.intersectsBox(box)) return true;
    }
    return false;
  };
}
