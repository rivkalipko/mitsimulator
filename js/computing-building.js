import * as THREE from 'three';
import { Acc, addBox, addFlatPoly, addWalls, hash1, STEP } from './world.js';
import { textTexture } from './textures.js';

const ref = '45';
const name = '45 Schwarzman College of Computing';
const origin = [-37, -194.7];
const ux = 0.833667313, uz = -0.552266975;
const heading = Math.atan2(-uz, ux);
const at = (u, v, y) => [origin[0] + ux * u - uz * v, y, origin[1] + uz * u + ux * v];
const local = (x, z) => {
  const dx = x - origin[0], dz = z - origin[1];
  return [ux * dx + uz * dz, -uz * dx + ux * dz];
};
const polygon = (points) => points.flatMap(([u, v]) => {
  const [x, , z] = at(u, v, 0);
  return [x, z];
});
const rect = (u0, u1, v0, v1) => polygon([[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);

// Cambridge PB-370 sections and floor plans, checked against completed SOM photography and 2025 MassGIS orthophotography.
// The upper floors cross the Grand Junction tracks. The Vassar frontage has a double skin with a recessed center bay.
const entrance = 0.61;
const third = entrance + 9.4488;
const fourth = entrance + 13.716;
const eighth = entrance + 30.7848;
const roof = entrance + 35.6616;
const floors = [entrance, entrance + 4.8768, third, fourth, fourth + 4.2672, fourth + 8.5344, fourth + 12.8016, eighth, roof];
const width = 66.4, back = -40.25, glass = -3.32, recess = -3.15;
const atriumWest = 24.4, atriumEast = 41.85;
const upperBase = third - 0.64;
const supportV = -39.55;
const supports = [3.7, 15.3, 26.4, 38.25, 49.9, 62.0];
const podium = [[1.12, glass], [65.36, glass], [65.36, -27.51], [47.8, -27.51], [47.8, -24.75],
  [38.2, -24.75], [38.2, -27.51], [1.12, -27.51]];
const upper = [[0, back], [width, back], [width, -0.38], [atriumEast, -0.38], [atriumEast, recess],
  [atriumWest, recess], [atriumWest, -0.38], [0, -0.38]];
const roofMass = [3.25, width, back, -6.38];
const centerAttic = [atriumWest, atriumEast, -6.38, recess];
const screenTop = roof - 0.18;
const screenSpans = [[-0.38, atriumWest + 0.72], [atriumEast - 0.72, width + 0.38]];
const screenBase = floors[1] + 0.02;
const glassRows = [floors[1] + 0.28, third + 0.21, fourth + 0.2, floors[4] + 0.21,
  floors[5] + 0.21, floors[6] + 0.21, eighth + 0.10, screenTop];
const screenBack = -0.95, screenFront = 0.27, paneFoot = 0.24, paneHead = -0.39;
const lowerWings = [[0, atriumWest], [atriumEast, width]];
const roofEquipment = [[21.1, 27.9, -22.5, -16.9, 1.26], [25.7, 32.2, -19.55, -13.77, 0.86],
  [40, 48.75, -18.85, -12.1, 1.46], [54.1, 62.1, -29.58, -19.13, 0.58], [57.6, 63.5, -34.15, -29.59, 0.78]];

const terrace = [4.6, 62, glass - 0.22, -0.62];
const platform = [14.02, 52.38];
const entrySteps = [
  [9.3, 57.1, -0.62, 2.29, 0.14],
  [10.28, 56.12, -0.62, 1.56, 0.28],
  [11.8, 54.6, -0.62, 0.83, 0.43],
  [14.02, 52.38, -0.62, 0.1, entrance],
];
const seatBounds = [28.2, 38.15];
const ramps = [[terrace[0], platform[0]], [terrace[1], platform[1]]];
const rampRise = (u, low, high) => THREE.MathUtils.lerp(0.018, entrance, THREE.MathUtils.clamp((u - low) / (high - low), 0, 1));

export function prepareComputingBuilding(data) {
  const current = data.B.findIndex((row) => row.ref === ref);
  if (current === -1 || data.B[current].part) return;
  const part = (p, m, h) => ({ p, m, h, n: name, ref, part: 1 });
  const parts = [
    part(polygon(podium), 0, upperBase),
    part(polygon(upper), upperBase, eighth),
    part(rect(...roofMass), eighth, roof + 0.035),
    part(rect(...centerAttic), eighth, roof - 0.72),
  ];
  for (const [u0, u1] of screenSpans) {
    const screen = part(rect(u0, u1, screenBack, screenFront), screenBase, screenTop);
    screen.screenSpan = [u0, u1];
    parts.push(screen);
  }
  for (const u of supports) {
    parts.push(part(rect(u - 1.37, u + 1.37, supportV - 0.58, supportV + 0.58), 0, 2.53));
    parts.push(part(rect(u - 0.22, u + 0.22, supportV - 0.21, supportV + 0.21), 2.53, upperBase));
  }
  for (const [a, b, d, e, h] of roofEquipment) parts.push(part(rect(a, b, d, e), roof + 0.035, roof + h));
  // The first projecting bays start above the recessed entrance terrace.
  for (const [a, b] of lowerWings) parts.push(part(rect(a, b, -6, -0.53), floors[1] + 0.08, upperBase));
  data.B[current] = parts[0];
  data.B.push(...parts.slice(1));
}

const c = (color) => new THREE.Color(color);
const palette = {
  concrete: c('#a9a7a3'), granite: c('#abaeb0'), cap: c('#ced0cc'), darkStone: c('#838581'),
  silver: c('#a2a9aa'), white: c('#c0c5c7'), ledge: c('#748288'), frame: c('#566771'),
  exteriorGlass: c('#98b8d1'), innerGlass: c('#9dabb5'), lobbyGlass: c('#84a8be'),
  oak: c('#c3a070'), oakPale: c('#cfaf81'), oakDark: c('#90704e'), leather: c('#a86d4d'),
  greyFloor: c('#a4a39d'), roof: c('#8e8a78'), sedum: c('#74725a'), screen: c('#a5a8a3'),
  warm: c('#ffd69e'), litOffice: c('#ffe7bb'),
};

function box(acc, u0, u1, v0, v1, y0, y1, shade) {
  const [x, y, z] = at((u0 + u1) / 2, (v0 + v1) / 2, (y0 + y1) / 2);
  addBox(acc, x, y, z, u1 - u0, y1 - y0, v1 - v0, heading, shade);
}

function front(acc, u0, u1, v, y0, y1, shade) {
  acc.quad(at(u0, v, y0), at(u1, v, y0), at(u1, v, y1), at(u0, v, y1), shade);
}

function beam(acc, from, to, thickness, depth, shade) {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
  const axis = new THREE.Vector3().subVectors(b, a).normalize();
  const side = axis.clone().cross(new THREE.Vector3(0, 0, 1));
  if (side.lengthSq() < 0.001) side.copy(axis).cross(new THREE.Vector3(1, 0, 0));
  side.normalize().multiplyScalar(thickness / 2);
  const normal = axis.clone().cross(side).normalize().multiplyScalar(depth / 2);
  const corner = (p, s, n) => p.clone().addScaledVector(side, s).addScaledVector(normal, n).toArray();
  const vertices = [a, b].flatMap((p) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([s, n]) => corner(p, s, n)));
  for (const [i, j, k, l] of [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [3, 2, 1, 0], [4, 5, 6, 7]]) {
    acc.quad(vertices[i], vertices[j], vertices[k], vertices[l], shade);
  }
}

function solidMesh(group, acc, options = {}, shadow = false) {
  if (acc.empty) return null;
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, ...options });
  const model = new THREE.Mesh(acc.geometry(), material);
  model.castShadow = shadow;
  model.receiveShadow = true;
  group.add(model);
  return model;
}

