import * as THREE from 'three';
import { Acc, addBox, addFlatPoly, addWalls, hash1, ringArea } from './world.js';

const C = (hex) => new THREE.Color(hex);
const angle = Math.atan2(0.552266975, 0.833667313);
const uX = Math.cos(angle), uZ = -Math.sin(angle);
const vX = -uZ, vZ = uX;
const point = (u, v) => [-37 + u * uX + v * vX, -194.7 + u * uZ + v * vZ];
const rectangle = (u0, v0, u1, v1) => [...point(u0, v0), ...point(u1, v0), ...point(u1, v1), ...point(u0, v1)];

function box(acc, u, v, y, width, depth, height, color) {
  const [x, z] = point(u, v);
  addBox(acc, x, y, z, width, height, depth, angle, color);
}

function solid(world, ring, base, top, name) {
  const xs = ring.filter((_, i) => i % 2 === 0), zs = ring.filter((_, i) => i % 2 === 1);
  world.addBuilding({
    i: -1, ring, holes: [], minx: Math.min(...xs), maxx: Math.max(...xs), minz: Math.min(...zs), maxz: Math.max(...zs),
    cx: xs.reduce((sum, x) => sum + x, 0) / xs.length, cz: zs.reduce((sum, z) => sum + z, 0) / zs.length,
    name, ref: '', kind: '', base, top, wallTop: top, roof: 'flat', rh: 0, area: Math.abs(ringArea(ring)), part: true,
  });
}

function mesh(group, acc, name, options = {}, cast = false) {
  const result = new THREE.Mesh(acc.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, ...options }));
  result.name = name;
  result.castShadow = cast;
  result.receiveShadow = true;
  group.add(result);
}

