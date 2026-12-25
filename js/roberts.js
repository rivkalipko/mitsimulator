import * as THREE from 'three';
import { fieldPaint } from './field-paint.js';
import { Acc, STEP, addBox, addFlatPoly, addRibbon } from './world.js';

// MassGIS spring 2025 ortho, rectified to the field’s painted baselines.
const CENTER = [-459.6, 186.55];
const LONG = [0.9106, -0.4133];
const ACROSS = [0.4133, 0.9106];
const TRACK_HALF_STRAIGHT = 46.9;
const TRACK_CENTER = 0.28;
const INNER_RADIUS = 32.85;
const LANE_WIDTH = 1.22;
const TRACK_LEVEL = 0.071;
const TURF_LEVEL = 0.072;
const PAINT_LEVEL = 0.079;
const STAND_FRONT = -50.75;
const FIRST_ROW = -52.45;
const ROW_DEPTH = 0.68;
const ROW_RISE = 0.224;
const WALK_LEVEL = 0.4;
const STAND_SPANS = [[-23.1, -16.9, 9], [-16.9, -7.6, 11], [-7.6, 13.7, 12], [13.7, 23.3, 13]];
const SEATING = [[-22.75, -18.95], [-17.45, -10], [-8.4, -1.00], [0.8, 8.2], [9.9, 17.05], [18.8, 22.98]];
const BOX = [-5.9, 5.05, -62.7, -60.25];
const BOX_BASE = 3.08, BOX_TOP = 5.83;
const C = (value) => new THREE.Color(value);

function at(u, v) {
  return [
    CENTER[0] + LONG[0] * u + ACROSS[0] * v,
    CENTER[1] + LONG[1] * u + ACROSS[1] * v,
  ];
}

function project(points) {
  return points.flatMap(([u, v]) => at(u, v));
}

function arc(u, radius, from, to, steps) {
  const points = [];
  for (let i = 0; i <= steps; i++) {
    const theta = THREE.MathUtils.degToRad(from + (to - from) * i / steps);
    points.push([u + Math.cos(theta) * radius, TRACK_CENTER + Math.sin(theta) * radius]);
  }
  return points;
}

export const ROBERTS_SURFACE = project([
  [-83, -50.7], [-45, -50.7], [-45, -54.5], [-30.2, -54.5],
  [-30.2, -50.4], [30.5, -50.4], [30.5, -53.8], [54.9, -53.5],
  [55.4, -52.4], [66.3, -52.4], [66.3, -39.1],
  ...arc(TRACK_HALF_STRAIGHT, 43.25, -64, 64, 48),
  [65.8, 40.1], [65.8, 43.0], [46.9, 43.55], [-59.4, 44.6], [-59.4, 46.3], [-64.3, 46.3],
  ...arc(-TRACK_HALF_STRAIGHT, 43.35, 112, 243, 48),
  [-66.6, -39.4], [-66.6, -48.8], [-83, -48.8],
]);

const STAND_APRON = project([[-23.30, -50.95], [23.52, -50.95], [23.52, -50.20], [-23.30, -50.20]]);
const STAND_FOOTPRINT = project([
  [-23.1, -50.75], [23.3, -50.75], [23.3, -61.3], [13.7, -61.3], [13.7, -60.61],
  [5.05, -60.61], [5.05, -62.7], [-5.9, -62.7], [-5.9, -60.61], [-7.6, -60.61],
  [-7.6, -59.93], [-16.9, -59.93], [-16.9, -58.57], [-23.1, -58.57],
]);
export const ROBERTS_HARD_SURFACES = [ROBERTS_SURFACE, STAND_APRON, STAND_FOOTPRINT];

const TURF = project([
  [-56.9, -31.1], [-54.6, -32.1], [-47.8, -32.7],
  [47.8, -32.7], [55.2, -32], [56.5, -30.9], [56.5, 31.7],
  [54.8, 32.4], [48.2, 33], [-48.7, 33], [-55.5, 32.3], [-56.9, 31.1],
]);

function oval(radius) {
  const east = arc(TRACK_HALF_STRAIGHT, radius, -90, 90, 48);
  const west = arc(-TRACK_HALF_STRAIGHT, radius, 90, 270, 48);
  return project([...east, ...west, east[0]]);
}

function paint(acc, points, width, color) {
  addRibbon(acc, project(points), width, PAINT_LEVEL, color);
}

function paintRect(acc, x0, z0, x1, z1, width, color) {
  paint(acc, [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]], width, color);
}

