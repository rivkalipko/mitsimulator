import * as THREE from 'three';
import { Acc, addBox, addFlatPoly, addWalls, hash1, offsetRing } from './world.js';
import { campusBrickMaterial, exposedFaces, openingFitsFace } from './west-campus-buildings.js';

const REF = 'W70';
const C = (hex) => new THREE.Color(hex);
const brickColor = C('#8b5446'), frameColor = C('#d0cdbe');
const roofColor = C('#c8c6be'), metalColor = C('#555e59'), concrete = C('#b8b5a9');
const shelterRoof = [-735.1,521.3, -727.4,518.3, -719.9,535.9, -727.5,539.0];

// The old OpenStreetMap part mosaic labels the complete residence footprint as a
// 3 m gap fill. The continuous white roof is five storeys above its courtyards.
export function prepareNewHouse(data) {
  for (const part of data.B) {
    if (!part.ref && part.p[0] === -734.8 && part.p[1] === 520.8) {
      Object.assign(part, { p: shelterRoof, ref: REF, n: 'W70 New House', h: 3.51, m: 3.01, part: 1, newHouseShelter: true });
    }
    if (part.ref !== REF || part.newHouseShelter) continue;
    const xs = part.p.filter((_, i) => i % 2 === 0);
    const zs = part.p.filter((_, i) => i % 2 === 1);
    const [u, v] = alongSite(xs.reduce((sum, x) => sum + x) / xs.length, zs.reduce((sum, z) => sum + z) / zs.length);
    if (part.fill) {
      part.h = 13.65;
      delete part.o;
    } else if (part.m === 16) {
      part.m = 13.65;
      part.h = 18.05;
    } else if (part.m === 10 || part.m === 4) {
      part.m = part.m === 10 ? 8.63 : 3.35;
      part.h = 13.65;
      const inward = v < 16 ? 1 : -1;
      const depths = xs.map((x, i) => alongSite(x, zs[i])[1] * inward);
      const innerEdge = Math.max(...depths);
      part.p = part.p.map((value, i) => {
        if (depths[i >> 1] < innerEdge - 0.45) return value;
        return value + inward * 0.39 * (i % 2 ? 0.913 : 0.406);
      });
    } else if (u > 16 && u < 85 && v > 36 && (part.h === 4 || part.h === 7)) {
      part.newHouseTerrace = true;
      part.h = part.h === 4 ? 3.77 : 6.24;
    } else if (u > 80) {
      // LiDAR separates the east service annex and the original residence.
      const annexHeights = { 3: 2.63, 4: u > 92 ? 3.15 : 3.58, 5: 7.25, 7: 5.62, 10: 4.05, 12: 8.77, 18: 4.85 };
      part.h = annexHeights[part.h] ?? part.h;
    }
  }
}

function panel(acc, face, a, b, low, high, depth, color) {
  if (b - a < 0.003 || high - low < 0.003) return;
  const { x, z, tx, tz, nx, nz } = face;
  const pa = [x + tx * a + nx * depth, z + tz * a + nz * depth];
  const pb = [x + tx * b + nx * depth, z + tz * b + nz * depth];
  for (const [u, height, p] of [[a,low,pa],[b,low,pb],[b,high,pb],[a,low,pa],[b,high,pb],[a,high,pa]]) {
    acc.v(p[0], height, p[1], nx, 0, nz, color, face.offset + u, height);
  }
}