function glassMesh(group, acc, opacity, order) {
  const model = solidMesh(group, acc, { roughness: 0.20, metalness: 0.15, transparent: true,
    depthWrite: false, opacity, side: THREE.DoubleSide, emissive: c('#243f54'), emissiveIntensity: 0.24 });
  model.renderOrder = order;
}

function paving(group, world) {
  const stone = new Acc(), joints = new Acc(), rails = new Acc();
  const [u0, u1, v0, v1] = terrace;
  const [seatWest, seatEast] = seatBounds;
  box(stone, platform[0], platform[1], v0, v1, 0, entrance, palette.granite);
  for (const [a, b, inner, outer, rise] of entrySteps) box(stone, a, b, inner, outer, 0, rise, palette.granite);
  for (let u = platform[0] + 0.45; u < platform[1]; u += 1.28) box(joints, u, u + 0.014, v0, v1, entrance, entrance + 0.005, palette.darkStone);
  for (const v of [-2.71, -1.87, -1.05]) box(joints, platform[0], platform[1], v, v + 0.014, entrance, entrance + 0.005, palette.darkStone);
  for (const [low, high] of ramps) {
    const lowY = rampRise(low, low, high);
    const slopeQuad = (acc, vertices, shade) => {
      const [a, b, c, d] = vertices;
      if (high < low) acc.quad(a, d, c, b, shade);
      else acc.quad(a, b, c, d, shade);
    };
    slopeQuad(stone, [at(high, v0, entrance), at(low, v0, lowY), at(low, v1, lowY), at(high, v1, entrance)], palette.granite);
    slopeQuad(stone, [at(high, v1, entrance), at(low, v1, lowY), at(low, 2.24, 0.015), at(high, 2.24, 0.14)], palette.granite);
    const left = Math.min(low, high), right = Math.max(low, high);
    for (let u = left + 0.46; u < right - 0.2; u += 1.28) {
      const y = rampRise(u, low, high) + 0.003;
      const next = rampRise(u + 0.014, low, high) + 0.003;
      joints.quad(at(u + 0.014, v0, next), at(u, v0, y), at(u, v1, y), at(u + 0.014, v1, next), palette.darkStone);
    }
  }
  box(stone, seatWest, seatEast, -0.66, 1.35, 0.12, 0.44, palette.granite);
  box(stone, seatWest, seatEast, -0.66, 0.83, 0.4, 0.80, palette.darkStone);
  for (const u of [seatWest, seatEast - 0.38]) box(stone, u, u + 0.38, -0.68, 1.88, 0.06, 0.77, palette.granite);
  for (let i = 0; i < 4; ++i) {
    const u = seatWest + 0.4 + i * 2.29;
    box(stone, u, u + 2.22, 0.49, 1.34, 0.41, 0.54, palette.cap);
    box(stone, u, u + 2.22, 0.38, 0.63, 0.54, 0.79, palette.granite);
  }
  for (const u of [18.85, 26.48, 39.78, 47.45]) {
    const bottom = at(u, 2.0, 0.14), top = at(u, -0.63, entrance);
    const lowerTip = at(u, 1.99, 0.995), upperTip = at(u, -0.63, 1.47);
    beam(rails, bottom, lowerTip, 0.043, 0.043, palette.silver);
    beam(rails, top, upperTip, 0.043, 0.043, palette.silver);
    beam(rails, lowerTip, upperTip, 0.042, 0.04, palette.silver);
    world.addRail(bottom[0], bottom[2], top[0], top[2], 0.13, 1.47, 0.045);
  }
  for (const u of [seatWest + 0.18, seatEast - 0.18]) {
    const a = at(u, 1.85, 0.14), b = at(u, -0.66, entrance);
    world.addRail(a[0], a[2], b[0], b[2], 0.13, 0.78, 0.38);
  }
  (world.extraGround ??= []).push((x, z, y) => {
    const [u, v] = local(x, z);
    if (u < u0 - 0.001 || u > u1 + 0.001 || v < v0 || v > 2.29) return null;
    let ground = v <= v1 && u >= platform[0] && u <= platform[1] ? entrance : null;
    if (v > v1) for (const [a, b, inner, outer, rise] of entrySteps) {
      if (u >= a && u <= b && v >= inner && v <= outer) ground = rise;
    }
    for (const [low, high] of ramps) {
      if (u < Math.min(low, high) - 0.001 || u > Math.max(low, high) + 0.001 || v > 2.24) continue;
      if (v <= v1) {
        ground = rampRise(u, low, high);
      } else {
        const across = (u - low) / (high - low), out = (v - v1) / (2.24 - v1);
        const sloped = rampRise(u, low, high) - 0.003 * out - (entrance - 0.143) * Math.max(0, across + out - 1);
        ground = Math.max(ground || 0, sloped);
      }
    }
    if (u > seatWest && u < seatEast && v >= -0.64 && v < 1.33) ground = Math.max(ground || 0, 0.54);
    return ground !== null && ground <= y + STEP ? ground : null;
  });
  solidMesh(group, stone);
  solidMesh(group, joints);
  solidMesh(group, rails, { metalness: 0.5, roughness: 0.38 });
}

