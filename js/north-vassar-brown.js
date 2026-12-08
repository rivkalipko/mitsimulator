import * as THREE from 'three';
import { Acc, addBox, addFlatPoly, addWalls, hash1, ringArea } from './world.js';
import { textTexture } from './textures.js';

export const BROWN_BUILDING = '39';

const front = [-67.5, -144.4], corner = [-36.3, -158.2];
const span = Math.hypot(corner[0] - front[0], corner[1] - front[1]);
const ux = (corner[0] - front[0]) / span, uz = (corner[1] - front[1]) / span;
const vx = -uz, vz = ux;
const angle = Math.atan2(-uz, ux);
// The original Vassar driveway is posted at 12 ft in the February 2026 city survey.
const soffit = 3.67;
const courtDepth = 30.72;
const C = (hex) => new THREE.Color(hex);
const concrete = C('#9d9385'), finish = C('#afa596'), archCeiling = C('#6e6251');
const wood = C('#373739'), spandrel = C('#4f5354'), lobbyGlass = C('#5d6a6b');

const point = (u, d, y) => [front[0] + u * ux + d * vx, y, front[1] + u * uz + d * vz];
const outline = (a, b, c, d) => [[a, c], [b, c], [b, d], [a, d]].flatMap(([u, v]) => {
  const [x, , z] = point(u, v, 0);
  return [x, z];
});
const lateral = (x, z) => ((x - front[0]) * vx + (z - front[1]) * vz);

export function prepareBrownBuilding(data) {
  const block = data.B.find((row) => row.ref === BROWN_BUILDING && row.p[0] === front[0] && row.p[1] === front[1]);
  if (block) block.m = soffit;
}

function box(acc, a, b, d0, d1, y0, y1, color) {
  const [x, y, z] = point((a + b) / 2, (d0 + d1) / 2, (y0 + y1) / 2);
  addBox(acc, x, y, z, b - a, y1 - y0, d1 - d0, angle, color);
}

function wall(acc, a, b, d, y0, y1, color, side) {
  const p = point(a, d, y0), q = point(b, d, y0), r = point(b, d, y1), s = point(a, d, y1);
  if (side > 0) acc.quad(p, q, r, s, color);
  else acc.quad(q, p, s, r, color);
}

function mesh(root, acc, name, options = {}, castShadow = true) {
  if (acc.empty) return;
  const part = new THREE.Mesh(acc.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.87, ...options }));
  part.name = name;
  part.castShadow = castShadow;
  part.receiveShadow = true;
  root.add(part);
}

function addSolid(world, ring, base, top, name) {
  const x = ring.filter((_, i) => i % 2 === 0), z = ring.filter((_, i) => i % 2 !== 0);
  world.addBuilding({
    ref: BROWN_BUILDING, i: -1, name, ring, holes: [], base, top, wallTop: top, roof: 'flat', part: true,
    minx: Math.min(...x), maxx: Math.max(...x), minz: Math.min(...z), maxz: Math.max(...z),
    cx: (Math.min(...x) + Math.max(...x)) / 2, cz: (Math.min(...z) + Math.max(...z)) / 2,
    area: Math.abs(ringArea(ring)), rh: 0, R: 1, Rmax: 1,
  });
}