function pane(trim, glass, f, a, b, low, high, count, seed, door = false) {
  const frameBar = (left, right, bottom, top) => {
    const u = (left + right) / 2, depth = -0.035;
    addBox(trim, f.x + f.tx * u + f.nx * depth, (bottom + top) / 2, f.z + f.tz * u + f.nz * depth,
      right - left, top - bottom, 0.118, Math.atan2(-f.tz, f.tx), frameColor);
  };
  const rail = low + (high - low) * (door ? 0.73 : (count > 1 ? 0.44 : 0.40));
  for (const [left, right] of [[a - 0.014, a + 0.051], [b - 0.051, b + 0.014]]) frameBar(left, right, low - 0.014, high + 0.014);
  for (const [bottom, top] of [[low - 0.014, low + 0.051], [high - 0.051, high + 0.014]]) frameBar(a + 0.051, b - 0.051, bottom, top);
  const stop = 0.023;
  const width = (b - a) / count;
  for (let p = 0; p < count; p++) {
    const start = a + width * p, end = start + width;
    const tone = hash1(seed * 1.93 + p * 8.4);
    const skyGlass = C('#526467').lerp(C('#a7aba2'), tone * 0.51);
    const below = C(door && tone > 0.66 ? '#6d6757' : '#394749').lerp(C('#757970'), tone * 0.59);
    const frameLeft = start + (p === 0 ? 0.051 : stop);
    const frameRight = end - (p === count - 1 ? 0.051 : stop);
    if (p > 0) frameBar(start - stop, start + stop, low + 0.051, high - 0.051);
    frameBar(frameLeft, frameRight, rail - stop, rail + stop);
    panel(glass, f, frameLeft - 0.006, frameRight + 0.006, low + 0.045, rail - 0.017, -0.065, below);
    panel(glass, f, frameLeft - 0.006, frameRight + 0.006, rail + 0.017, high - 0.045, -0.065, skyGlass);
  }
}

function alongSite(x, z) {
  return [(x + 746) * 0.913 - (z - 493) * 0.406, (x + 746) * 0.406 + (z - 493) * 0.913];
}

function facade(stone, trim, glazing, f, src) {
  const middle = (f.lo + f.hi) / 2;
  const [u, v] = alongSite(f.x + f.tx * middle, f.z + f.tz * middle);
  const parallel = Math.abs(f.tx * 0.913 - f.tz * 0.406) > 0.85;
  const core = !!src.fill;
  const projection = f.part.base >= 4;
  const narrow = f.L < 1.75;
  const eastService = u > 95 && v < 23;
  const courtSpine = parallel && v > 11.9 && v < 23.3;
  const commonRoom = core && (courtSpine || (!parallel && v > 13 && v < 30)) || src.h <= 7 && parallel && v > 26 && !eastService;
  const max = f.high, min = f.low;
  const tone = eastService ? C('#8f6860') : brickColor.clone().multiplyScalar(0.94 + hash1(f.x * 1.54 + f.z * 2.7) * 0.12);
  if (min < 0.15) panel(trim, f, f.lo, f.hi, min, Math.min(max, 0.20), 0.016, C('#857d73'));
  if (f.high > f.part.wallTop - 0.018) {
    panel(trim, f, f.lo, f.hi, max - 0.065, max + 0.020, 0.018, C('#6e6860'));
  }
  if (narrow || eastService || (src.h >= 17.7 && src.m >= 13.7)) {
    panel(stone, f, f.lo, f.hi, min, max, 0, tone);
    return;
  }

  const bays = Math.max(1, Math.round(f.L / 2.47));
  const spacing = f.L / bays;
  const seed = f.offset * 5.89;
  const openings = new Map();
  const addOpening = (a, b, low, high, count, tint, door) => {
    if (b - a < 0.49 || high - low < 0.45 || !openingFitsFace(f, a, b, low, high, 0.075)) return;
    if (!openings.has(low)) openings.set(low, { high, spans: [] });
    openings.get(low).spans.push([a, b]);
    pane(trim, glazing, f, a, b, low, high, count, tint, door);
  };
  for (let row = 0; row < 5; row++) {
    const low = [0.31, 3.34, 5.91, 8.50, 11.13][row];
    const high = [2.88, 5.02, 7.57, 10.19, 12.82][row];
    if (low - 0.054 < min || high + 0.09 > max) continue;
    const ribbon = (row === 0 && commonRoom) || (row === 2 && core && courtSpine) ||
      (projection && parallel && f.L > 4) || (src.newHouseTerrace && row === 1 && commonRoom);
    if (ribbon) {
      const a = Math.max(f.lo + 0.08, 0.34), b = Math.min(f.hi - 0.08, f.L - 0.34);
      addOpening(a, b, row === 0 ? 0.26 : low, row === 0 ? 3.05 : high,
        Math.max(1, Math.round((b - a) / (row === 0 ? 1.22 : 0.88))), seed + row, row === 0);
      continue;
    }
    if ((projection && !parallel) || (row === 0 && src.h <= 7 && !commonRoom)) continue;
    for (let i = 0; i < bays; i++) {
      const center = (i + 0.5) * spacing;
      const width = Math.min(1.28 + hash1(seed + i) * 0.20, spacing * 0.73);
      const a = center - width / 2, b = center + width / 2;
      if (a <= f.lo + 0.10 || b >= f.hi - 0.10) continue;
      addOpening(a, b, row === 0 ? 0.80 : low, row === 0 ? 2.65 : high, 1, seed + i + row * 42);
    }
  }
  let bottom = min;
  for (const [low, { high, spans }] of openings) {
    panel(stone, f, f.lo, f.hi, bottom, low, 0, tone);
    let left = f.lo;
    for (const [a, b] of spans) {
      panel(stone, f, left, a, low, high, 0, tone);
      left = b;
    }
    panel(stone, f, left, f.hi, low, high, 0, tone);
    bottom = high;
  }
  panel(stone, f, f.lo, f.hi, bottom, max, 0, tone);
}