function supportsAndService({ structure, trim }, world) {
  const steel = c('#b7bec0');
  for (const u of supports) {
    box(structure, u - 1.37, u + 1.37, supportV - 0.58, supportV + 0.58, -0.08, 2.53, palette.concrete);
    box(structure, u - 0.22, u + 0.22, supportV - 0.21, supportV + 0.21, 2.53, upperBase, steel);
  }
  for (const u of [12.6, 53.65]) {
    const ramp = ramps[u < 30 ? 0 : 1];
    const base = rampRise(u, ...ramp);
    box(structure, u - 0.66, u + 0.66, -2.13, -0.97, base - 0.09, base + 0.10, palette.concrete);
    const a = at(u - 0.51, -1.55, base), b = at(u + 0.51, -1.55, base);
    world.addRail(a[0], a[2], b[0], b[2], base - 0.09, base + 2.12, 1.16);
    for (const side of [-1, 1]) {
      beam(trim, at(u, -1.55, base + 0.06), at(u + side * 4.85, -0.49, floors[1] + 0.36), 0.54, 0.50, steel);
    }
    beam(trim, at(u, -1.55, base + 0.06), at(u - 0.2, -2.09, floors[1] - 0.13), 0.23, 0.30, palette.ledge);
  }
  box(structure, 1.12, atriumWest + 0.34, -26.9, -13.35, -0.1, upperBase + 0.03, palette.silver);
  box(structure, atriumEast - 0.34, 65.36, -26.9, -13.35, -0.1, upperBase + 0.03, palette.silver);
  box(structure, atriumWest + 0.34, atriumEast - 0.34, -24.75, -19.44, -0.1, upperBase + 0.03, palette.silver);
  for (const [index, [a, b]] of [[0, [1.12, 38.2]], [1, [38.2, 47.8]], [2, [47.8, 65.36]]]) {
    const v = index === 1 ? -24.75 : -27.51;
    box(structure, a, b, v, -24.70, -0.1, upperBase, palette.silver);
    for (let u = a + 0.6; u < b - 1; u += 3.5) {
      box(trim, u, u + 0.026, v - 0.019, v, 0.25, floors[1] - 0.05, palette.ledge);
    }
    for (const y of [2.06, 3.76, floors[1]]) box(trim, a, b, v - 0.029, v, y, y + 0.029, palette.ledge);
  }
  // Below the pavilion, lightly articulated metal wraps the closed service walls.
  for (const u of [1.12, 65.24]) box(structure, u, u + 0.12, -13.35, glass, -0.08, upperBase, palette.silver);
  for (const [a, b] of [[1.13, atriumWest], [atriumEast, 65.37]]) {
    box(trim, a, b, glass - 0.07, glass + 0.09, floors[1] - 0.53, floors[1] + 0.20, palette.ledge);
  }
}