function paintTrack(acc) {
  const line = C('#e2c6b7'), edge = C('#dcc3b3');
  for (let lane = 0; lane <= 8; lane++) {
    addRibbon(acc, oval(INNER_RADIUS + lane * LANE_WIDTH), lane === 0 ? 0.095 : 0.064, PAINT_LEVEL, lane === 0 ? edge : line);
  }
  const outer = INNER_RADIUS + LANE_WIDTH * 8;
  paint(acc, [[-45.5, TRACK_CENTER - outer], [-45.5, TRACK_CENTER - INNER_RADIUS]], 0.095, line);
  paint(acc, [[44.9, TRACK_CENTER - outer], [44.9, TRACK_CENTER - INNER_RADIUS]], 0.095, line);
  paint(acc, [[-46.6, TRACK_CENTER + INNER_RADIUS], [-46.6, TRACK_CENTER + outer]], 0.095, line);
  for (const [u, sign] of [[-52.2, -1], [-55.2, 1], [50, -1], [49.8, 1], [46.9, 1]]) {
    for (let lane = 0; lane < 8; lane++) {
      const from = TRACK_CENTER + sign * (INNER_RADIUS + lane * LANE_WIDTH + 0.13);
      const x = u - lane * 0.20;
      paint(acc, [[x, from], [x, from + sign * 0.52]], 0.074, line);
    }
  }
}

// Thin two-dimensional shop-stencil numerals keep the turf paint crisp up close.
const DIGITS = {
  0: [[0.22, 0], [0.78, 0], [1, 0.22], [1, 0.78], [0.78, 1], [0.22, 1], [0, 0.78], [0, 0.22], [0.22, 0]],
  1: [[0.12, 0.2], [0.54, 0], [0.54, 1]],
  2: [[0, 0.18], [0.19, 0], [0.8, 0], [1, 0.18], [1, 0.42], [0, 0.85], [0, 1], [1, 1]],
  3: [[0, 0], [0.83, 0], [1, 0.19], [1, 0.43], [0.44, 0.5], [1, 0.57], [1, 0.82], [0.81, 1], [0, 1]],
  4: [[0.12, 0], [0, 0.6], [1, 0.6], [0.82, 0.6], [0.82, 1], [0.82, 0]],
  5: [[1, 0], [0.08, 0], [0.08, 0.46], [0.82, 0.46], [1, 0.62], [1, 0.82], [0.82, 1], [0, 1]],
};

function paintNumber(acc, number, x, z, direction, color) {
  for (const [index, digit] of [...String(number)].entries()) {
    paint(acc, DIGITS[digit].map(([u, v]) => [
      x + direction * (u * 0.69 + index * 0.86 - 0.775),
      z + direction * ((v - 0.50) * 1.23),
    ]), 0.104, color);
  }
  if (number !== 50) {
    const x0 = x + Math.sign(x) * 1.09;
    paint(acc, [[x0, z - 0.15], [x0 + Math.sign(x) * 0.19, z], [x0, z + 0.15]], 0.076, color);
  }
}

function paintSidelineWord(acc, x, z, sign, red, border) {
  for (const letters of [
    [[-5.5, 1], [-5.5, -1], [-3.55, 0.18], [-1.60, -1], [-1.60, 1]],
    [[-0.35, -1], [-0.35, 1]],
    [[0.9, -1], [5.5, -1]],
    [[3.2, -1], [3.2, 1]],
  ]) {
    const points = letters.map(([u, v]) => [x + sign * u, z + sign * v]);
    addRibbon(acc, project(points), 0.58, PAINT_LEVEL, border);
    addRibbon(acc, project(points), 0.38, PAINT_LEVEL + 0.001, red);
  }
}

function paintFootball(acc) {
  const chalk = C('#e0ded0'), faint = C('#91a88e');
  const y = 0.9144, xHalf = 60 * y, zHalf = 24.384;
  paintRect(acc, -xHalf, -zHalf, xHalf, zHalf, 0.105, chalk);
  for (let yard = -50; yard <= 50; yard++) {
    const x = yard * y;
    if (yard % 5 === 0) {
      paint(acc, [[x, -zHalf], [x, zHalf]], yard % 10 === 0 ? 0.099 : 0.071, chalk);
      if (yard % 10 === 0 && Math.abs(yard) < 50) {
        for (const side of [-1, 1]) paintNumber(acc, 50 - Math.abs(yard), x, side * 17.52, -side, chalk);
      }
    } else {
      for (const side of [-1, 1]) {
        paint(acc, [[x, side * zHalf], [x, side * (zHalf - 0.55)]], 0.073, chalk);
        paint(acc, [[x, side * 6.10], [x, side * 6.62]], 0.071, chalk);
      }
    }
  }
  for (const side of [-1, 1]) {
    for (const d of [2, 4, 6]) paint(acc, [[-22.9, side * (zHalf + d)], [22.9, side * (zHalf + d)]], 0.081, chalk);
    for (const x of [-22.9, 22.9]) paint(acc, [[x, side * zHalf], [x, side * (zHalf + 6)]], 0.083, chalk);
    paintRect(acc, side * 46, -3.6, side * 54.5, 3.6, 0.070, faint);
  }
  const red = C('#9d4b46'), border = C('#d9cbac');
  paintSidelineWord(acc, 38, -29.3, -1, red, border);
  paintSidelineWord(acc, -38, 29.3, 1, red, border);
}

