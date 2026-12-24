import * as THREE from 'three';

// Two low beams gradually overlap as they spread across the pavement. The
// same falloff, scaled down, gives the rear lamps a short red reflection.
function beamMap() {
  const size = 128, pixels = new Uint8Array(size * size * 4);
  for (let row = 0; row < size; row++) {
    const t = row / (size - 1);
    const fade = THREE.MathUtils.smoothstep(t, 0, 0.14) *
      (1 - THREE.MathUtils.smoothstep(t, 0.58, 1)) * Math.exp(-3.1 * t);
    const width = 0.34 + 2.45 * t;
    for (let col = 0; col < size; col++) {
      const x = (col / (size - 1) - 0.5) * 9.6;
      const beam = (offset) => Math.exp(-(((x - offset) / width) ** 2));
      const alpha = fade * (beam(0.72) + beam(-0.72));
      const i = 4 * (row * size + col);
      pixels[i] = pixels[i + 1] = pixels[i + 2] = 255;
      pixels[i + 3] = Math.round(255 * alpha);
    }
  }
  const texture = new THREE.DataTexture(pixels, size, size);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

// Batch the light footprints into a single draw. Longitudinal subdivisions
// let the beams follow the bridge crown independently of suspension pitch.
const STEPS = 8;
export function makeTrafficLighting(scene, capacity) {
  const geometry = new THREE.BufferGeometry();
  const count = capacity * 2 * (STEPS + 1) * 2;
  const positions = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const colors = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const uv = new THREE.BufferAttribute(new Float32Array(count * 2), 2);
  const index = [];
  for (let i = 0; i < count; i += 2) {
    const row = (i / 2) % (STEPS + 1);
    uv.setXY(i, 0, row / STEPS);
    uv.setXY(i + 1, 1, row / STEPS);
    if (row < STEPS) index.push(i, i + 2, i + 1, i + 1, i + 2, i + 3);
  }
  geometry.setAttribute('position', positions);
  geometry.setAttribute('color', colors);
  geometry.setAttribute('uv', uv);
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    map: beamMap(), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending,
    depthWrite: false, fog: false, polygonOffset: true, polygonOffsetUnits: -12,
  }));
  mesh.name = 'Vehicle light on pavement';
  mesh.layers.set(1);
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);

  let i;
  function strip(car, road, bridge, dir, length, r, g, b) {
    const halfWidth = dir * (car.kind === 'bus' ? 5.6 : 4.8);
    const dx = car.hz * halfWidth, dz = -car.hx * halfWidth;
    for (let step = 0; step <= STEPS; step++) {
      const distance = dir * (car.len / 2 + step / STEPS * length);
      const x = car.x + car.hx * distance, z = car.z + car.hz * distance;
      // Road paint and crosswalk boxes sit up to 4 cm above the asphalt.
      const y = bridge?.onDeck(x, z) ? bridge.roadHeightAt(x, z) + 0.016
        : (road.underpass?.height(x, z) ?? road.y) + 0.044;
      positions.setXYZ(i, x - dx, y, z - dz);
      positions.setXYZ(i + 1, x + dx, y, z + dz);
      colors.setXYZ(i, r, g, b);
      colors.setXYZ(i + 1, r, g, b);
      i += 2;
    }
  }
  return (traffic, night) => {
    i = 0;
    const power = THREE.MathUtils.smoothstep(night, 0.04, 0.85);
    if (power) for (const car of traffic.cars) {
      const distanceSq = (car.x - traffic.focus.x) ** 2 + (car.z - traffic.focus.z) ** 2;
      if (distanceSq > 145 ** 2) continue;
      const fade = power * (1 - THREE.MathUtils.smoothstep(distanceSq, 90 ** 2, 145 ** 2));
      const road = traffic.roads[car.road];
      const bridge = road.name === 'Massachusetts Avenue' ? traffic.world.bridge : null;
      const front = fade * 0.18, rear = fade * (0.021 + car.brake * 0.14);
      if (car.gap > 0.2) strip(car, road, bridge, 1, Math.min(19, car.gap), front, front * 0.95, front * 0.80);
      strip(car, road, bridge, -1, 3.2, rear, rear * 0.023, rear * 0.007);
    }
    mesh.visible = i > 0;
    geometry.setDrawRange(0, i / (2 * (STEPS + 1)) * STEPS * 6);
    if (mesh.visible) positions.needsUpdate = colors.needsUpdate = true;
  };
}