function facadeRibbons({ structure, trim, officeGlow }) {
  const yset = floors.slice(2, 8);
  const clads = [c('#bac3c9'), c('#b6c0c7'), c('#c5ccd0'), c('#bdc8d0')];
  const stripColors = [c('#859fab'), c('#7d99a9'), c('#a0bac8'), c('#93aebb')];
  // Side elevations have lower clear bands and higher pale spandrels on a continuous mullion grid.
  const elevations = [
    { length: width, pos: (t, y, d) => at(t, back - d, y), bays: 19, north: true },
    { length: -back - 0.42, pos: (t, y, d) => at(-d, -0.42 - t, y), bays: 12, north: false },
    { length: -back - 0.42, pos: (t, y, d) => at(width + d, back + t, y), bays: 12, north: false },
  ];
  for (const [wallIndex, elevation] of elevations.entries()) {
    const { length, pos, bays, north } = elevation;
    const quad = (acc, t0, t1, y0, y1, d, shade) => acc.quad(pos(t0, y0, d), pos(t0, y1, d), pos(t1, y1, d), pos(t1, y0, d), shade);
    // The first spandrel starts at Level 3 and meets the soffit fascia there.
    quad(structure, 0, length, upperBase, third, 0, palette.silver);
    for (let row = 0; row < yset.length - 1; ++row) {
      const lower = yset[row], higher = yset[row + 1];
      const windowBase = lower + 0.79, windowTop = lower + (north ? 2.63 : 2.86);
      const bw = length / bays;
      for (let bay = 0; bay < bays; ++bay) {
        const a = bay * bw, b = a + bw;
        const blind = north && (bay < 2 || bay >= bays - 2 || bay === 8 || bay === 11 || (row === 0 && bay >= 8 && bay <= 11));
        const shade = clads[Math.floor(hash1(row * 53 + bay * 11 + wallIndex * 31) * clads.length)];
        const blue = stripColors[Math.floor(hash1(row * 13 + bay + wallIndex * 11) * stripColors.length)];
        quad(structure, a, b, lower, windowBase, 0, shade);
        quad(structure, a, b, windowTop, higher, 0, shade);
        quad(structure, a, b, windowBase, windowTop, 0, blind ? shade : blue);
        quad(trim, Math.max(0, a - 0.014), a + 0.016, lower, higher, 0.022, palette.ledge);
        if (!blind && hash1(row * 38 + bay * 7 + wallIndex * 29) > 0.82) {
          quad(officeGlow, a + 0.11, b - 0.11, windowBase + 0.06, windowTop - 0.07, 0.025, palette.litOffice);
        }
      }
      quad(trim, 0, length, lower + 0.66, lower + 0.79, 0.057, palette.ledge);
    }
    quad(trim, 0, length, eighth - 0.13, eighth + 0.02, 0.029, palette.frame);
  }
}

// Each row slopes inwards and the next one starts at the projecting sill.
// A body crossing a sill touches its full depth. A point between sills can
// approach the inclined glass, including in flight above the terrace.
function screenSection(part, start, end) {
  const ring = Array.from(part.ring);
  return (feet, head) => {
    if (feet <= glassRows[0] || head >= screenTop - 0.082) return part.ring;
    for (let i = 1; i < glassRows.length; i++) {
      const low = glassRows[i - 1], high = glassRows[i];
      if (feet >= high) continue;
      const ledge = i === glassRows.length - 2 ? eighth : high - 0.035;
      if (head >= ledge || feet <= low + 0.038) return part.ring;
      const t = THREE.MathUtils.clamp((feet - low - 0.018) / (high - low - 0.043), 0, 1);
      const front = THREE.MathUtils.lerp(paneFoot, paneHead, t);
      ring[4] = origin[0] + ux * end - uz * front;
      ring[5] = origin[1] + uz * end + ux * front;
      ring[6] = origin[0] + ux * start - uz * front;
      ring[7] = origin[1] + uz * start + ux * front;
      return ring;
    }
    return part.ring;
  };
}