export function buildVassarBuildingSite(world) {
  const group = new THREE.Group();
  group.name = 'Vassar Street computing and brain sciences site';
  world.group.add(group);
  const shell = new Acc(), trim = new Acc(), glass = new Acc(), paving = new Acc(true, 4.2);
  const stone = C('#aaa79d'), cap = C('#62686a'), metal = C('#546061'), dark = C('#383d3d');
  const u0 = 65.35, u1 = 76.1, rear = -27.78, front = -18.64;
  const floor = 10.06, roof = 14.33;
  const deck = rectangle(u0, rear, u1, front);

  // Permit section and the as-built orthophoto locate the enclosed third-floor link above the loading dock.
  solid(world, deck, floor - 0.45, floor, 'Vassar third-floor link deck');
  solid(world, deck, roof - 0.30, roof, 'Vassar third-floor link roof');
  for (const y of [floor - 0.22, roof - 0.15]) {
    box(shell, (u0 + u1) / 2, (rear + front) / 2, y, u1 - u0, front - rear, y < floor ? 0.45 : 0.30, cap);
  }
  const roofEdge = rectangle(u0, rear, u1, front);
  addWalls(shell, roofEdge, roof - 0.03, roof + 0.17, cap, 1);
  box(shell, 70.1, -22.6, roof + 0.105, 1.39, 1.14, 0.21, metal);
  box(trim, 70.1, -22.6, roof + 0.22, 1.14, 0.90, 0.036, C('#929899'));
  for (const [v, glassTone] of [[front, '#87999e'], [rear, '#748689']]) {
    const bays = 7, bay = (u1 - u0) / bays;
    for (let k = 0; k < bays; k++) {
      const u = u0 + (k + 0.5) * bay;
      box(glass, u, v, 12.14, bay - 0.07, 0.055, 3.86, C(glassTone).multiplyScalar(0.93 + 0.025 * (k % 4)));
      box(trim, u, v, 10.38, bay - 0.045, 0.09, 0.40, cap);
      box(trim, u, v, 12.20, bay - 0.025, 0.095, 0.052, metal);
    }
    for (let k = 0; k <= bays; k++) box(trim, u0 + k * bay, v, 12.02, 0.068, 0.12, 4.0, metal);
    world.addRail(...point(u0, v), ...point(u1, v), floor, roof - 0.30, 0.14);
  }

  // The truck apron terminates behind the overhead doors. The west walkway stays clear of the tracks.
  addFlatPoly(paving, [16.2,-232.0, 25.0,-237.8, 21.1,-244.2, 16.5,-251.2, 7.9,-246.7, 10.9,-242.2, 14.3,-237.3], null, 0.078, C('#a4a39c'));
  const loadingFront = -22.9, loadingRear = rear + 0.35;
  const loading = rectangle(u0 + 0.14, loadingRear, u1 - 0.11, loadingFront);
  solid(world, loading, 0, floor - 0.45, 'Vassar loading dock');
  box(shell, (u0 + u1) / 2 + 0.015, (loadingRear + loadingFront) / 2, 4.805, u1 - u0 - 0.25, loadingFront - loadingRear, 9.61, stone);
  box(shell, (u0 + u1) / 2, loadingFront + 0.92, 5.38, u1 - u0 - 0.18, 2.05, 0.28, cap);
  for (const u of [68.1, 72.75]) {
    box(trim, u, loadingFront + 0.034, 2.05, 3.68, 0.08, 4.1, dark);
    box(trim, u, loadingFront + 0.094, 2.01, 3.51, 0.07, 3.92, C('#737977'));
    for (let y = 0.20; y < 3.92; y += 0.22) box(trim, u, loadingFront + 0.136, y, 3.51, 0.028, 0.028, metal);
  }
  for (const u of [65.99, 70.39, 74.82]) {
    box(trim, u, loadingFront + 0.62, 0.53, 0.13, 0.13, 1.06, C('#a68138'));
    box(trim, u, loadingFront + 0.62, 1.035, 0.14, 0.14, 0.06, C('#d0ad55'));
    world.addRail(...point(u - 0.065, loadingFront + 0.62), ...point(u + 0.065, loadingFront + 0.62), 0, 1.065, 0.13);
  }
  for (let k = 0; k < 15; k++) {
    box(trim, (u0 + u1) / 2, loadingRear - 0.025, 5.67 + k * 0.20, u1 - u0 - 0.55, 0.08, 0.11, dark);
  }

  const garden = [-44.18,-218.77, -36.68,-201.13, -34.96,-202.56, -41.66,-219.79];
  addFlatPoly(paving, [-54.55,-227.85, -41.88,-235.28, -27.91,-206.78, -42.02,-196.4], null, 0.079, C('#aaa9a1'));
  addFlatPoly(paving, garden, null, 0.089, C('#807356'));
  addWalls(shell, garden, 0.073, 0.19, stone, 1);
  const shrubs = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 0.97, flatShading: true }), 32,
  );
  const transform = new THREE.Matrix4();
  for (let i = 0; i < shrubs.count; i++) {
    const t = (i + 1.2) / (shrubs.count + 1.6);
    const across = 0.27 + 0.64 * hash1(i + 0.73), r = 0.19 + 0.19 * hash1(i * 11.1);
    const x = THREE.MathUtils.lerp(garden[0], garden[2], t) + (garden[6] - garden[0]) * across;
    const z = THREE.MathUtils.lerp(garden[1], garden[3], t) + (garden[7] - garden[1]) * across;
    transform.makeScale(r, r * 0.76, r * 0.91).setPosition(x, 0.15 + r * 0.44, z);
    shrubs.setMatrixAt(i, transform);
    shrubs.setColorAt(i, C('#5c6f44').lerp(C('#879054'), hash1(i * 0.814)));
  }
  shrubs.name = 'Vassar west walkway planting';
  shrubs.castShadow = shrubs.receiveShadow = true;
  group.add(shrubs);
  for (const [x, z] of [[-48.0,-218.9], [-47.58,-218.18], [-47.15,-217.45], [-46.73,-216.73], [-46.3,-216.0], [-45.88,-215.28]]) {
    for (const d of [-0.24, 0.24]) addBox(trim, x + uX * d, 0.39, z + uZ * d, 0.048, 0.78, 0.048, angle, metal);
    addBox(trim, x, 0.78, z, 0.53, 0.048, 0.048, angle, metal);
  }
  mesh(group, paving, 'Vassar pedestrian and service paving', {
    map: world.groundTex.concrete.map, roughness: 0.96, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -7,
  });
  mesh(group, shell, 'Vassar bridge and loading structure', { roughness: 0.87 }, true);
  mesh(group, trim, 'Vassar loading doors and link framing', { roughness: 0.56, metalness: 0.15 }, true);
  mesh(group, glass, 'Vassar link glazing', { roughness: 0.30, metalness: 0.30 });
}
