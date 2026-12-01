import * as THREE from 'three';
import { Acc, addBox, addRibbon, hash1 } from './world.js';

// City of Cambridge GIS rail centreline, FID 92. The eastern end joins the B46 model.
export const GRAND_JUNCTION = [-428.68, 21.44, -350.91, -30.07, -284.5, -74.04, -252.29, -95.44,
  -241.13, -102.83, -197.82, -131.44, -161.50, -155.56, -131.63, -175.29,
  -102.70, -194.27, -56.48, -224.90];

export function buildGrandJunction(world) {
  const ballast = new Acc(true, 3.6), ties = new Acc(), tracks = new Acc();
  const gravel = new THREE.Color('#7d7667'), timber = new THREE.Color('#685346');
  const railWeb = new THREE.Color('#72635a'), railHead = new THREE.Color('#b6af9f');
  addRibbon(ballast, GRAND_JUNCTION, 3.7, 0.036, gravel);
  let nextTie = 0.22;
  for (let i = 2; i < GRAND_JUNCTION.length; i += 2) {
    const ax = GRAND_JUNCTION[i - 2], az = GRAND_JUNCTION[i - 1];
    const dx = GRAND_JUNCTION[i] - ax, dz = GRAND_JUNCTION[i + 1] - az;
    const length = Math.hypot(dx, dz), ux = dx / length, uz = dz / length;
    const direction = Math.atan2(ux, uz);
    let t = 0;
    while (t < length) {
      const end = Math.min(t + 2.3, length), s = (t + end) / 2;
      const x = ax + ux * s, z = az + uz * s, crossing = world.streetAt(x, z);
      for (const v of [-0.7175, 0.7175]) {
        const rx = x - uz * v, rz = z + ux * v;
        if (!crossing) addBox(tracks, rx, 0.103, rz, 0.09, 0.085, end - t + 0.016, direction, railWeb);
        addBox(tracks, rx, crossing ? 0.058 : 0.152, rz, 0.072, crossing ? 0.023 : 0.042, end - t + 0.018, direction, railHead);
      }
      t = end;
    }
    while (nextTie < length) {
      const x = ax + ux * nextTie, z = az + uz * nextTie;
      if (!world.streetAt(x, z)) {
        addBox(ties, x, 0.058, z, 2.58, 0.061, 0.20, direction, timber.clone().multiplyScalar(0.85 + hash1(x + z) * 0.25));
      }
      nextTie += 0.57;
    }
    nextTie -= length;
  }
  const group = new THREE.Group(); group.name = 'Grand Junction rails along the Mass Ave parking lots';
  for (const [acc, map, metalness] of [[ballast, world.groundTex.roof.map, 0], [ties, null, 0], [tracks, null, 0.33]]) {
    if (acc.empty) continue;
    const mesh = new THREE.Mesh(acc.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, map, metalness,
      roughness: 0.86, polygonOffset: acc === ballast, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }));
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  world.group.add(group);
}