function southShingles({ structure, trim, wingGlass, officeGlow }, world) {
  const inner = -0.61, rows = glassRows;
  for (const b of world.byRef.get(ref).parts) {
    const span = world.data.B[b.i]?.screenSpan;
    if (span) b.contactRing = screenSection(b, ...span);
  }
  for (const [side, [start, end]] of screenSpans.entries()) {
    const u0 = start + 0.03, u1 = end - 0.03;
    // Continuous shoes on the first bay and the terrace bridge the gap
    // between the set-back slab and the outer face of the inclined glass.
    box(trim, start, end, screenBack, screenFront, screenBase, rows[0] + .02, palette.frame);
    box(trim, start, end, screenBack, screenFront, eighth, eighth + .12, palette.silver);
    box(trim, start, end, screenBack, screenFront, screenTop - .082, screenTop, palette.silver);
    for (const u of [u0, u1]) {
      box(trim, u - .03, u + .03, screenBack, -.87, screenBase, screenTop - .06, palette.frame);
    }
    const bays = 10, bw = (u1 - u0) / bays;
    for (let row = 0; row + 1 < rows.length; ++row) {
      const low = rows[row], high = rows[row + 1];
      const roofScreen = row === rows.length - 2;
      if (row && !roofScreen) box(trim, start, end, screenBack, screenFront, low - .035, low + .035, palette.ledge);
      for (const u of [u0, u1]) {
        wingGlass.quad(at(u, -.91, low), at(u, paneFoot, low),
          at(u, paneHead, high), at(u, -.91, high), palette.exteriorGlass);
      }
      for (let bay = 0; bay < bays; ++bay) {
        const a = u0 + bay * bw, b = a + bw;
        const seed = row * 20 + bay + side * 200;
        const shade = palette.exteriorGlass.clone().multiplyScalar(0.91 + hash1(seed + 5) * 0.17);
        const bottom = paneFoot, top = paneHead;
        const A = at(a + 0.018, bottom, low + 0.018), B = at(b - 0.02, bottom, low + 0.018);
        const C = at(b - 0.02, top, high - 0.025), D = at(a + 0.018, top, high - 0.025);
        wingGlass.quad(A, B, C, D, shade);
        beam(trim, A, B, 0.064, 0.077, palette.ledge);
        beam(trim, D, C, 0.052, 0.05, palette.silver);
        beam(trim, A, D, 0.056, 0.064, palette.silver);
        if (bay === bays - 1) beam(trim, B, C, 0.055, 0.061, palette.silver);
        const slabShade = palette.innerGlass.clone().multiplyScalar(0.89 + hash1(seed + 41) * 0.19);
        if (!roofScreen) {
          front(structure, a, b, inner, low + 0.035, low + 0.91, palette.white);
          front(structure, a, b, inner, low + 0.91, high, slabShade);
          if (hash1(seed + 83) > 0.86) front(officeGlow, a + 0.14, b - 0.12, inner + 0.024,
            low + 0.98, high - 0.19, palette.litOffice);
        }
        box(trim, a - 0.019, a + 0.019, inner - 0.08, inner + 0.04, low + 0.06, high - 0.07, palette.frame);
        if (roofScreen) {
          front(wingGlass, a, b, -.91, low, high - .07, shade);
          beam(trim, A, at(a + 0.018, -0.87, low + 0.018), 0.041, 0.05, palette.ledge);
          beam(trim, D, at(a + 0.018, -0.79, high - 0.025), 0.041, 0.05, palette.ledge);
        }
      }
    }
  }
}

