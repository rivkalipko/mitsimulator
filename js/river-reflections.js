import * as THREE from 'three';

export const RIVER_REFLECTION_RANGE = 360;
const CELL = 48;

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