function facade(structure, trim, panes, edge, side, end, height) {
  const start = side > 0 ? 0.19 : 0;
  const piers = [start + 0.38, 11.38, 22.94, end - 0.38];
  const width = i => (i === 1 || i === 2 ? 0.29 : 0.38);
  const bandTop = 4.98, pitch = (height - bandTop) / 5;
  const inset = edge - side * 0.70;
  const rear = edge - side * 0.8;
  const beam = (a, b, y0, y1, color) => box(structure, a, b, Math.min(edge, rear), Math.max(edge, rear), y0, y1, color);
  // The continuous soffit below the block also forms the underside of this beam.
  const lintel = outline(start, end, Math.min(edge, rear), Math.max(edge, rear));
  addWalls(structure, lintel, soffit, bandTop, concrete, 1);
  addFlatPoly(structure, lintel, null, bandTop, concrete);
  for (let row = 0; row < 5; row++) {
    const y0 = bandTop + row * pitch;
    const y1 = y0 + pitch - (row === 4 ? 0.50 : 0.57);
    beam(start, end, y1, y0 + pitch, finish.clone().multiplyScalar(0.91 + row * 0.011));
    for (let i = 0; i < piers.length; i++) {
      beam(piers[i] - width(i), piers[i] + width(i), y0, y1, concrete);
    }
    for (let bay = 0; bay < 3; bay++) {
      const a = piers[bay] + width(bay), b = piers[bay + 1] - width(bay + 1);
      wall(trim, a, b, inset - side * 0.068, y0, y1, wood, side);
      const service = side < 0 && bay === 0 ? 2.50 : 0;
      const first = a + service;
      const count = Math.round((b - first) / 0.88);
      for (let i = 0; i < count; i++) {
        const u = first + (b - first) * i / count, v = first + (b - first) * (i + 1) / count;
        const shade = C('#596567').multiplyScalar(0.73 + 0.41 * hash1(i + 13 * bay + 23 * row + side * 3));
        wall(panes, u + 0.063, v - 0.063, inset, y0 + 0.84, y1 - 0.09, shade, side);
        wall(trim, u + 0.063, v - 0.063, inset, y0 + 0.09, y0 + 0.76, spandrel, side);
        for (const [minY, maxY] of [[y0 + 0.098, y0 + 0.755], [y0 + 0.846, y1 - 0.094]]) {
          wall(trim, Math.max(first, u - 0.063), u + 0.063, inset + side * 0.021, minY, maxY, wood, side);
        }
      }
      for (const [minY, maxY] of [[y0, y0 + 0.098], [y0 + 0.755, y0 + 0.846], [y1 - 0.094, y1]]) {
        wall(trim, first, b, inset + side * 0.021, minY, maxY, wood, side);
      }
      wall(trim, b - 0.064, b, inset + side * 0.021, y0 + 0.098, y0 + 0.755, wood, side);
      wall(trim, b - 0.064, b, inset + side * 0.021, y0 + 0.846, y1 - 0.094, wood, side);
      if (service > 0) {
        wall(trim, a, first, inset, y0, y1, wood, side);
        for (let y = y0 + 0.13; y < y1 - 0.12; y += 0.24) {
          const d = inset + side * 0.12;
          box(trim, a + 0.09, first - 0.09, Math.min(inset, d), Math.max(inset, d), y, y + 0.043, spandrel);
        }
      }
      if (row < 4 && bay === 1) {
        const u = (a + b) / 2;
        beam(u - 0.096, u + 0.096, y0, y1, concrete);
      }
    }
  }
}

function splayedPier(world, structure, u, d) {
  const levels = [[0.08, 0.49], [soffit, 0.34]];
  const rings = levels.map(([y, h]) => [[-h,-h],[h,-h],[h,h],[-h,h]].map(([a,b]) => point(u + a, d + b, y)));
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    structure.quad(rings[0][i], rings[1][i], rings[1][j], rings[0][j], finish);
  }
  addSolid(world, outline(u - 0.48, u + 0.48, d - 0.48, d + 0.48), 0, soffit, 'Building 39 concrete pier');
}

function entrance(trim, panes, a, b, edge, side) {
  const width = b - a, mid = (a + b) / 2;
  box(trim, a, b, edge - .045, edge + .045, 3.38, soffit, spandrel);
  box(trim, a, b, edge - .035, edge + .035, .08, .21, finish);
  for (let i = 0; i < 8; i++) {
    const u = a + width * i / 8;
    wall(panes, u + 0.025, u + width / 8 - 0.025, edge, 0.22, 3.33, lobbyGlass, side);
    box(trim, u - 0.027, u + 0.027, edge - 0.033, edge + 0.033, 0.13, 3.40, wood);
  }
  box(trim, b - 0.04, b + 0.018, edge - 0.033, edge + 0.033, 0.13, 3.40, wood);
  for (const y of [0.20, 2.61, 3.36]) box(trim, a, b, edge - 0.05, edge + 0.05, y - 0.034, y + 0.034, wood);
  const radius = 1.21, pieces = 10;
  const vestibulePoint = (k, y) => {
    const t = k / pieces * Math.PI;
    return point(mid + radius * Math.cos(t), edge + side * (0.09 + radius * Math.sin(t)), y);
  };
  for (let i = 0; i < pieces; i++) {
    const low = vestibulePoint(i, 0.15), high = vestibulePoint(i, 2.60);
    const nextLow = vestibulePoint(i + 1, 0.15), nextHigh = vestibulePoint(i + 1, 2.60);
    if (side > 0) panes.quad(nextLow, low, high, nextHigh, lobbyGlass.clone().multiplyScalar(0.93 + i % 3 * 0.03));
    else panes.quad(low, nextLow, nextHigh, high, lobbyGlass.clone().multiplyScalar(0.93 + i % 3 * 0.03));
    addBox(trim, low[0], 1.38, low[2], 0.047, 2.48, 0.047, 0, C('#a7aca7'));
  }
  const vestibule = Array.from({length: pieces + 1}, (_, i) => {
    const [x,,z] = vestibulePoint(i, 0);
    return [x,z];
  }).flat();
  addFlatPoly(trim, vestibule, null, 2.67, wood);
  addWalls(trim, vestibule, 2.60, 2.67, finish, 1);
  return vestibule;
}