function atrium({ structure, trim, lobbyGlass, interiorGlow, officeGlow }) {
  const upperStart = 9.36;
  const west = atriumWest + 0.34, east = atriumEast - 0.34;
  const yGround = entrance, yGallery = floors[1] - 0.06;
  const sill = c('#85837b'), glassEdge = c('#455b66'), led = c('#ffe0ac');
  const pane = (a, b, v, low, high, seed) => {
    const shade = palette.lobbyGlass.clone().multiplyScalar(0.92 + hash1(seed) * 0.19);
    front(lobbyGlass, a + 0.035, b - 0.035, v, low + 0.033, high - 0.033, shade);
    box(trim, a - 0.031, a + 0.031, v - 0.038, v + 0.036, low, high, glassEdge);
  };
  const horizontal = (a, b, v, y) => box(trim, a, b, v - 0.052, v + 0.052, y - 0.03, y + 0.035, glassEdge);

  box(structure, 1.11, 65.38, -15.5, glass + 0.10, -0.08, yGround, palette.greyFloor);
  box(structure, west, east, -19.45, glass, yGround - 0.11, yGround + 0.014, palette.oakPale);
  for (const [a, b] of [[1.16, west + 0.15], [east - 0.15, 65.28]]) {
    box(structure, a, b, -13.35, glass - 0.05, yGallery - 0.5, yGallery - 0.2, palette.oak);
    box(structure, a, b, -13.43, -13.32, yGround, yGallery - 0.5, palette.oakDark);
    for (let u = a + 1.7; u <= b - 3; u += 4.7) {
      box(structure, u, u + 1.55, -8.7, -8.0, yGround + 0.7, yGround + 0.79, palette.oakPale);
      box(structure, u + 0.68, u + 0.76, -8.45, -8.3, yGround, yGround + 0.72, palette.ledge);
      for (const direction of [-1, 1]) {
        const v = -8.35 + direction * 0.73;
        for (const uu of [u + 0.18, u + 1.03]) {
          box(structure, uu, uu + 0.36, v - 0.15, v + 0.15, yGround + 0.38, yGround + 0.45, palette.oak);
          box(structure, uu + 0.018, uu + 0.35, v + direction * 0.13 - 0.022, v + direction * 0.13 + 0.022,
            yGround + 0.43, yGround + 0.83, palette.leather);
        }
      }
    }
  }
  for (const [a, b] of [[west, west + 0.29], [east - 0.29, east]]) {
    box(structure, a, b, -19.25, -7.77, yGround, upperStart - 0.26, palette.oak);
    for (let v = -18.7; v < -7.85; v += 0.59) {
      box(trim, a - 0.014, b + 0.014, v, v + 0.018, yGround + 0.07, upperStart - 0.3, palette.oakDark);
    }
  }
  box(structure, east - 0.29, east + 1.75, -9.02, -7.75, yGround, upperStart - 0.26, palette.oak);
  box(structure, west, east, -19.3, glass - 0.09, upperStart - 0.38, upperStart - 0.18, palette.oak);
  for (let u = west + 0.66; u < east; u += 1.61) {
    box(trim, u, u + 0.014, -19.28, glass - 0.10, upperStart - 0.391, upperStart - 0.367, palette.oakDark);
  }
  for (const u of [west + 1.37, west + 5.18, east - 5.18, east - 1.37]) {
    box(interiorGlow, u - 0.029, u + 0.029, -19.24, glass - 0.2, upperStart - 0.407, upperStart - 0.382, led);
  }
  box(structure, west, east, -19.5, -19.24, yGround, upperStart - 0.38, palette.oakDark);
  box(structure, west, east, -19.45, -12.62, yGallery - 0.59, yGallery, palette.oakPale);
  box(structure, west + 3.2, east - 3.2, -15.72, -13.43, yGround, yGround + 1.92, palette.oakDark);
  box(structure, west + 3.19, east - 3.19, -14.72, -13.1, yGround + 0.1, yGround + 0.45, palette.leather);
  for (let u = west + 3.26; u < east - 3.22; u += 0.14) {
    box(trim, u, u + 0.043, -13.43, -13.39, yGround + 0.49, yGround + 1.84, palette.oak);
  }
  for (const [a, b] of [[west + 0.77, west + 3.17], [east - 3.17, east - 0.77]]) {
    const steps = 24, startV = -7.62, finishV = -15.2;
    for (let step = 0; step < steps; ++step) {
      const low = yGround + (yGallery - yGround) * step / steps;
      const high = yGround + (yGallery - yGround) * (step + 1) / steps;
      const near = THREE.MathUtils.lerp(startV, finishV, step / steps);
      box(structure, a, b, finishV, near, low, high, step % 5 === 0 ? palette.oakPale : palette.oak);
      box(trim, a + 0.025, b - 0.025, near - 0.029, near + 0.005, high - 0.029, high + 0.004, sill);
    }
    for (const u of [a + 0.07, b - 0.07]) {
      beam(trim, at(u, startV, yGround + 0.95), at(u, finishV, yGallery + 0.94), 0.037, 0.041, palette.silver);
      for (const t of [0, 0.24, 0.48, 0.72, 1]) {
        const v = THREE.MathUtils.lerp(startV, finishV, t), y = THREE.MathUtils.lerp(yGround, yGallery, t);
        beam(trim, at(u, v, y), at(u, v, y + 0.94), 0.036, 0.037, palette.silver);
      }
    }
  }
  for (let i = 0; i < 4; i++) {
    const a = west + 3.55, b = east - 3.55;
    const near = -13.03 - i * 1.22, y = yGallery + i * 0.54;
    box(structure, a, b, -19.26, near, y - 0.1, y + 0.14, palette.oakPale);
    box(structure, a + 0.24, b - 0.24, near - 0.62, near - 0.14, y + 0.11, y + 0.43, palette.oak);
    box(structure, a + 0.26, b - 0.26, near - 0.62, near - 0.20, y + 0.42, y + 0.53, palette.leather);
  }

  const grid = [1.12, 4.18, 7.25, 10.58, 13.92, 17.13, 20.51, 23.41, 24.76, 27.48, 28.62,
    31.67, 34.76, 37.8, 39.1, 41.67, 43.05, 46.1, 49.19, 52.41, 55.77, 58.94, 62.1, 65.36];
  const entries = new Set([8, 14]);
  for (let i = 0; i + 1 < grid.length; ++i) {
    const a = grid[i], b = grid[i + 1];
    pane(a, b, glass, yGround, yGround + 2.69, i + 8);
    pane(a, b, glass, yGround + 2.69, floors[1] + 0.09, i + 27);
    if (entries.has(i)) {
      box(trim, a, b, glass - 0.086, glass + 0.095, yGround + 2.56, yGround + 2.69, glassEdge);
      const u = (a + b) / 2;
      box(trim, u - 0.032, u + 0.032, glass - 0.039, glass + 0.064, yGround + 0.04, yGround + 2.56, glassEdge);
      for (const offset of [-0.16, 0.16]) {
        beam(trim, at(u + offset, glass + 0.086, yGround + 0.81), at(u + offset, glass + 0.086, yGround + 1.35), 0.033, 0.03, palette.silver);
      }
      horizontal(a, b, glass + 0.028, yGround + 0.09);
    }
  }
  horizontal(1.11, 65.36, glass, yGround + 2.69);
  horizontal(1.11, west + 0.35, glass, floors[1] - 0.06);
  horizontal(east - 0.35, 65.36, glass, floors[1] - 0.06);
  box(trim, 65.34, 65.39, glass - 0.031, glass + 0.036, yGround, floors[1], glassEdge);

  const atriumGrid = [atriumWest, 27.28, 30.27, 33.22, 36.16, 39.1, atriumEast];
  const marks = [floors[1] + 0.09, 7.79, third + 0.22, ...floors.slice(3, 8), roof - 0.73];
  for (let row = 0; row + 1 < marks.length; ++row) {
    const low = marks[row], high = marks[row + 1];
    horizontal(atriumWest, atriumEast, recess, low);
    for (let bay = 0; bay + 1 < atriumGrid.length; bay++) pane(atriumGrid[bay], atriumGrid[bay + 1], recess, low, high, row * 14 + bay);
  }
  for (const [i, y] of floors.slice(2, -1).entries()) {
    const nextY = floors[i + 3];
    box(structure, atriumWest - 0.09, atriumEast + 0.06, -11.9, recess - 0.14, y - 0.56, y + 0.06, palette.white);
    box(structure, atriumWest, atriumEast, -11.96, -11.79, y, nextY - 0.17, palette.oak);
    box(trim, atriumWest + 0.06, atriumEast - 0.06, recess - 0.71, recess - 0.64, y + 0.91, y + 0.966, palette.ledge);
    for (let u = atriumWest + 1.26; u < atriumEast - 0.4; u += 2.52) {
      box(trim, u, u + 0.037, recess - 0.694, recess - 0.653, y, y + 0.96, palette.ledge);
      box(officeGlow, u, u + 0.078, -9.19, recess - 0.26, nextY - 0.59, nextY - 0.57, palette.warm);
    }
  }
  for (const [a, b] of lowerWings) {
    box(structure, a, b, -6.0, -0.53, floors[1] + 0.08, upperBase, palette.silver);
    box(trim, a, b, -1.75, -0.33, floors[1] + 0.02, floors[1] + 0.32, palette.frame);
    addFlatPoly(structure, rect(a, b, -5.7, -0.48), null, floors[1] + 0.07, palette.frame, false);
    for (let u = a + 1.5; u <= b - 0.8; u += 3.26) {
      box(interiorGlow, u, u + 1.31, -2.72, -2.63, floors[1] - 0.13, floors[1] - 0.11, led);
    }
  }
  for (const u of [atriumWest, atriumEast]) {
    box(trim, u - 0.08, u + 0.08, recess, -0.39, upperBase, roof - 0.72, palette.frame);
  }

  for (const u of [2.57, 18.9, 46.28, 61.25]) {
    box(interiorGlow, u, u + 2.43, -8.33, -8.25, yGallery - 0.53, yGallery - 0.51, led);
  }
}

