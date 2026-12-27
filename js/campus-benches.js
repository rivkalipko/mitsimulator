import * as THREE from 'three';
import { Acc, addBox, pip } from './world.js';
import { campusBenchSurvey } from './campus-bench-survey.js';
import { fixtureLanes, footprintOverlaps } from './fixture-clearance.js';

const wood = ['#7d614a','#886b51','#715840','#90765e','#81654d'].map(c => new THREE.Color(c));
const frame = new THREE.Color('#343636');
const precast = new THREE.Color('#a7a29a');
const SCULPTURE_SEATS = new Set([1336, 1337, 1338]);

function corners({ x, z, tx, tz, nx, nz }, halfLength, back, front) {
  return [[-halfLength, back], [halfLength, back], [halfLength, front], [-halfLength, front]]
    .flatMap(([u, v]) => [x + u * tx + v * nx, z + u * tz + v * nz]);
}

export function benchFootprint(bench, margin = 0) {
  return corners(bench, bench.length / 2 + margin, -bench.depth / 2 - margin, bench.depth / 2 + margin);
}

function overlapsPost(bench, points, radius) {
  const halfLength = bench.length / 2, halfDepth = bench.depth / 2;
  for (let i = 0; i < points.length; i += 2) {
    const dx = points[i] - bench.x, dz = points[i + 1] - bench.z;
    if (Math.abs(dx) > halfLength + halfDepth + radius || Math.abs(dz) > halfLength + halfDepth + radius) continue;
    const u = Math.max(0, Math.abs(bench.tx * dx + bench.tz * dz) - halfLength);
    const v = Math.max(0, Math.abs(bench.nx * dx + bench.nz * dz) - halfDepth);
    if (u * u + v * v < radius * radius) return true;
  }
  return false;
}

function checkPlacement(world, lanes, bench, occupied) {
  const ring = benchFootprint(bench, 0.12);
  const clearance = corners(bench, bench.length / 2 + 0.12, -bench.depth / 2 - 0.12, bench.depth / 2 + 0.38);
  if (lanes.overlap(clearance, true)) return 'circulation';
  if (occupied.some((body) => footprintOverlaps(ring, body))) return 'other seating';
  if (overlapsPost(bench, world.drawnTrees ?? world.data.T ?? [], 0.34)) return 'tree';
  if (overlapsPost(bench, world.lampPts ?? [], 0.24)) return 'streetlamp';
  for (const lot of world.site?.parkingAreas ?? []) {
    if (footprintOverlaps(ring, lot.p) && !lot.holes?.some((hole) => ring.every((x, i) => i % 2 || pip(x, ring[i + 1], hole)))) return 'parking';
  }
  const ground = [];
  const n = Math.max(2, Math.ceil(bench.length / 0.25));
  for (let i = 0; i <= n; i++) {
    const u = bench.length * (i / n - 0.5);
    for (const side of [-bench.depth / 2, 0, bench.depth / 2]) {
      const x = bench.x + bench.tx * u + bench.nx * side;
      const z = bench.z + bench.tz * u + bench.nz * side;
      const y = world.groundAt(x, z, world.gradeAt(x, z) + 0.12);
      if (!world.isLand(x, z) || world.isWater(x, z)) return 'terrain';
      if (world.solidAt(x, y + 0.31, z) || world.collide({ x, z }, y, 0.14, 1.03)) return 'obstacle';
      ground.push(y);
    }
  }
  if (Math.max(...ground) - Math.min(...ground) > 0.17) return 'slope';
  bench.y = Math.max(...ground);
  bench.low = Math.min(...ground);
  return null;
}

