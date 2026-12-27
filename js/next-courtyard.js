import * as THREE from 'three';
import { Acc, addBox, addFlatPoly, hash1, pip } from './world.js';
import { NEXT_SWING, NEXT_GRILLS, nextSwingRopes } from './next-courtyard-furniture.mjs';

// MassGIS 2025 orthophoto and Next House's courtyard photograph.
export const NEXT_PATIO = [
  -783.96, 561.63, -782.63, 564.05, -781.64, 565.38, -779.65, 565.93,
  -776.79, 566.04, -773.92, 565.05, -771.82, 562.73, -770.72, 561.19,
  -771.16, 556.55, -774.69, 557.99, -777.56, 558.76, -780.21, 560.08,
];
export const NEXT_BEDS = [
  [-794.11, 565.27, -792.34, 563.17, -790.58, 562.4, -787.71, 563.39, -784.84, 564.05,
    -783.41, 566.37, -785.72, 568.14, -789.25, 569.68, -791.13, 569.68],
  [-770.17, 557.21, -768.18, 555.89, -765.31, 554.02, -762.34, 553.68, -760.24, 555.56,
    -762.67, 559.2, -765.64, 560.52, -769.06, 561.41, -771.05, 561.3],
  [-794.88, 548.28, -792.89, 546.4, -791.46, 545.08, -789.25, 544.75, -786.83, 546.07,
    -788.37, 550.71, -790.02, 551.7, -793.44, 552.47],
];

export function prepareNextCourtyard(data) {
  const walk = data.R?.find(({ k, p }) => k === 'footway' && p[0] === -787.2 && p[1] === 532.9 && p.at(-2) === -771.3);
  if (!walk) return;
  walk.p = [-787.2, 532.9, -785.94, 537.91, -785.72, 541.66, -785.5, 545.19,
    -785.83, 547.95, -786.6, 550.26, -787.27, 553.35, -787.16, 556.22, -786.38, 559.2, -784.62, 561.74, -782.94, 561.77];
  const branch = data.R.find(({ k, p }) => k === 'footway' && p[0] === -801.5 && p[1] === 550.4 && p.at(-2) === -788.1);
  if (branch) branch.p = [...branch.p.slice(0, -2), -786.6, 550.26];
  const patioTree = data.T.findIndex((x, i) => i % 2 === 0 && x === -772.3 && data.T[i + 1] === 562.3);
  if (patioTree >= 0) data.T.splice(patioTree, 2, -771.74, 563.53);
  data.T.push(-790.85, 544.9);
}