function mesh(group, acc, name, options = {}, cast = false, material = null) {
  if (acc.empty) return;
  const result = new THREE.Mesh(acc.geometry(), material ?? new THREE.MeshStandardMaterial({ vertexColors: true, ...options }));
  result.name = name;
  result.castShadow = cast;
  result.receiveShadow = true;
  group.add(result);
}

function rail(world, blocks, a, b, height, base = 0.08) {
  const [ax, az] = a, [bx, bz] = b;
  const dx = bx - ax, dz = bz - az, length = Math.hypot(dx, dz), angle = Math.atan2(-dz, dx);
  addBox(blocks, (ax + bx) / 2, base + height, (az + bz) / 2, length, 0.055, 0.059, angle, metalColor);
  addBox(blocks, (ax + bx) / 2, base + 0.13, (az + bz) / 2, length, 0.035, 0.040, angle, metalColor);
  const bars = Math.ceil(length / 0.115);
  for (let k = 0; k <= bars; k++) {
    const t = k / bars, size = k % 18 === 0 || k === bars ? 0.055 : 0.022;
    addBox(blocks, ax + dx * t, base + height / 2, az + dz * t, size, height, size, angle, metalColor);
  }
  world.addRail(ax, az, bx, bz, base, base + height, 0.075);
}

// Heights are relative to the Amherst Alley sidewalk. The same triangulated paving
// is used for the walking surface so grades match the visible path.
function gradePaving(world, paving) {
  const controls = [[-729,517,0.30,21], [-699,500,0.36,12], [-674,492,0.34,10]];
  const vertices = paving.pos;
  for (let i = 0; i < vertices.length; i += 3) {
    const x = vertices[i], z = vertices[i + 2];
    for (const [sx, sz, rise, reach] of controls) {
      const t = Math.max(0, 1 - Math.hypot(x - sx, z - sz) / reach);
      vertices[i + 1] = Math.max(vertices[i + 1], 0.08 + rise * t);
    }
  }
  const triangles = [];
  for (let i = 0; i < vertices.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = vertices.slice(i, i + 9);
    const det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    if (Math.abs(det) > 0.001) triangles.push({ ax, ay, az, bx, by, bz, cx, cy, cz, det });
  }
  (world.extraGround ??= []).push((x, z) => {
    if (x < -762 || x > -666 || z < 454 || z > 544) return null;
    let grade = null;
    for (const { ax, ay, az, bx, by, bz, cx, cy, cz, det } of triangles) {
      const a = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / det;
      const b = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / det;
      if (a >= 0 && b >= 0 && a + b <= 1) grade = Math.max(grade ?? 0, a * ay + b * by + (1 - a - b) * cy);
    }
    return grade;
  });
}