function upperDecks({ structure, trim, roofCover, roofTerrace, officeGlow }) {
  const slab = c('#a7a99e'), coping = c('#bdc1ba');
  const rooftop = rect(...roofMass);
  const topSkin = roof - 0.07;
  addFlatPoly(structure, rooftop, null, topSkin, palette.roof);
  const [u0, u1, v0, v1] = roofMass;

  box(structure, u0, u1, v0, v0 + 0.2, topSkin - 0.1, roof + 0.33, palette.screen);
  box(structure, u0, u1, v1 - 0.2, v1, topSkin - 0.1, roof + 0.33, palette.screen);
  box(structure, u0, u0 + 0.2, v0, v1, topSkin - 0.1, roof + 0.33, palette.screen);
  box(structure, u1 - 0.2, u1, v0, v1, topSkin - 0.1, roof + 0.33, palette.screen);
  for (const [a, b, d, e] of [[u0, u1, v0 - 0.03, v0 + 0.24], [u0, u1, v1 - 0.22, v1 + 0.03],
    [u0 - 0.03, u0 + 0.24, v0, v1], [u1 - 0.24, u1 + 0.03, v0, v1]]) {
    box(trim, a, b, d, e, roof + 0.327, roof + 0.38, coping);
  }

  const west = u0 + 1.45, east = u1 - 1.38, rear = v0 + 1.58, frontEdge = v1 - 1.24;
  for (let u = west; u < east; u += 5.3) {
    for (let v = rear; v < frontEdge; v += 4.75) {
      const color = palette.sedum.clone().multiplyScalar(0.92 + hash1(u * 1.31 + v * 0.41) * 0.14);
      addFlatPoly(roofCover, rect(u, Math.min(u + 5.3, east), v, Math.min(v + 4.75, frontEdge)), null, roof + 0.035, color);
    }
  }
  for (const [a, b, d, e, h] of roofEquipment) {
    box(structure, a, b, d, e, roof, roof + h, palette.silver);
    box(trim, a - 0.035, b + 0.035, d - 0.035, e + 0.035, roof + h - 0.085, roof + h + 0.027, coping);
    for (let u = a + 0.48; u < b - 0.38; u += 1.35) {
      box(trim, u, u + 0.76, d + 0.24, e - 0.24, roof + h + 0.012, roof + h + 0.051, slab);
    }
  }
  for (const [u, v] of [[9.5, -31.06], [12.8, -21.88], [21.92, -31.36], [34.48, -25.28], [35.5, -34.71],
    [50.17, -21.44], [46.06, -31.54], [50.82, -36.5], [64.1, -24.35], [61.4, -11.8]]) {
    box(structure, u - 0.28, u + 0.28, v - 0.36, v + 0.36, roof, roof + 0.36, palette.silver);
    box(trim, u - 0.31, u + 0.31, v - 0.39, v + 0.39, roof + 0.34, roof + 0.419, coping);
  }

  addFlatPoly(roofTerrace, polygon(upper), null, eighth + 0.015, slab);
  const yTop = roof - 0.72;
  box(structure, atriumWest, atriumEast, v1 - 0.04, recess - 0.058, yTop - 0.17, yTop, slab);
  box(trim, atriumWest, atriumEast, recess - 0.072, recess + 0.04, yTop - 0.05, yTop + 0.11, palette.silver);
  // Both sides of the Level 8 atrium look onto the setback terraces.
  for (const u of [atriumWest, atriumEast]) {
    box(structure, u - .035, u + .035, v1, recess, eighth, yTop - .16, palette.innerGlass);
    for (const v of [v1, (v1 + recess) / 2, recess]) {
      box(trim, u - .059, u + .059, v - .035, v + .035, eighth, yTop - .15, palette.frame);
    }
  }
  for (const [a, b] of [[0, atriumWest], [atriumEast, width]]) {
    for (let u = a + 0.42; u < b - 0.06; u += 0.86) {
      box(trim, u, u + 0.017, -6.36, -0.49, eighth + 0.012, eighth + 0.022, palette.ledge);
    }
    for (let v = -6.07; v <= -0.6; v += 0.82) {
      box(trim, a, b, v, v + 0.017, eighth + 0.013, eighth + 0.023, palette.ledge);
    }
  }

  // Windows onto the covered Level 8 event terrace sit behind the top row of the shingled screen.
  const topFace = (acc, a, b, low, high, d, shade) => front(acc, a, b, v1 + d, low, high, shade);
  addWalls(structure, polygon([[u0, v1], [u0, v0], [u1, v0], [u1, v1]]), eighth, topSkin, palette.white, 1);
  for (let u = u0 + 0.38; u < u1 - 0.7; u += 3.17) {
    const b = Math.min(u + 3.155, u1 - 0.11);
    const v = v1 + 0.02;
    topFace(structure, u, b, eighth + 0.22, roof - 0.4, 0.018, palette.innerGlass);
    box(trim, u, u + 0.033, v - 0.036, v + 0.025, eighth + 0.21, roof - 0.40, palette.frame);
    if (hash1(u + 9) > 0.57) topFace(officeGlow, u + 0.12, b - 0.1, eighth + 0.34, roof - 0.48, 0.025, palette.litOffice);
  }
  for (const [u, direction] of [[u0, -1], [u1, 1]]) {
    for (let v = v0 + 0.48; v < v1 - 1.05; v += 3.55) {
      box(trim, u + direction * 0.023 - 0.02, u + direction * 0.023 + 0.02, v, v + 3.45,
        eighth + 0.64, eighth + 2.63, palette.innerGlass);
    }
  }
}