export function buildNextCourtyard(world) {
  const group = new THREE.Group(); group.name = 'Next House courtyard';
  const color = (hex) => new THREE.Color(hex);
  const paving = new Acc(true, 2.35), soil = new Acc(true, world.groundTex.roof.size), furniture = new Acc();
  addFlatPoly(paving, NEXT_PATIO, null, 0.084, color('#c5c0b1'));
  for (const ring of NEXT_BEDS) addFlatPoly(soil, ring, null, 0.073, color('#766347'));

  const metal = color('#2d302a'), tables = [[-779.18, 563.15], [-775.92, 561.57], [-773.16, 560.23]];
  const tableTop = new THREE.TorusGeometry(0.55, 0.025, 5, 24);
  tableTop.rotateX(-Math.PI / 2);
  const rim = new THREE.MeshStandardMaterial({ color: metal, roughness: 0.82, metalness: 0.2 });
  for (const [x, z] of tables) {
    const m = new THREE.Mesh(tableTop, rim); m.position.set(x, 0.84, z);
    m.receiveShadow = m.castShadow = true;
    group.add(m);
    for (let k = -5; k <= 5; k++) {
      const t = k * 0.097, length = 2 * Math.sqrt(0.55 ** 2 - t ** 2);
      addBox(furniture, x + t, 0.834, z, 0.026, 0.029, length, 0, metal);
      addBox(furniture, x, 0.843, z + t, length, 0.026, 0.025, 0, metal);
    }
    const heading = -0.43;
    for (const s of [-1, 1]) {
      const dx = Math.sin(heading) * s, dz = Math.cos(heading) * s;
      addBox(furniture, x + dx * 0.91, 0.47, z + dz * 0.91, 0.84, 0.054, 0.30, heading, metal);
      for (const leg of [-0.31, 0.31]) {
        const ax = x + dx * 0.88 + Math.cos(heading) * leg, az = z + dz * 0.88 - Math.sin(heading) * leg;
        addBox(furniture, ax, 0.24, az, 0.055, 0.47, 0.052, heading, metal);
        addBox(furniture, ax - dx * 0.65, 0.44, az - dz * 0.65, 0.047, 0.85, 0.047, heading, metal);
      }
    }
    world.addRail(x - 0.35, z, x + 0.35, z, 0.08, 0.86, 0.83);
  }
  // Existing grill locations retain their colliders and outside envelope.
  const coal = color('#252323'), grate = color('#777872'), rimDark = color('#464742');
  for (const [x, z] of NEXT_GRILLS) {
    const yaw = -0.43, ux = Math.cos(yaw), uz = -Math.sin(yaw), vx = Math.sin(yaw), vz = Math.cos(yaw);
    addBox(furniture, x, 0.78, z, 0.68, 0.14, 0.55, yaw, metal);
    addBox(furniture, x, 0.859, z, 0.60, 0.016, 0.46, yaw, coal);
    for (const side of [-1, 1]) {
      addBox(furniture, x + ux * side * 0.304, 0.91, z + uz * side * 0.304, 0.035, 0.13, 0.49, yaw, rimDark);
      addBox(furniture, x + vx * side * 0.224, 0.91, z + vz * side * 0.224, 0.60, 0.13, 0.035, yaw, rimDark);
    }
    for (let i = -4; i <= 4; i++)
      addBox(furniture, x + ux * i * 0.06, 0.964, z + uz * i * 0.06, 0.013, 0.013, 0.424, yaw, grate);
    addBox(furniture, x, 0.36, z, 0.14, 0.72, 0.16, yaw, metal);
    world.addRail(x - 0.13, z, x + 0.13, z, 0.04, 0.97, 0.48);
  }

  // Rope swing on the lawn: the documented amenity is real; dimensions and
  // attachment position are schematic. Static decorative geometry, not a ride.
  // Preserve the existing mapped tree and leave paths untouched.
  const swing = NEXT_SWING, bark = color('#6d6153'), rope = color('#a89c7b'), seat = color('#363b32');
  const branchEnd = swing.x - swing.span * 0.52, len = swing.treeX - branchEnd;
  addBox(furniture, (swing.treeX + branchEnd) / 2, swing.branchY, swing.z, len, 0.13, 0.14, 0, bark);
  addBox(furniture, swing.x, swing.seatY, swing.z, swing.span, 0.055, swing.depth, 0, seat);
  for (const r of nextSwingRopes()) {
    addBox(furniture, r.x, (r.low + r.high) / 2, r.z, 0.014, r.high - r.low, 0.014, 0, rope);
  }
  world.addRail(swing.x - swing.span * 0.4, swing.z, swing.x + swing.span * 0.4, swing.z, swing.seatY - 0.0275, swing.seatY + 0.0275, swing.depth);

  const shrubs = [];
  for (const ring of NEXT_BEDS) {
    const xs = ring.filter((_, i) => i % 2 === 0), zs = ring.filter((_, i) => i % 2 === 1);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
    for (let i = 0; i < 58; i++) {
      const x = THREE.MathUtils.lerp(minX, maxX, hash1(i * 2.1 + minX));
      const z = THREE.MathUtils.lerp(minZ, maxZ, hash1(i * 3.1 + minZ));
      if (!pip(x, z, ring)) continue;
      shrubs.push([x, z, 0.28 + hash1(i * 3.7) * 0.37]);
    }
  }
  const shrub = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1),
    new THREE.MeshStandardMaterial({ roughness: 0.96, flatShading: true }), shrubs.length);
  const instance = new THREE.Object3D();
  const palette = (world.season === 'winter' ? ['#686c47', '#59623e', '#888159'] : ['#738c42', '#607639', '#4b6330', '#8d9958']).map(color);
  shrubs.forEach(([x, z, r], i) => {
    instance.position.set(x, r * 0.57, z); instance.scale.set(r * 1.18, r * 0.82, r);
    instance.rotation.y = hash1(x + z) * Math.PI * 2; instance.updateMatrix();
    shrub.setMatrixAt(i, instance.matrix); shrub.setColorAt(i, palette[i % palette.length]);
  });
  shrub.castShadow = shrub.receiveShadow = true;
  group.add(shrub);
  for (const [acc, map] of [[paving, world.groundTex.concrete.map], [soil, world.groundTex.roof.map], [furniture, null]]) {
    const mesh = new THREE.Mesh(acc.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, map, roughness: 0.93 }));
    mesh.receiveShadow = true; mesh.castShadow = acc === furniture;
    group.add(mesh);
  }
  world.group.add(group);
}