function bikeShelter(world, shell, trim, paving, y) {
  const [ax, az, bx, bz, , , dx, dz] = shelterRoof;
  const angle = Math.atan2(az - bz, bx - ax);
  const at = (u, v) => [ax + (bx - ax) * u + (dx - ax) * v, az + (bz - az) * u + (dz - az) * v];
  addFlatPoly(paving, shelterRoof, null, 0.088, concrete);
  addFlatPoly(shell, shelterRoof, null, y, C('#a7adab'));
  addFlatPoly(shell, shelterRoof, null, y - 0.21, C('#676e69'), false);
  addWalls(shell, shelterRoof, y - 0.21, y, C('#74827f'), 1);
  for (let k = 1; k < 22; k++) {
    const [x, z] = at(0.5, k / 22);
    addBox(trim, x, y + 0.013, z, 8.14, 0.021, 0.027, angle, C('#8d9b99'));
  }
  for (const v of [0.04, 0.265, 0.5, 0.735, 0.96]) {
    for (const u of [0.055, 0.945]) {
      const [x, z] = at(u, v);
      addBox(trim, x, (y - 0.14) / 2, z, 0.113, y - 0.14, 0.113, angle, metalColor);
      world.addRail(x - 0.056, z, x + 0.056, z, 0.08, y - 0.14, 0.113);
    }
    const [x, z] = at(0.5, v);
    addBox(trim, x, y - 0.26, z, 7.70, 0.17, 0.094, angle, metalColor);
  }
  for (let k = 0; k < 18; k++) {
    for (const u of [0.25, 0.75]) {
      const v = 0.10 + k * 0.045;
      for (const du of [-0.040, 0.040]) {
        const [x, z] = at(u + du, v);
        addBox(trim, x, 0.44, z, 0.039, 0.74, 0.039, angle, metalColor);
      }
      const [x, z] = at(u, v);
      addBox(trim, x, 0.82, z, 0.69, 0.045, 0.038, angle, metalColor);
    }
  }
}

const walks = [
  [-760.5,493.5, -748.9,488.3, -745.0,496.6, -741.3,503.1, -740.7,506.8, -737.3,514.6,
    -736.0,514.0, -734.3,515.8, -728.4,513.6, -726.2,517.3, -738.8,520.8, -742.3,517.8,
    -745.4,511.4, -748.8,502.5, -752.4,496.3, -757.9,498.8, -759.9,496.9],
  [-738.9,517.0, -726.8,513.4, -724.2,517.3, -735.1,521.3, -733.5,525.1, -738.3,526.8, -742.1,518.9],
  [-727.3,538.7, -725.6,537.9, -723.9,542.0, -725.8,542.8],
  [-723.9,537.5, -722.3,536.6, -720.5,540.6, -722.3,541.5],
  [-734.7,483.1, -732.8,482.4, -730.3,487.1, -726.9,485.7, -726.2,487.1, -729.9,489.0,
    -725.7,497.6, -730.5,500.0, -731.5,498.7, -727.7,496.7],
  [-706.7,472.0, -704.6,471.3, -702.8,475.3, -698.6,473.7, -698.0,475.0, -702.3,477.1,
    -699.3,485.1, -703.7,487.2, -704.3,485.6, -701.3,484.0],
  [-683.8,459.9, -670.6,454.5, -668.9,455.1, -669.7,463.9, -670.8,469.1, -672.5,473.0,
    -675.7,475.1, -677.2,473.2, -678.6,469.1, -679.7,465.1],
  [-695.74,528.63, -694.06,527.95, -696.12,522.89, -697.19,519.49, -699.09,514.21, -700.69,511.19,
    -702.52,511.87, -700.84,515.27, -699.32,520.32, -697.64,523.50],
  [-704.50,511.49, -705.72,509.83, -704.65,508.09, -702.44,506.81, -699.32,505.75, -696.80,505.0,
    -695.36,506.20, -694.82,509.38, -696.58,509.98, -698.94,510.36, -700.92,511.34, -702.59,512.85],
  [-703.24,509.61, -701.35,508.77, -705.79,498.51, -707.18,499.07],
  [-669.0,517.2, -667.1,515.9, -670.9,505.2, -673.3,499.0, -670.7,498.0, -668.2,496.6,
    -668.9,494.7, -675.5,497.0, -677.3,498.0, -678.4,500.7, -676.9,502.4, -675.1,501.1, -673.4,503.8, -672.1,507.3],
];