export function buildBrownBuilding(world, parent) {
  const parts = world.byRef.get(BROWN_BUILDING)?.parts;
  const block = parts?.find((b) => b.base === soffit && b.ring[0] === front[0]);
  if (!block) return;
  const root = new THREE.Group();
  root.name = '39 Brown Building, 2025 exterior';
  parent.add(root);
  const structure = new Acc(), trim = new Acc(), panes = new Acc(), roofs = new Acc(true, world.groundTex?.roof?.size ?? 10);
  const entryPaving = new Acc(true, 3.9);
  facade(structure, trim, panes, 0, -1, span, block.top);
  facade(structure, trim, panes, courtDepth, 1, 35.29, block.top);
  const ring = block.ring, direction = Math.sign(ringArea(ring));
  for (let i = 0; i < ring.length; i += 2) {
    const j = (i + 2) % ring.length;
    const d0 = lateral(ring[i], ring[i + 1]), d1 = lateral(ring[j], ring[j + 1]);
    if ((Math.abs(d0) < 0.12 && Math.abs(d1) < 0.12) || (d0 > 30.6 && d1 > 30.6)) continue;
    const a = [ring[i], soffit, ring[i + 1]], b = [ring[j], soffit, ring[j + 1]];
    const c = [b[0], block.top, b[2]], d = [a[0], block.top, a[2]];
    if (direction > 0) structure.quad(b, a, d, c, concrete);
    else structure.quad(a, b, c, d, concrete);
  }
  addFlatPoly(roofs, ring, block.holes, block.top, C('#96928b'));
  addFlatPoly(structure, ring, block.holes, soffit, archCeiling, false);
  for (const [a,b] of [[1.38,10.63],[23.49,33.01]]) {
    for (let u = a; u < b; u += 0.42) {
      addFlatPoly(trim, outline(u, u + 0.095, 0.32, 30.49), null, soffit - 0.016, C('#655a4b'), false);
    }
  }
  for (const p of parts.filter((p) => p.base >= block.top)) {
    addWalls(structure, p.ring, p.base, p.top, finish, 1);
    addFlatPoly(roofs, p.ring, p.holes, p.top, C('#a7a8a4'));
  }

  const a = 11.45, b = 22.77, north = 2.04, south = 28.62;
  const lobby = outline(a, b, north, south);
  addSolid(world, lobby, 0, soffit, 'Building 39 central lobby');
  for (const side of [-1, 1]) {
    const vestibule = entrance(trim, panes, a, b, side < 0 ? north : south, side);
    addSolid(world, vestibule, 0.06, 2.67, 'Building 39 revolving vestibule');
  }
  for (const u of [a, b]) {
    box(structure, u - 0.075, u + 0.075, north, south, 0.12, soffit, concrete);
    box(trim, u - 0.093, u + 0.093, north - 0.03, south + 0.03, 0.14, 0.27, wood);
  }
  for (const d of [0.84, 10.55, 20.45, 29.89]) {
    for (const u of [0.89, 11.05, 23.10, 33.56]) splayedPier(world, structure, u, d);
  }
  const granite = C('#a9a79d');
  addFlatPoly(entryPaving, outline(8.10, 25.94, -1.32, 32.20), null, 0.091, granite);
  for (const u of [8.1, 25.94]) box(structure, u - 0.062, u + 0.062, -1.32, 32.20, 0.017, 0.128, finish);
  for (const u of [5.68, 28.47]) {
    for (let d = 2; d < courtDepth - 1; d += 6.25) box(trim, u - 0.24, u + 0.24, d - 0.115, d + 0.115, soffit - 0.075, soffit - 0.005, C('#b7ab89'));
  }
  if (typeof document !== 'undefined') {
    const texture = textTexture('12 FOOT CLEARANCE', { w: 512, h: 96, font: '600 55px Arial, sans-serif', color: '#383028', bg: '#ebcb29' });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.20), new THREE.MeshStandardMaterial({ map: texture, roughness: 0.8 }));
    sign.name = 'Building 39 Vassar clearance sign';
    sign.position.set(...point(5.68, -0.025, 4.17));
    sign.rotation.y = Math.atan2(-vx, -vz);
    root.add(sign);
  }
  mesh(root, structure, 'Recessed concrete bay frames and splayed piers');
  mesh(root, trim, 'Window sash and dark lower panels', { roughness: 0.69 }, false);
  mesh(root, panes, 'Brown Building inset laboratory and lobby glazing', { roughness: 0.48, metalness: 0.10, side: THREE.DoubleSide }, false);
  mesh(root, roofs, 'Brown Building roof and penthouse roof', { map: world.groundTex?.roof?.map ?? null });
  mesh(root, entryPaving, 'Covered lobby and underpass pavers', { map: world.groundTex?.concrete?.map ?? null }, false);
}
