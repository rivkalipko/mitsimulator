import * as THREE from 'three';
import { Acc } from './world.js';
import { kresgeOvalSections } from './kresge-oval-survey.js';

// The Alchemist's concrete apron and its two approaches, traced from the 2025 ortho.
export const STRATTON_SCULPTURE_PAVING = [
  -161.30,61.22,-157.05,59.94,-156.37,58.41,-156.73,56.88,-156.21,55.05,
  -155.07,53.38,-153.29,52.48,-151.29,52.23,-149.54,52.55,-148.03,53.43,-147.03,54.53,
  -146.14,56.55,-145.12,57.57,-143.78,57.71,-140.24,56.72,-139.48,59.72,-160.51,64.18,
];

const cellSize = 4;
const cellKey = (x, z) => x * 100003 + z;
const triangles = kresgeOvalSections.flatMap(([, faces]) => faces);
const cells = new Map();
for (const triangle of triangles) {
  const [ax, , az, bx, , bz, cx, , cz] = triangle;
  const firstX = Math.floor(Math.min(ax, bx, cx) / cellSize), lastX = Math.floor(Math.max(ax, bx, cx) / cellSize);
  const firstZ = Math.floor(Math.min(az, bz, cz) / cellSize), lastZ = Math.floor(Math.max(az, bz, cz) / cellSize);
  for (let x = firstX; x <= lastX; x++) for (let z = firstZ; z <= lastZ; z++) {
    const key = cellKey(x, z);
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(triangle);
  }
}

export function kresgeOvalMatches(ring) {
  return kresgeOvalSections.some(([outline]) => outline.length === ring.length && outline[0] === ring[0] && outline[1] === ring[1]);
}

export function kresgeOvalHeight(x, z) {
  if (x < -250 || x > -150 || z < 105 || z > 196) return 0;
  const nearby = cells.get(cellKey(Math.floor(x / cellSize), Math.floor(z / cellSize)));
  if (!nearby) return 0;
  for (const [ax, ay, az, bx, by, bz, cx, cy, cz] of nearby) {
    const determinant = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    if (Math.abs(determinant) < 0.00001) continue;
    const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / determinant;
    const v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / determinant;
    if (Math.min(u, v, 1 - u - v) >= -0.00002) return ay * u + by * v + cy * (1 - u - v);
  }
  return 0;
}

export function buildKresgeOval(world, material, shade) {
  const grass = new Acc(true, world.groundTex.grass.size);
  for (const [ax, ay, az, bx, by, bz, cx, cy, cz] of triangles) {
    const color = shade((ax + bx + cx) / 3, (az + bz + cz) / 3);
    if ((bz - az) * (cx - ax) - (bx - ax) * (cz - az) > 0) grass.tri(ax, ay, az, bx, by, bz, cx, cy, cz, color);
    else grass.tri(ax, ay, az, cx, cy, cz, bx, by, bz, color);
  }
  const mesh = new THREE.Mesh(grass.geometry(), material);
  mesh.name = 'Kresge Oval surveyed lawn slope';
  mesh.receiveShadow = true;
  world.group.add(mesh);
}