function addSurface(group, acc, name, options) {
  const mesh = new THREE.Mesh(acc.geometry(), new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.97, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -7, ...options,
  }));
  mesh.name = name;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh.geometry;
}

function buildGrandstand(group, world) {
  const acc = new Acc(), yaw = Math.atan2(-LONG[1], LONG[0]);
  const dark = C('#383b3b'), silver = C('#b1b5b4'), rise = C('#7b7f80');
  const concrete = C('#a5a69c'), paintRed = C('#8f383a'), redSeat = C('#a94042');
  const box = (u, y, v, width, height, depth, col) => {
    const [x, z] = at(u, v);
    addBox(acc, x, y, z, width, height, depth, yaw, col);
  };
  const rail = (u0, v0, u1, v1, base, top, barrierBase = base) => {
    const [ax, az, bx, bz] = project([[u0, v0], [u1, v1]]);
    const length = Math.hypot(bx - ax, bz - az), angle = Math.atan2(az - bz, bx - ax);
    const x = (ax + bx) / 2, z = (az + bz) / 2;
    for (const height of [top - 0.07, top - 0.56]) addBox(acc, x, height, z, length, 0.035, 0.043, angle, silver);
    const n = Math.ceil(length / 1.78);
    for (let i = 0; i <= n; i++) {
      const fraction = i / n;
      addBox(acc, ax + (bx - ax) * fraction, (base + top) / 2, az + (bz - az) * fraction, 0.042, top - base, 0.042, angle, silver);
    }
    world.addRail(ax, az, bx, bz, barrierBase, top, 0.058);
  };
  const deck = (row) => WALK_LEVEL + ROW_RISE * (row + 1);
  const back = (rows) => FIRST_ROW - rows * ROW_DEPTH;
  const width = STAND_SPANS.at(-1)[1] - STAND_SPANS[0][0];
  const middle = (STAND_SPANS[0][0] + STAND_SPANS.at(-1)[1]) / 2;
  addFlatPoly(acc, STAND_APRON, null, TRACK_LEVEL + 0.007, concrete);
  box(middle, WALK_LEVEL / 2, (STAND_FRONT + FIRST_ROW) / 2, width, WALK_LEVEL, STAND_FRONT - FIRST_ROW, concrete);
  box(middle, 0.19, STAND_FRONT + 0.015, width, 0.37, 0.058, dark);
  for (const [lo, hi] of SEATING) {
    rail(lo, STAND_FRONT + 0.02, hi, STAND_FRONT + 0.02, WALK_LEVEL, 1.38);
  }
  for (const [lo, hi, rows] of STAND_SPANS) {
    for (let row = 0; row < rows; row++) {
      const near = FIRST_ROW - row * ROW_DEPTH, y = deck(row);
      box((lo + hi) / 2, (y - 0.044) / 2, near - ROW_DEPTH / 2, hi - lo, y - 0.044, ROW_DEPTH, rise);
      box((lo + hi) / 2, y - 0.022, near - ROW_DEPTH / 2, hi - lo - 0.008, 0.044, ROW_DEPTH - 0.008, silver);
      for (const [left, right] of SEATING) {
        const start = Math.max(left, lo), end = Math.min(right, hi);
        if (end - start < 0.05) continue;
        const center = (start + end) / 2;
        box(center, y + 0.121, near - 0.47, end - start, 0.057, 0.25, redSeat);
        box(center, y + 0.056, near - 0.47, end - start - 0.013, 0.087, 0.065, paintRed);
      }
    }
    rail(lo, back(rows), hi, back(rows), deck(rows - 1), deck(rows - 1) + 1.06, 0);
  }
  // Side rails follow the seating steps so normal entry is through the field-side aisles.
  for (const [u, rows] of [[STAND_SPANS[0][0], 9], [STAND_SPANS.at(-1)[1], 13]]) {
    for (let row = 0; row < rows; row++) {
      const near = FIRST_ROW - ROW_DEPTH * row, h = deck(row);
      rail(u, near, u, near - ROW_DEPTH, h, h + 0.98, 0);
    }
  }
  for (let i = 1; i < STAND_SPANS.length; i++) {
    const [u, , rows] = STAND_SPANS[i], previous = STAND_SPANS[i - 1][2];
    rail(u, back(previous), u, back(rows), deck(previous - 1), deck(rows - 1) + 0.98, 0);
  }
  const [lo, hi, rear, front] = BOX, pressWidth = hi - lo, pressMid = (lo + hi) / 2;
  const stone = C('#9f9f98'), glass = C('#384d60'), frame = C('#cad0cd');
  box(pressMid, BOX_BASE / 2, (rear + front) / 2, pressWidth - 0.22, BOX_BASE, front - rear - 0.16, dark);
  box(pressMid, (BOX_BASE + BOX_TOP) / 2, (rear + front) / 2, pressWidth, BOX_TOP - BOX_BASE, front - rear, stone);
  box(pressMid, BOX_BASE + 1.65, front + 0.02, pressWidth - 0.43, 1.26, 0.065, glass);
  for (let i = 0; i <= 7; i++) box(lo + 0.25 + (pressWidth - 0.50) * i / 7, BOX_BASE + 1.65, front + 0.066, 0.059, 1.34, 0.063, frame);
  box(pressMid, BOX_BASE + 1.05, front + 0.064, pressWidth - 0.40, 0.057, 0.062, frame);
  box(pressMid, BOX_TOP - 0.10, (rear + front) / 2, pressWidth + 0.38, 0.20, front - rear + 0.38, frame);
  const enclosure = [[lo, rear], [hi, rear], [hi, front], [lo, front], [lo, rear]];
  for (let i = 1; i < enclosure.length; i++) {
    const [ax, az, bx, bz] = project([enclosure[i - 1], enclosure[i]]);
    world.addRail(ax, az, bx, bz, 0, BOX_TOP, 0.14);
  }

  (world.extraGround ??= []).push((x, z, y) => {
    const dx = x - CENTER[0], dz = z - CENTER[1];
    const u = dx * LONG[0] + dz * LONG[1], v = dx * ACROSS[0] + dz * ACROSS[1];
    if (u < -23.1 || u > 23.3 || v > STAND_FRONT || v < -62.9) return null;
    if (u >= lo && u <= hi && v >= rear && v <= front && y >= BOX_TOP - STEP) return BOX_TOP;
    if (v >= FIRST_ROW) return WALK_LEVEL;
    const span = STAND_SPANS.find(([min, max]) => u >= min && u <= max);
    const row = Math.floor((FIRST_ROW - v) / ROW_DEPTH);
    if (!span || row >= span[2]) return null;
    const seat = Math.abs(FIRST_ROW - v - row * ROW_DEPTH - .47) <= .125 &&
      SEATING.some(([left,right]) => u >= left && u <= right);
    return deck(row) + (seat ? .1495 : 0);
  });
  const mesh = new THREE.Mesh(acc.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.83, metalness: 0.15 }));
  mesh.name = 'North grandstand, stepped seating and press box';
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
}

export function buildRobertsStadium(world) {
  const group = new THREE.Group();
  group.name = 'Steinbrenner Stadium and Roberts Field';
  const track = new Acc(true, 2.5), turf = new Acc(true, world.groundTex.turf.size), paintwork = new Acc();
  addFlatPoly(track, ROBERTS_SURFACE, [TURF], TRACK_LEVEL, C('#a75647'));
  addFlatPoly(turf, TURF, null, TURF_LEVEL, C('#d0deca'));
  const gt = world.groundTex;
  const trackGeometry = addSurface(group, track, 'Morrison Track synthetic surface', {
    normalMap: gt.asphalt.normalMap, normalScale: new THREE.Vector2(0.18, 0.18),
  });
  const fieldGeometry = addSurface(group, turf, 'Roberts Field artificial turf', { map: gt.turf.map });
  world.lawnPlacement?.addGround(trackGeometry, true);
  world.lawnPlacement?.addGround(fieldGeometry, true);
  paintTrack(paintwork);
  paintFootball(paintwork);
  fieldPaint(group, paintwork, 'Running lanes and field paint', world.quality);
  buildGrandstand(group, world);
  world.group.add(group);
}