function modelBench(acc, bench, lowDetail = false) {
  const { x, z, y, low, tx, tz, nx, nz, length, depth, backless, id } = bench;
  const yaw = Math.atan2(-tz, tx);
  const concrete = SCULPTURE_SEATS.has(id);
  const legHeight = 0.43 + y - low;
  if (concrete) {
    addBox(acc, x, y + 0.422, z, length, 0.116, depth, yaw, precast);
    const supportHeight = y + 0.364 - low;
    for (const side of [-1, 1]) {
      const u = side * length * 0.326;
      addBox(acc, x + tx * u, low + supportHeight / 2, z + tz * u,
        length * 0.107, supportHeight, depth * 0.70, yaw, precast);
    }
    return;
  }
  if (lowDetail) {
    const timber = wood[Math.abs(id) % wood.length];
    addBox(acc, x, y + 0.45, z, length, 0.06, depth, yaw, timber);
    if (!backless) addBox(acc, x - nx * (depth / 2 - 0.035), y + 0.75,
      z - nz * (depth / 2 - 0.035), length, 0.40, 0.07, yaw, timber);
    const supports = Math.max(2, Math.ceil(length / 1.4));
    for (let i = 0; i < supports; i++) {
      const u = (i / (supports - 1) - 0.5) * (length - Math.min(0.24, length / 3));
      addBox(acc, x + tx * u, low + legHeight / 2 - 0.01, z + tz * u,
        0.063, legHeight + 0.02, depth * 0.87, yaw, frame);
    }
    return;
  }
  // Replace the solid seat slab with individual planks. Keep the placement
  // survey unchanged; exact bench models are not available for every location.
  const planks = Math.max(3, Math.min(4, Math.round(depth / 0.14)));
  const gap = Math.min(0.015, depth / (planks * 5));
  const plankWidth = (depth - gap * (planks - 1)) / planks;
  const tint = (i) => wood[(Math.abs(id) + i * 3) % wood.length];
  const at = (u, v, h, l, hh, d, col) =>
    addBox(acc, x + tx * u + nx * v, y + h, z + tz * u + nz * v,
      l, hh, d, yaw, col);
  for (let i = 0; i < planks; i++) {
    const v = -depth / 2 + plankWidth / 2 + i * (plankWidth + gap);
    at(0, v, 0.45, length, 0.06, plankWidth, tint(i));
  }
  if (!backless) {
    const v = -depth / 2 + 0.035;
    // The seat and back are made from separate boards with a narrow air gap.
    for (let i = 0; i < 2; i++)
      at(0, v, 0.645 + i * 0.18, length, 0.155, 0.052, tint(i + planks));
  }
  const supports = Math.max(2, Math.ceil(length / 1.4));
  for (let i = 0; i < supports; i++) {
    const u = (i / (supports - 1) - 0.5) * (length - Math.min(0.24, length / 3));
    const post = Math.min(0.09, depth * 0.17);
    // Separate legs and a cross member leave space visible underneath the seat.
    for (const side of [-1, 1]) {
      const v = side * depth * 0.32;
      at(u, v, (low - y + 0.40) / 2, post, legHeight - 0.03, post, frame);
    }
    at(u, 0, 0.395, post, 0.065, depth * 0.87, frame);
    if (!backless) {
      const v = -depth / 2 + Math.max(0.036, post / 2);
      at(u, v, 0.68, post, 0.48, post, frame);
    }
  }
}

export function buildCampusBenches(scene, world) {
  const lanes = fixtureLanes(world);
  const benches = [], rejected = [];
  const occupied = [];
  const acc = new Acc();
  for (const [id, x, z, tx, tz, length, depth] of campusBenchSurvey) {
    const axis = Math.hypot(tx, tz);
    const bench = { id, x, z, tx: tx / axis, tz: tz / axis, nx: tz / axis, nz: -tx / axis,
      length, depth: Math.max(0.30, depth), backless: length >= 3.7 || depth > 0.84 || SCULPTURE_SEATS.has(id) };
    const reason = checkPlacement(world, lanes, bench, occupied);
    if (reason) { rejected.push({ id, x, z, reason }); continue; }
    modelBench(acc, bench, world.quality === 'low');
    occupied.push(benchFootprint(bench));
    benches.push(bench);
  }
  world.benches = benches;
  world.benchSurveyOmissions = rejected;
  for (const { x, z, y, low, tx, tz, length, depth } of benches) {
    const reach = Math.max(0.10, (length - depth) / 2);
    world.addRail(x - tx * reach, z - tz * reach, x + tx * reach, z + tz * reach, low, y + 0.48, depth);
  }
  if (!acc.empty) {
    const mesh = new THREE.Mesh(acc.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }));
    mesh.name = 'Surveyed campus benches';
    mesh.receiveShadow = true;
    mesh.layers.set(1);
    scene.add(mesh);
  }
}