export function buildNewHouse(world) {
  const parts = world.byRef.get(REF)?.parts;
  if (!parts?.length) return;
  const group = new THREE.Group();
  group.name = 'W70 New House residence, courtyards and bicycle shelter';
  world.group.add(group);
  const masonry = new Acc(true), trim = new Acc(), glazing = new Acc(), roofs = new Acc(true, world.groundTex.roof.size);
  const greenery = new Acc(true, 4), paving = new Acc(true, 3.4);
  const mainParts = parts.filter((b) => !world.data.B[b.i].newHouseShelter);
  for (const f of exposedFaces(world, mainParts, REF)) facade(masonry, trim, glazing, f, world.data.B[f.part.i]);
  for (const b of mainParts) {
    const src = world.data.B[b.i];
    const planted = src.newHouseTerrace;
    addFlatPoly(roofs, b.ring, b.holes, b.top, planted ? C('#96887a') : roofColor);
    if (b.base > 3 && b.base < 14) addFlatPoly(roofs, b.ring, null, b.base, C('#ada79c'), false);
    if (planted) {
      const bed = offsetRing(b.ring, -0.40);
      addFlatPoly(greenery, bed, null, b.top + 0.095, C('#879052'), true,
        (x, z) => C('#8a9258').lerp(C('#78654b'), hash1(x * 13.13 + z * 2.15) * 0.83));
      addWalls(masonry, b.ring, b.top - 0.025, b.top + 0.28, brickColor, 1);
      addWalls(masonry, bed, b.top + 0.092, b.top + 0.28, brickColor, -1);
      addFlatPoly(roofs, b.ring, [bed], b.top + 0.28, C('#958d80'));
      for (let i = 0; i < b.ring.length; i += 2) {
        const j = (i + 2) % b.ring.length;
        world.addRail(b.ring[i], b.ring[i + 1], b.ring[j], b.ring[j + 1], b.top, b.top + 0.28, 0.24);
      }
    } else if (src.fill) {
      // Back the joins between rooms and the main spine from behind the recessed glass.
      addWalls(masonry, offsetRing(b.ring, -0.16), b.base, b.top, brickColor, 1, 0, 1, 1);
      const inner = offsetRing(b.ring, -0.17);
      addWalls(masonry, b.ring, b.top - 0.015, b.top + 0.29, brickColor, 1);
      addWalls(masonry, inner, b.top, b.top + 0.29, brickColor, -1);
      addFlatPoly(roofs, b.ring, [inner], b.top + 0.29, C('#828279'));
    }
  }
  for (const ring of walks) addFlatPoly(paving, ring, null, 0.083, concrete);
  rail(world, trim, [-720.1, 535.4], [-715.6, 533.1], 1.19);
  const shelter = parts.find((b) => world.data.B[b.i].newHouseShelter);
  if (shelter) {
    const soffit = shelter.top - .21;
    shelter.baseHeight = () => soffit;
    bikeShelter(world, roofs, trim, paving, shelter.top);
  }
  gradePaving(world, paving);
  const seatAngle = Math.atan2(0.406, 0.913);
  for (const [x, z, length] of [[-703.81,510.13,2.22], [-676.62,498.88,2.38], [-670.91,495.86,2.31]]) {
    const y = world.groundAt(x, z, 1);
    addBox(trim, x, y + 0.20, z, length, 0.40, 0.62, seatAngle, C('#b3b1a6'));
    addBox(trim, x, y + 0.409, z, length + 0.09, 0.078, 0.66, seatAngle, C('#c1bdb0'));
    world.addRail(x - length * 0.455, z + length * 0.203, x + length * 0.455, z - length * 0.203, y, y + 0.45, 0.64);
  }
  mesh(group, masonry, 'W70 brick masonry and terrace parapets', {}, true, campusBrickMaterial());
  mesh(group, trim, 'W70 window frames, metal fencing and shelter supports', { roughness: 0.67, metalness: 0.11 }, true);
  mesh(group, glazing, 'W70 punched windows and glazed common rooms', { roughness: 0.47, metalness: 0.18 });
  mesh(group, roofs, 'W70 roofs and covered bicycle shelter', { map: world.groundTex.roof.map, roughness: 0.91 }, true);
  mesh(group, greenery, 'W70 six planted terrace roofs', { map: world.groundTex.grass?.map, roughness: 1 });
  mesh(group, paving, 'W70 accessible courtyard and shelter paving', {
    map: world.groundTex.concrete.map, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -6,
  });
}