function buildingSign(group) {
  const letters = [['Stephen A.', 1.25], ['Schwarzman', 1.56], ['College of', 1.2], ['Computing', 1.32]];
  for (const [index, [label, length]] of letters.entries()) {
    const material = new THREE.MeshStandardMaterial({ map: textTexture(label, {
      w: Math.round(length * 210), h: 64, font: '700 40px Arial, sans-serif', color: '#28241f',
    }), transparent: true, alphaTest: 0.45, roughness: 0.87 });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(length, 0.32), material);
    sign.position.set(...at(atriumEast - 0.50 + length / 2, -7.741, 4.26 - index * 0.265));
    sign.rotation.y = heading;
    group.add(sign);
  }
}

export function buildComputingBuilding(world) {
  if (!world.byRef.has(ref)) return null;
  const group = new THREE.Group();
  group.name = '45 Schwarzman College of Computing';
  world.group.add(group);
  const structure = new Acc(), trim = new Acc(), roofCover = new Acc(true, 6), roofTerrace = new Acc();
  const wingGlass = new Acc(), lobbyGlass = new Acc(), interiorGlow = new Acc(), officeGlow = new Acc();
  const surfaces = { structure, trim, roofCover, roofTerrace, wingGlass, lobbyGlass, interiorGlow, officeGlow };
  paving(group, world);
  supportsAndService(surfaces, world);
  facadeRibbons(surfaces);
  southShingles(surfaces, world);
  atrium(surfaces);
  upperDecks(surfaces);
  const soffit = new Acc();
  addFlatPoly(soffit, polygon(upper), null, upperBase + 0.006, palette.silver, false);
  solidMesh(group, structure, { roughness: 0.74 }, true);
  solidMesh(group, soffit);
  solidMesh(group, trim, { metalness: 0.24, roughness: 0.50 });
  const groundTexture = world.groundTex?.grass?.map;
  solidMesh(group, roofCover, { map: groundTexture || null, roughness: 0.93 });
  solidMesh(group, roofTerrace);
  glassMesh(group, lobbyGlass, 0.20, 1);
  glassMesh(group, wingGlass, 0.52, 2);
  buildingSign(group);

  const litLobby = solidMesh(group, interiorGlow, { emissive: c('#ffc478'), emissiveIntensity: 0.38 });
  const litOffices = new THREE.Mesh(officeGlow.geometry(), new THREE.MeshBasicMaterial({ vertexColors: true,
    transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  litOffices.renderOrder = 1;
  group.add(litOffices);
  for (const [u, v, y] of [[23.3, -8.6, 4.9], [43.1, -8.6, 4.9], [33.1, -11.8, 8.7]]) {
    const light = new THREE.PointLight('#ffcc89', 0, 17, 1.65);
    light.position.set(...at(u, v, y));
    group.add(light);
  }
  const lights = group.children.filter((object) => object.isPointLight);
  return {
    group,
    update(night) {
      const amount = THREE.MathUtils.clamp(night, 0, 1);
      litOffices.material.opacity = amount * 0.56;
      litOffices.visible = amount > 0.015;
      litLobby.material.emissiveIntensity = 0.38 + amount * 1.37;
      for (const light of lights) light.intensity = 8 + amount * 43;
    },
  };
}
