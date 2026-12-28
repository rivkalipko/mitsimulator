import * as THREE from 'three';
import { ashdownAuditPlan } from './ashdown-facade.mjs';
import { Acc, addBox, addFlatPoly, addWalls, clipHalf, gableFor, hash1, offsetRing, ringArea } from './world.js';
import { campusBrickMaterial, exposedFaces } from './west-campus-buildings.js';
import { BROWN_BUILDING, buildBrownBuilding, prepareBrownBuilding } from './north-vassar-brown.js';
import { textTexture } from './textures.js';

export const NORTH_BUILDING_AUDIT_REFS = [
  'N9', 'N10', 'N16', 'N16A', 'N42', 'N47', 'N51', 'N52', 'N57', 'NW10', 'NW12', 'NW13', 'NW14', 'NW15',
  'NW16', 'NW17', 'NW20', 'NW21', 'NW22', 'NW23', 'NW30', 'NW35', 'NW61', 'NW98', BROWN_BUILDING,
];

const C = (hex) => new THREE.Color(hex);
const palette = {
  bottom: C('#aaa69d'), dark: C('#393d3b'), glass: C('#456067'), bronze: C('#5c5041'),
  limestone: C('#c9bfa8'), steel: C('#929d9c'), silver: C('#b3b9b8'), pale: C('#c8cdca'),
  roof: C('#b0afaa'), asphalt: C('#575a57'), screen: C('#aeb4b3'), black: C('#4a4642'),
};
const mainStreet = [-292.28,-378.48, -295.62,-346.45, -265.36,-342.99, -264.12,-356.19, -263.66,-356.15, -261.66,-375.31];
const randomHall = [
  -503.46,-265.69, -504.27,-266.01, -505.14,-265.96, -505.97,-265.87, -522.12,-245.73, -498.80,-227.43, -482.80,-247.69,
  -482.96,-247.82, -483.12,-249.09, -483.64,-249.80, -484.84,-250.31, -485.91,-250.11, -491.28,-254.35, -491.32,-255.53,
  -491.77,-256.27, -492.92,-256.88, -494.20,-256.65, -494.50,-256.89, -494.53,-258.04, -494.98,-258.79, -496.56,-259.43,
  -497.40,-259.17, -502.73,-263.33, -502.69,-264.66, -502.87,-265.05,
];
const emilyWarehouse = [
  -1047.82,-9.31, -1052.81,-13.33, -1067.08,4.26, -1062.04,8.58, -1067.78,15.27,
  -1034.22,42.51, -1029.22,36.50, -1034.38,32.03, -998.31,-12.44, -1026.71,-35.32,
];

// Facility polygons are from the MIT Facilities map. The N47 roof enclosures
// and raised connection follow the built 2025 MassGIS orthophoto and MIT photos.
export function prepareNorthBuildingAudit(data) {
  prepareBrownBuilding(data);
  const nw22Shell = data.B.find((record) => record.ref === 'NW22' && record.mat === 'brick');
  const nw22Penthouse = data.B.find((record) => record.ref === 'NW22' && record.mat === 'metal');
  // The mechanical penthouse starts at the factory roof. Its footprint has
  // one edge on the façade below, where the full-height export doubled the glazing.
  if (nw22Shell && nw22Penthouse && nw22Penthouse.h > nw22Shell.h) nw22Penthouse.m = nw22Shell.h;

  const warehouseRoof = data.B.find(({ ref, p, m }) => ref === 'NW30' && !m && p[0] === -640 && p[1] === 126);
  const warehousePenthouse = data.B.find(({ ref, p, m }) => ref === 'NW30' && m === 21.5 && p[0] === -632.4 && p[1] === 126.6);
  if (warehouseRoof && warehousePenthouse) warehousePenthouse.m = warehouseRoof.h;

  const random = data.B.find((record) => record.ref === 'NW61' && record.p[0] === -521.3 && record.p[1] === -246.4);
  if (random) random.p = randomHall;

  const emily = data.B.find((record) => record.ref === 'NW98' && record.p[0] === -1022.4 && record.p[1] === 41);
  if (emily) {
    emily.p = emilyWarehouse;
    emily.h = 5.38;
    // Cambridge's surveyed 2018 roofs distinguish the low brick shell and the
    // three raised volumes documented in the renovation.
    const roofPart = (p,h) => ({ p,h,m:5.38,ref:'NW98',n:'NW98 12 Emily Street',northStyle:'emilyRoof',part:1 });
    data.B.push(
      roofPart([-1031.34,-25.51,-1005.31,-4.57,-1004.43,-5.66,-1004.76,-6.84,-1001.48,-10.86,-1026.13,-30.41,
        -1029.13,-26.78,-1030.38,-26.67],8.75),
      roofPart([-1034.40,24.16,-1027.80,16.02,-1031.35,13.16,-1037.95,21.29],9.25),
      roofPart([-1042.03,7.79,-1036.15,12.53,-1032.47,8.00,-1035.39,5.65,-1033.83,3.73,-1036.80,1.34],9.75),
    );
  }

  const legacy = data.B.findIndex((record) => !record.ref && record.p[0] === -261.4 && record.p[1] === -374.5);
  if (legacy < 0) return;
  const part = (p, h, m, northStyle) => ({ p, h, m, northStyle, ref: 'N47', n: 'N47 730 Main Street', part: 1 });
  data.B[legacy] = part(mainStreet, 22.1, 0, 'engine');
  data.B.push(
    part([-290.62,-365.22, -266.35,-362.48, -267.79,-345.51, -292.17,-348.02], 26.3, 22.1, 'screen'),
    part([-289.30,-356.68, -278.83,-355.44, -279.50,-348.20, -290.05,-349.65], 27.55, 26.3, 'cap'),
    part([-300.33,-365.77, -293.90,-365.44, -294.22,-359.31, -300.11,-359.53], 15.9, 11.75, 'link'),
  );
}

const P = (f, u, y, d = 0) => [f.x + f.tx * u + f.nx * d, y, f.z + f.tz * u + f.nz * d];
const mid = (f) => P(f, (f.lo + f.hi) / 2, 0);
const between = (lo, hi, value, pad = 0.02) => value >= lo - pad && value <= hi + pad;

function frame(ax, az, bx, bz, lo, hi, part) {
  const L = Math.hypot(bx - ax, bz - az);
  const tx = (bx - ax) / L, tz = (bz - az) / L;
  return { x: ax, z: az, tx, tz, nx: -tz, nz: tx, L, lo: 0, hi: L, low: lo, high: hi, offset: ax * tx + az * tz, part };
}

function panel(acc, f, a, b, y0, y1, d, c) {
  a = Math.max(a, f.lo);
  b = Math.min(b, f.hi);
  y0 = Math.max(y0, f.low);
  y1 = Math.min(y1, f.high);
  if (b - a < 0.008 || y1 - y0 < 0.008) return;
  for (const [u, y] of [[a,y0],[b,y0],[b,y1],[a,y0],[b,y1],[a,y1]]) {
    acc.v(...P(f, u, y, d), f.nx, 0, f.nz, c, u + f.offset, y);
  }
}

function box(acc, f, u, y, d, width, height, depth, color) {
  if (u - width / 2 >= f.hi || u + width / 2 <= f.lo || y - height / 2 >= f.high || y + height / 2 <= f.low) return;
  const a = Math.max(f.lo, u - width / 2), b = Math.min(f.hi, u + width / 2);
  const low = Math.max(f.low, y - height / 2), high = Math.min(f.high, y + height / 2);
  if (b - a < 0.008 || high - low < 0.008) return;
  addBox(acc, ...P(f, (a + b) / 2, (low + high) / 2, d), b - a, high - low, depth, Math.atan2(-f.tz, f.tx), color);
}

function brick(s, f, base = '#875547') {
  const tint = C(base).multiplyScalar(0.94 + hash1(f.offset + f.low * 7.21) * 0.10);
  panel(s.brick, f, f.lo, f.hi, f.low, f.high, 0.001, tint);
  return tint;
}

function stripe(s, f, y0, y1, color, setback = 0.025) {
  panel(s.trim, f, f.lo, f.hi, y0, y1, setback, color);
}

function cap(s, f, y, color = palette.bottom, d = 0.065) {
  box(s.trim, f, f.L / 2, y, d * 0.45, f.L, 0.15, d, color);
}

function metal(s, f, base, spacing = 0.33, ribs = true, y0 = f.low, y1 = f.high) {
  panel(s.skin, f, f.lo, f.hi, y0, y1, 0.003, base);
  if (ribs) {
    const darker = base.clone().multiplyScalar(0.95);
    const lighter = base.clone().multiplyScalar(1.038);
    for (let u = Math.floor(f.lo / spacing) * spacing; u < f.hi; u += spacing) {
      panel(s.trim, f, u, u + 0.034, y0, y1, 0.017, darker);
      panel(s.trim, f, u + 0.038, u + 0.058, y0, y1, 0.019, lighter);
    }
  }
}

function glass(s, f, a, b, y0, y1, cols = 2, rows = 2, tint = palette.glass, surround = palette.steel, ribbon = false) {
  const side = .105, height = .098;
  if (ribbon) {
    const nominalWidth = (b - a) / cols, nominalHeight = (y1 - y0) / rows;
    a = Math.max(a, f.lo + side); b = Math.min(b, f.hi - side);
    y0 = Math.max(y0, f.low + height); y1 = Math.min(y1, f.high - height);
    if (b - a < .65 || y1 - y0 < .52) return;
    cols = Math.max(1, Math.round((b - a) / nominalWidth));
    rows = Math.max(1, Math.round((y1 - y0) / nominalHeight));
  } else if (a < f.lo + side || b > f.hi - side || y0 < f.low + height || y1 > f.high - height) return;
  const d = .037, frame = .047, gasket = .026;
  const w = (b - a) / cols, h = (y1 - y0) / rows;
  if (w < .075 || h < .075) return;
  // Border, mullions and glass tile a single plane so adjoining surfaces do
  // not overlap at shallow viewing angles.
  panel(s.trim, f, a-frame, b+frame, y0-frame, y0, d, surround);
  panel(s.trim, f, a-frame, b+frame, y1, y1+frame, d, surround);
  panel(s.trim, f, a-frame, a, y0, y1, d, surround);
  panel(s.trim, f, b, b+frame, y0, y1, d, surround);
  const outline = [[a-frame,y0-frame],[b+frame,y0-frame],[b+frame,y1+frame],[a-frame,y1+frame]];
  // Return the exposed frame edges into the wall, including the inset
  // closure behind the raised connection.
  for (let i = 0; i < outline.length; i++) {
    const first = outline[i], next = outline[(i+1) % outline.length];
    s.trim.quad(P(f,...first,d),P(f,...first,-.050),P(f,...next,-.050),P(f,...next,d),surround);
  }
  for (let i = 0; i <= cols; i++) {
    const u = a + i * w;
    panel(s.trim, f, Math.max(a,u-gasket), Math.min(b,u+gasket), y0, y1, d, palette.dark);
  }
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const lo = a + i*w + gasket, hi = a + (i+1)*w - gasket, floor = y0 + j*h;
    panel(s.trim, f, lo, hi, floor, floor+gasket, d, palette.dark);
    panel(s.trim, f, lo, hi, floor+h-gasket, floor+h, d, palette.dark);
    const k = hash1(f.offset * 2.97 + a * 3.18 + i * 43.7 + j * 19.4 + y0 * 7.09);
    const tone = tint.clone().multiplyScalar(0.82 + k * 0.37);
    if (j === rows - 1) tone.lerp(C('#7b9496'), 0.24 + 0.16 * k);
    panel(s.glass, f, lo, hi, floor+gasket, floor+h-gasket, d, tone);
  }
}

function bays(f, spacing, fn, margin = 0) {
  const count = Math.max(1, Math.round((f.L - margin * 2) / spacing));
  const actual = (f.L - margin * 2) / count;
  if (actual < 0.42) return;
  for (let i = 0; i < count; i++) {
    const u = margin + (i + 0.5) * actual;
    if (u + actual / 2 > f.lo && u - actual / 2 < f.hi) fn(u, actual, i, count);
  }
}

function punches(s, f, floors, options = {}) {
  const { spacing = 3.3, width = 1.58, height = 1.6, cols = 2, rows = 2, tint, surround, entry = null } = options;
  if (f.L < 1.13) return;
  bays(f, spacing, (u, w) => {
    const half = Math.min(width, w - 0.34) / 2;
    for (const y of floors) {
      if (!between(f.low, f.high, y)) continue;
      if (entry && y-height/2 < entry.top && Math.abs(u-entry.center) < half+entry.halfWidth) continue;
      glass(s, f, u - half, u + half, y - height / 2, y + height / 2, cols, rows, tint, surround);
    }
  });
}

function arch(s, f, u, radius, spring, bottom, color, reveal) {
  const outsideR = radius + .17;
  if (u-outsideR < f.lo+.06 || u+outsideR > f.hi-.06 ||
      bottom < f.low+.06 || spring+outsideR > f.high-.06) return;
  const inside = [];
  const outside = [];
  const n = 16;
  for (let i = 0; i <= n; i++) {
    const a = i * Math.PI / n;
    inside.push(P(f, u + Math.cos(a) * radius, spring + Math.sin(a) * radius, 0.024));
    outside.push(P(f, u + Math.cos(a) * outsideR, spring + Math.sin(a) * outsideR, 0.031));
  }
  panel(s.brick, f, u - radius, u + radius, bottom, spring, 0.024, reveal);
  const center = P(f, u, spring, 0.024);
  for (let j = 0; j < n; j++) {
    s.trim.tri(...center, ...inside[j], ...inside[j + 1], reveal);
    s.trim.tri(...inside[j], ...outside[j], ...outside[j + 1], color);
    s.trim.tri(...inside[j], ...outside[j + 1], ...inside[j + 1], color);
  }
  for (const x of [u - radius - 0.09, u + radius + 0.09]) {
    panel(s.trim, f, x-0.085, x+0.085, bottom, spring, 0.031, color);
  }
}

function highVoltageLab(s, f) {
  const tone = C('#c3bca9'), sash = C('#4c4b44'), red = C('#9a342b');
  const main = f.part.top < 9;
  const avenue = main && f.L > 13 && f.nx < -0.76 && f.nz > 0.37;
  const service = main && f.L > 18 && f.nx > 0.42 && f.nz > 0.72;
  if (avenue) {
    const lower = 0.34, upper = f.part.top - 0.32;
    const slots = [0.11, 0.52, 0.80].map((at, i) => {
      const half = i === 1 ? 0.40 : 0.53;
      return [f.L * at - half, f.L * at + half];
    });
    panel(s.skin, f, 0, f.L, 0, lower, 0.001, tone);
    panel(s.skin, f, 0, f.L, upper, f.part.top, 0.001, tone);
    let start = 0;
    for (const [i, [a,b]] of slots.entries()) {
      panel(s.skin, f, start, a, lower, upper, 0.001, tone);
      const recess = -0.13, top = i === 2 ? 7.28 : 7.17;
      panel(s.trim, f, a, b, lower, upper, recess, sash);
      panel(s.glass, f, a + 0.10, b - 0.10, i === 2 ? 2.83 : 1.36, Math.min(top,upper - 0.07), recess + 0.017, C('#455052'));
      for (const u of [a,b]) s.trim.quad(P(f,u,lower), P(f,u,upper), P(f,u,upper,recess), P(f,u,lower,recess), tone.clone().multiplyScalar(0.77));
      if (i === 2) panel(s.trim, f, a + 0.09, b - 0.09, lower + 0.01, 2.26, recess + 0.028, red);
      for (const y of [2.53,4.58,6.24]) panel(s.trim, f, a + 0.05, b - 0.05, y, y + 0.065, recess + 0.031, sash);
      start = b;
    }
    panel(s.skin, f, start, f.L, lower, upper, 0.001, tone);
    return;
  }
  panel(s.skin, f, f.lo, f.hi, f.low, f.high, 0.001, tone);
  stripe(s, f, 0, 0.25, palette.bottom);
  if (!service) return;

  // South service court details shown in the MIT Campus Map photograph.
  const scaled = (t) => f.L * t;
  const door = scaled(0.205);
  panel(s.trim,f,door-1.84,door+1.84,0.09,3.57,0.035,C('#717571'));
  panel(s.trim,f,door-1.74,door+1.74,0.15,3.49,0.049,C('#adb3b0'));
  for (let y = 0.26; y < 3.48; y += 0.19) panel(s.trim,f,door-1.74,door+1.74,y,y+0.025,0.062,C('#818a87'));
  const a = door - 1.93, b = door + 1.85;
  panel(s.trim, f, a - 0.10, b + 0.10, 3.58, 7.30, 0.027, C('#aba694'));
  for (const u of [a, a + 1.93]) panel(s.trim, f, u, Math.min(u + 1.80,b), 3.73, 7.06, 0.039, red);
  panel(s.trim, f, a, b, 7.12, 7.33, 0.050, red);
  const personDoor = b + 0.66;
  panel(s.trim, f, personDoor - 0.51, personDoor + 0.51, 0.15, 2.40, 0.045, red);
  panel(s.glass, f, personDoor - 0.45, personDoor + 0.44, 2.46, 3.47, 0.037, C('#556063'));
  panel(s.glass, f, personDoor - 0.45, personDoor + 0.44, 4.02, 7.01, 0.037, C('#425053'));

  const left = scaled(0.43), right = scaled(0.73);
  const mutedRed = C('#b56c53'), white = C('#e3dfce');
  for (const [lo,hi,shade] of [[4.80,5.12,red],[5.12,5.39,white],[5.39,5.70,mutedRed]]) {
    panel(s.trim, f, scaled(0.341), left, lo, hi, 0.035, shade);
  }
  for (const [lo,hi,shade] of [[4.03,4.38,mutedRed],[4.38,4.69,white],[4.69,5.08,red]]) {
    panel(s.trim, f, right, f.L, lo, hi, 0.035, shade);
  }
  // The period-painted lowercase initials are narrow outlined strokes in the plaster color.
  const outlines = [
    [[0.002,0.88],[0.113,0.88],[0.113,0.64],[0.177,0.66],[0.245,0.64],[0.286,0.59],[0.314,0.47],[0.314,0.21],[0.204,0.21],[0.204,0.39],[0.184,0.46],[0.137,0.47],[0.113,0.43],[0.113,0.19],[0.002,0.19]],
    [[0.318,0.66],[0.420,0.66],[0.464,0.38],[0.511,0.66],[0.636,0.66],[0.520,0.18],[0.422,0.18]],
    [[0.627,0.006],[0.627,0.57],[0.747,0.57],[0.747,0.51],[0.787,0.55],[0.859,0.59],[0.859,0.91],[0.998,0.91],[0.998,0.18],[0.859,0.18],[0.859,0.44],[0.806,0.40],[0.776,0.34],[0.763,0.24],[0.763,0.006]],
  ];
  for (const outline of outlines) {
    for (let i = 0; i < outline.length; i++) {
      const [x,y] = outline[i], [u,v] = outline[(i + 1) % outline.length];
      const a = left + x * (right - left), b = 3.23 + y * 2.95;
      const c = left + u * (right - left), d = 3.23 + v * 2.95;
      const length = Math.hypot(c - a, d - b), dx = (d - b) / length * 0.032, dy = (a - c) / length * 0.032;
      s.trim.quad(P(f,a-dx,b-dy,0.042),P(f,a+dx,b+dy,0.042),P(f,c+dx,d+dy,0.042),P(f,c-dx,d-dy,0.042),red);
    }
  }
}

function workshop(s, f, src) {
  const front = f.nx < -0.28 && f.nz < -0.55;
  const yellow = f.part.top > 6;
  if (yellow) metal(s, f, C('#938151'), 0.23);
  else {
    panel(s.skin, f, f.lo, f.hi, f.low, f.high, 0.001, C('#a9a58f'));
    for (let u = Math.floor(f.lo); u < f.hi; u++) panel(s.trim,f,u,u+0.013,f.low,f.high,0.016,C('#8f9086'));
  }
  stripe(s, f, 0, 0.27, palette.bottom);
  if (f.L < 7 || f.part.top < 4.5) return;
  const door = f.L * (front ? 0.52 : 0.27);
  if (front) {
    panel(s.trim, f, door - 1.90, door + 1.90, 0.13, Math.min(f.part.top - 0.4, 4.32), 0.033, palette.dark);
    panel(s.trim, f, door - 1.73, door + 1.73, 0.23, 4.17, 0.048, C('#a1a6a3'));
    for (let y = 0.35; y < 4.13; y += 0.24) panel(s.trim, f, door-1.72,door+1.72,y,y+0.019,0.054,palette.dark);
  }
  if (src.mat !== 'metal_sheet') stripe(s, f, 0.35, 0.55, palette.dark);
}

function sidingLabs(s, f, ref) {
  const northSide = f.nx < -0.25 || f.nz > 0.47;
  const street = ref === 'N51' ? f.nx < -0.37 && mid(f)[0] < -443 : f.nz > 0.47 && mid(f)[2] > -283;
  const tint = C(northSide ? '#a2a9a6' : '#919995');
  metal(s, f, tint, 0.23, true, 1.20, f.high);
  stripe(s, f, 0, 1.24, C('#4d5148'), 0.022);
  stripe(s, f, f.part.top - 0.22, f.part.top, C('#979c97'), 0.033);
  if (f.L < 3) return;
  if (street && ref === 'N52') {
    glass(s, f, 0.5, f.L - 0.5, 0.34, 3.12, Math.max(1, Math.round((f.L - 1) / 1.55)), 2, C('#42636a'), C('#a0a7a3'), true);
    stripe(s, f, 3.22, 3.66, C('#c0c0b4'), 0.059);
  }
  const bands = ref === 'N51' ? [3.02, 6.35, f.part.top - 1.44] :
    street ? [6.38, f.part.top - 2.7] : [4.58, 8.18, f.part.top - 2.25];
  for (let r = 0; r < bands.length; r++) {
    const y = bands[r];
    if (r && y - bands[r - 1] < 1.35) continue;
    const ribbon = street || f.L > 17 ? 0.73 : 0.6;
    bays(f, street ? 7.4 : 7.8, (u, width, i) => {
      const half = width * (ribbon + (i % 3 === 0 ? 0.12 : 0)) / 2;
      const rise = street ? .65 : .45;
      glass(s, f, u-half, u+half, y-rise, y+rise, Math.max(2, Math.round(half*1.6)), street ? 2 : 1, C('#344345'), C('#bec3bb'), true);
      if (street) {
        box(s.trim,f,u,y-rise-.046,.083,2*half+.16,.082,.19,palette.silver);
        box(s.trim,f,u,y+.1,.057,2*half,.066,.074,palette.pale);
      }
    }, 0.31);
  }
  if (ref === 'N51' && street) {
    bays(f, 7.4, (u,w) => glass(s, f, u-w*.34, u+w*.34, .40, .91, 4, 1, C('#4a5b55'), C('#b5b8ae')));
  }
}

function stateStreet(s, f) {
  const front = f.nz > 0.52 || f.nx > 0.89;
  if (front) metal(s, f, C('#c0c4bd'), 0.41, true, 3.55, f.high);
  else brick(s, f, '#805748');
  stripe(s, f, 0, 3.55, C('#9e9a8c'), 0.03);
  if (f.L < 3) return;
  const upper = [4.8, 8.25, 11.55, 14.8, 18.05, 21.2];
  if (front) {
    bays(f, 4.4, (u,w,i) => {
      glass(s,f,u-w*.38,u+w*.38,.20,3.27,2,2,C('#63635c'),palette.limestone);
      for (const y of upper) {
        const broad = y < 5.2 && i === 1;
        const scale = broad ? .40 : .15;
        glass(s,f,u-w*scale,u+w*scale,y-.82,y+.79,broad?2:1,broad?1:2,C('#4b575b'),C('#a5aaa3'));
      }
    }, .56);
  } else {
    punches(s, f, upper, { width: 1.38, height: 1.8, spacing: 3.5 });
  }
  cap(s, f, f.part.top - 0.15, palette.pale, 0.15);
}

function edgertonEntrance(s, f, world) {
  const bottom = { ...f, low: 0, high: 6.77 };
  const stone = C('#b9b6aa'), grout = C('#918e81'), gate = C('#657b7d');
  const width = f.L, split = width * 0.43, left = 0.28, right = split - 0.40;
  const a = left + 0.77, b = right - 0.26;
  const face = (u, v, y) => P(bottom, u, y, v);

  panel(s.skin,bottom,0,width,4.53,5.26,0.004,stone);
  panel(s.skin,bottom,0,left,0,4.53,0.004,stone);
  panel(s.skin,bottom,left,split,3.48,4.53,0.004,stone);
  panel(s.skin,bottom,left,a,0,3.48,0.004,stone);
  panel(s.skin,bottom,b,split,0,3.48,0.004,stone);
  panel(s.skin,bottom,a,b,2.47,3.48,0.004,stone);
  const door = (a+b)/2;
  panel(s.trim,bottom,a,b,0.10,2.47,-0.13,C('#3b3c38'));
  for (const [x,z] of [[a+0.10,door-0.056],[door+0.056,b-0.10]]) {
    panel(s.glass,bottom,x,z,0.22,2.31,-0.105,C('#4d5859'));
    panel(s.trim,bottom,x,z,0.30,0.59,-0.081,C('#9e9f94'));
    panel(s.trim,bottom,x,z,1.04,1.12,-0.081,C('#a1a197'));
  }
  for (const y of [0.81,1.60,2.43,3.48,4.22,4.53]) {
    const cuts = y < 2.44 ? [[0,a],[b,split]] : [[0,split]];
    for (const [x,z] of cuts) panel(s.trim,bottom,x,z,y,y+0.013,0.017,grout);
  }
  const gateStart = split + 0.08, gateEnd = width - 0.29;
  const pier = width - 0.28;
  box(s.trim,bottom,pier,2.38,0.015,0.40,4.75,0.45,stone);
  // Open both leaves into the court, parallel to the sides of the
  // entrance. The collision segments follow the hinged leaves.
  const leaf = (gateEnd - gateStart) / 2;
  for (const u of [gateStart,gateEnd]) {
    for (let i = 1; i < 13; i++) {
      box(s.trim,bottom,u,1.36,-leaf*i/13,.039,2.56,.032,gate);
    }
    for (const y of [.12,1.34,2.65]) box(s.trim,bottom,u,y,-leaf/2,.06,.06,leaf,gate);
    for (const v of [0,-leaf]) box(s.trim,bottom,u,1.38,v,.083,2.63,.075,gate);
    const [x,,z] = face(u,0,0), [endX,,endZ] = face(u,-leaf,0);
    world.addRail(x,z,endX,endZ,0,2.68,.12);
  }
  const hood = (t, d) => face(a - 0.42 + (b-a+0.84)*t,d,2.77+0.40*Math.sin(t*Math.PI));
  for (let i = 0; i < 14; i++) {
    const from = i/14, to = (i+1)/14;
    s.trim.quad(hood(from,0.05),hood(to,0.05),hood(to,0.61),hood(from,0.61),gate);
  }
  for (const [lo,hi,base,top,depth] of [[0,split,0,4.53,0.25],[width-0.47,width,0,4.68,0.33],[0,width,4.53,6.69,0.24]]) {
    const [x,,z] = face(lo,0.03,0),[endX,,endZ] = face(hi,0.03,0);
    world.addRail(x,z,endX,endZ,base,top,depth);
  }
  if (typeof document !== 'undefined') {
    const texture = textTexture('EDGERTON HOUSE', { w: 512, h: 106, font: '53px Arial, sans-serif', color: '#7d7c74' });
    const plaque = new THREE.Mesh(new THREE.PlaneGeometry(2.68,0.33), new THREE.MeshStandardMaterial({ map: texture, transparent:true }));
    plaque.name = 'Edgerton House entrance lettering';
    plaque.position.set(...face(door,0.031,4.01));
    plaque.rotation.y = Math.atan2(f.nx,f.nz);
    s.group.add(plaque);
  }
}

function edgerton(s, f, src, world) {
  if (src.mat === 'glass') {
    const street = f.L > 8.2 && f.nx > 0.35 && f.nz > 0.72 && f.low <= 6.71;
    const wall = street ? { ...f, low: 5.26 } : f;
    const fine = Math.max(1, Math.round(f.L / 0.87));
    panel(s.skin,wall,f.lo,f.hi,wall.low,f.high,0.008,C('#697675'));
    glass(s,wall,0.03,f.L-0.03,wall.low+0.14,f.part.top-.11,fine,7,C('#607980'),C('#c5c9c5'),true);
    if (street) edgertonEntrance(s,f,world);
    return;
  }
  brick(s, f, '#865743');
  stripe(s, f, 0, 1.85, palette.bottom, 0.027);
  const albany = f.nx > 0.30 && f.nz > 0.67 && f.L > 5.3;
  const floors = albany ? [3.15,6.66,10.16,13.64,17.05] : [1,3.66,6.75,9.82,12.85,15.90,18.8];
  punches(s, f, floors, {
    width:albany ? 1.79 : 1.72,height:albany ? 2.32 : 1.76,spacing:3.92,cols:2,rows:2,tint:C('#476068'),surround:palette.limestone,
  });
  if (albany) punches(s, f, [0.91], { width:1.38,height:0.50,spacing:3.92,cols:6,rows:1,tint:palette.dark,surround:C('#8c8b80') });
  const courses = albany ? [1.85,4.82,8.46,11.87] : [2.03,5.03,11.14];
  for (const y of [...courses, f.part.top - .27]) cap(s, f, y, C('#92706a'), 0.10);
  const sills = albany ? floors.map(y => y - 1.21) : [2.69,5.78,8.86,11.90,14.94,17.81];
  bays(f,3.92,(u,w)=> {
    for (const y of sills) box(s.trim,f,u,y,0.075,Math.min(1.79,w*.64),.087,.14,C('#a78b7e'));
  });
}

function albanyArches(s, f) {
  const tone = brick(s, f, '#864d3c');
  stripe(s, f, 0, .37, C('#91887a'));
  if (f.nx * -.49 + f.nz * -.87 < .76 || f.L < 14 || f.high < 7.15) {
    punches(s,f,[2.03,5.35,7.11,10.66],{width:1.48,spacing:3.45,height:1.52,surround:C('#9b8372')});
    return;
  }
  bays(f,8.55,(u,w,i)=> {
    const r = Math.min(3.34, w * .407), spring = f.part.top - r - .30;
    if (u-r >= f.lo && u+r <= f.hi && spring > 3.95 && f.low < 1) {
      arch(s,f,u,r,spring,3.18,C('#975f48'),tone.clone().multiplyScalar(.96));
    }
    for (const x of [u-w*.245,u+w*.245]) {
      glass(s,f,x-.72,x+.72,4.12,5.89,3,3,C('#5d767c'),C('#a28873'));
    }
    glass(s,f,u-.55,u+.55,6.53,7.75,2,2,C('#5f6f71'),C('#ab8d72'));
    if (i % 2 === 0) {
      panel(s.trim,f,u-1.80,u+1.80,.17,3.03,.059,C('#3b3e38'));
      for(let y=.25;y<2.95;y+=.21) panel(s.trim,f,u-1.64,u+1.64,y,y+.018,.068,C('#4d5047'));
    } else {
      for(const x of [u-w*.245,u+w*.245]) glass(s,f,x-.57,x+.57,1.27,2.68,2,2,C('#526c75'),C('#9e826d'));
    }
  },.29);
}

function inward(f, corners) {
  const [x,,z] = mid(f);
  return corners.some(([cx,cz]) => {
    const d = Math.hypot(cx-x,cz-z);
    return d < 47 && (f.nx*(cx-x)+f.nz*(cz-z)) > d * 0.48;
  });
}

function ashdown(s, f, src) {
  const courtyard = inward(f, [[-788,101],[-724,75]]);
  const open = courtyard && f.L > 3.0 && f.low < .5;
  const plan = ashdownAuditPlan(src, f.part.base, f.part.top, open);
  if (plan.role === 'glass') {
    panel(s.skin,f,f.lo,f.hi,f.low,f.high,.01,C('#677374'));
    glass(s,f,.06,f.L-.06,f.low+.10,f.high-.10,Math.max(1,Math.round(f.L/1.19)),plan.glassRows,C('#54747c'),palette.silver,true);
    return;
  }
  if (plan.role === 'aluminum') {
    metal(s, f, C(plan.wall).multiplyScalar(courtyard?1:.95), 1.25, false);
    for (let u = Math.floor(f.lo / 1.23) * 1.23; u < f.hi; u += 1.23) panel(s.trim,f,u,u+.021,f.low,f.high,0.027,C('#aeb6b9'));
    for (const y of plan.seamRows) stripe(s,f,y,y+.034,C('#a7afb1'),.023);
  } else brick(s, f, '#935d4b');
  if (plan.rooftop) return;
  stripe(s,f,0,.28,palette.bottom);
  if (open) glass(s,f,.12,f.L-.12,.49,Math.min(plan.groundHead,f.high), Math.max(1,Math.round(f.L/1.31)),2,C('#62766d'),C('#b6b7ab'),true);
  punches(s, f, plan.rows, {
    spacing:plan.role==='aluminum'?2.9:3.34,width:1.42,height:1.64,cols:2,rows:2,surround:C(plan.frame),
  });
  cap(s,f,f.part.top-.12,plan.role==='aluminum'?palette.silver:C('#967b6a'),.14);
}

function townhouse(s, f) {
  const facingMassAve = f.nx > .36 && f.nz < -.17 || mid(f)[2] < -245 && f.L < 3.2;
  const tint = brick(s,f,facingMassAve?'#92694e':'#865341');
  if (facingMassAve) {
    stripe(s,f,.08,2.33,C('#8a8274'),.012);
    for(let y=.31;y<2.30;y+=.30) stripe(s,f,y,y+.018,C('#a39a8a'),.019);
    for(const y of [2.35,5.20,8.49,11.82]) cap(s,f,y,tint.clone().lerp(palette.limestone,.39),.09);
  } else stripe(s,f,0,.30,palette.bottom);
  punches(s,f,[1.15,3.87,7.03,10.22,13.37,16.49],{
    spacing:facingMassAve?2.5:3.15,width:facingMassAve?1.23:1.36,height:1.70,
    tint:C('#526570'),surround:facingMassAve?C('#baa582'):C('#ad8a78'),
  });
  if (facingMassAve && f.L > 4.6) {
    const u = f.L * .52;
    panel(s.trim, f,u-.68,u+.68,.24,2.30,.043,C('#c8ba9d'));
    panel(s.trim, f,u-.52,u+.51,.38,2.13,.061,C('#4a524d'));
  }
  cap(s, f, f.part.top-.12,C('#54483f'),.22);
}

function emilyStreet(s,f,src) {
  if (src.northStyle === 'emilyRoof') {
    metal(s,f,C('#a7adab'),.43,true);
    return;
  }
  brick(s,f,'#815040');
  stripe(s,f,0,.50,C('#aaa299'));
  if (f.L < 3.0) return;
  const roofRise = f.part.top;
  punches(s,f,[2.67],{
    spacing:4.55,width:2.55,height:2.60,cols:3,rows:2,surround:C('#9b8579'),tint:C('#475c5c'),
  });
  for(const y of [1.24,4.12,roofRise-.13]){
    cap(s,f,y,C('#b0a491'),.11);
  }
}

function engine(s, f, src) {
  if (src.northStyle === 'screen' || src.northStyle === 'cap') {
    metal(s,f,src.northStyle==='screen'?palette.screen:C('#d0d1ca'),.91,false);
    for(let u = Math.floor(f.lo/.91)*.91; u<f.hi;u+=.91) panel(s.trim,f,u,u+.015,f.low,f.high,.027,C('#8d9798'));
    for(let y=f.low+.95;y<f.high-.15;y+=1.12) stripe(s,f,y,y+.016,C('#9ca7a5'));
    return;
  }
  if (src.northStyle === 'link') {
    glass(s,f,.06,f.L-.06,f.low+.18,f.high-.16,Math.max(1,Math.round(f.L/1.40)),2,C('#657e81'),palette.steel,true);
    return;
  }
  const main = f.nz < -.72 || f.nx > .75 || f.nz > .56;
  panel(s.skin,f,f.lo,f.hi,f.low,f.high,.001,C(main?'#626866':'#a4a7a1'));
  const charcoal = C('#505755'), bright = C('#929b97'), amber = C('#a8693d');
  const frameTone = f.nz < .15 ? charcoal : bright;
  if (f.L < 3.1) return;
  bays(f,4.22,(u,w,i)=>{
    const width=w*.88;
    if (i % 3 === 0 && main) panel(s.trim,f,u-width/2,u+width/2,.21,4.42,.04,amber);
    else glass(s,f,u-width/2,u+width/2,.19,4.55,3,2,C('#586968'),frameTone);
    for(let x=5.12;x<f.part.top-2.4;x+=4.19){
      glass(s,f,u-width/2,u+width/2,x,x+3.63,3,1,C('#395451'),frameTone);
    }
    if (u-w/2>f.lo-.04 && i>0) box(s.trim,f,u-w/2,11.1,.13,.28,22.1,.29,frameTone);
  });
  for(const y of [4.81,9.00,13.19,17.38,21.61]) cap(s,f,y,frameTone,.32);
}

function louvers(s, f, a, b, low, high, dark, light, pitch = 0.22) {
  panel(s.trim,f,a,b,low,high,0.046,dark);
  for (let y = low + pitch / 2; y < high - .06; y += pitch) {
    panel(s.trim,f,a+.032,b-.032,y,y+.037,.052,light);
  }
  for (let u = a; u <= b+.02; u += Math.max(.24,(b-a)/Math.max(1,Math.round((b-a)/2.15)))) {
    panel(s.trim,f,u-.042,u+.042,low,high,.061,light);
  }
}

function overheadDoor(s,f,center,width,height,tint) {
  panel(s.trim,f,center-width/2-.09,center+width/2+.09,.12,height+.09,.036,palette.dark);
  panel(s.trim,f,center-width/2,center+width/2,.19,height,.052,tint);
  for (let y=.38;y<height-.08;y+=.205) {
    panel(s.trim,f,center-width/2+.035,center+width/2-.035,y,y+.018,.059,palette.dark);
  }
}

function coolingTower(s,f,ref) {
  const height = f.part.top - f.part.base;
  if (height < 4.1 && f.part.base >= 25.5) {
    metal(s,f,C('#acb3b0'),.39,false);
    stripe(s,f,f.part.top-.20,f.part.top,C('#c3c6bf'),.037);
    return;
  }
  metal(s,f,C(ref==='N16A' ? '#b8babc' : '#bcbeae'),.26,true);
  const y0 = ref==='N16A' ? 8.1 : f.part.base + height*.47;
  const y1 = ref==='N16A' ? 15.35 : f.part.base + height*.79;
  if (f.L > 3.3 && y1 > f.low && y0 < f.high) {
    louvers(s,f,.34,f.L-.34,y0,y1,C('#536060'),C('#78827a'),.205);
    cap(s,f,y0,C('#aab0a7'),.17);
  }
  if (f.part.base <= .2 && f.L > 8.5 && ref==='N16') {
    louvers(s,f,.55,f.L*.62,3.85,4.76,C('#656a58'),C('#8f9380'),.17);
  }
  if (f.part.base <= .2 && ref==='N16A') {
    stripe(s,f,.08,1.65,C('#99998d'),.032);
    for (let y=.9;y<7.9;y+=1.16) stripe(s,f,y,y+.022,C('#909891'),.035);
  }
}

function albanyUtility(s,f,ref) {
  if (ref === 'NW20') {
    metal(s,f,C('#9b8950'),.27,true);
    if (f.L > 4.3) overheadDoor(s,f,f.L*.38,Math.min(3.40,f.L*.52),4.45,C('#878d86'));
    stripe(s,f,0,.24,C('#928a77'));
    return;
  }
  metal(s,f,C('#a5a284'),.28,true);
  if (f.L > 4.3) {
    louvers(s,f,.22,f.L-.25,.46,3.22,C('#45473a'),C('#6c6756'),.24);
    cap(s,f,3.22,C('#706953'),.22);
    for (let u=2.7;u<f.L-.22;u+=5.2) box(s.trim,f,u,f.part.top/2,.088,.15,f.part.top,.16,C('#6b6151'));
  }
}

// Albany Street photo elevations. The basement band breaks at entrances
// and the brick piers continue right down to the granite plinth.
function factoryEntry(s, f, u, stone) {
  const edge = stone ? palette.limestone : C('#794e3b');
  for(const side of [-1,1]) {
    box(s.trim,f,u+side*.92,1.62,.098,.24,3.24,.204,edge);
    box(s.trim,f,u+side*.765,1.61,.082,.064,3.22,.11,palette.dark);
  }
  panel(s.trim,f,u-.75,u+.75,.05,3.28,.057,C('#3f3f37'));
  panel(s.glass,f,u-.70,u+.70,2.54,3.13,.072,C('#314754'));
  panel(s.trim,f,u-.68,u+.68,.16,2.40,.078,stone?C('#716c60'):C('#564c42'));
  box(s.trim,f,u+.52,1.13,.13,.048,.46,.062,palette.silver);
  box(s.trim,f,u,3.30,.127,2.29,.19,.26,edge);
  box(s.trim,f,u,3.46,.12,2.15,.13,.24,palette.limestone);
  box(s.trim,f,u,.067,.119,2.08,.134,.24,palette.bottom);
}

function albanyFactory(s,f,src,ref) {
  const northwest = f.nx * -.48 + f.nz * -.88 > .65;
  const brickTone = ref === 'NW12' ? '#ae9364' : ref === 'NW14' ? '#9d805c' : '#875544';
  const rooftop = f.part.base >= 7.5 && (src.mat === 'metal' || f.part.top - f.part.base <= 4.1);
  if (rooftop) {
    metal(s,f,C('#aeb5ae'),.42,true);
    return;
  }
  brick(s,f,brickTone);
  const foot = ref === 'NW12' || ref === 'NW14' ? .43 : 1.57;
  stripe(s,f,.04,foot,C('#ada697'),.029);
  if (f.L < 2.8 || f.part.top < 3.4) return;
  const basement = f.low < foot && foot > 1.1;
  const rows = ref === 'NW12' ? [2.92,6.54,10.25] : [3.43,7.06,10.76,14.55,18.35];
  const scale = ref === 'NW21' || ref === 'NW14' ? 4.2 : 3.32;
  const pedestrian = northwest && f.L > 16 && f.L < 36 && f.low < 1 && f.high > 4 &&
    ['NW16','NW17','NW22','NW23'].includes(ref);
  const buff = ref==='NW12' || ref==='NW14';
  bays(f,scale,(u,width,i,count)=>{
    const entryBay = pedestrian && i===Math.floor(count*(ref==='NW23' ? .68 : .46));
    if (entryBay) factoryEntry(s,f,u,ref!=='NW17');
    else if (basement) glass(s,f,u-width*.32,u+width*.32,.47,1.02,1,1,C('#454b4a'),C('#aaa599'));
    for (const y of rows) {
      if (y+1.1 > f.part.top || y < f.part.base) continue;
      if (entryBay && y < 4) {
        glass(s,f,u-.66,u+.66,3.67,4.57,2,1,C('#445054'),palette.bottom);
        continue;
      }
      const entry = i % 6 === 1 && northwest && y < 4.0 && (ref === 'NW14' || ref === 'NW12');
      if (entry) overheadDoor(s,f,u,Math.min(width*.82,3.72),Math.min(4.16,f.part.top-.33), C('#50564e'));
      else {
        const half=width*(ref==='NW14' && y<8 ? .38 : ref==='NW12' ? .265 : .32);
        const rise = ref==='NW21' ? 1.34 : 1.12;
        glass(s,f,u-half,u+half,y-rise,y+rise,ref==='NW12'?2:3,3,C('#35484d'),C('#766959'));
        if (northwest) {
          box(s.trim,f,u,y+rise+.075,.061,half*2+.19,.15,.135,buff?C('#977851'):C('#794e3d'));
          for (const side of [-1,1]) box(s.trim,f,u+side*(half+.08),y,.057,.089,rise*2,.11,C('#664f41'));
        }
        box(s.trim,f,u,y-rise-.04,.08,half*2+.16,.082,.16,C('#a89882'));
      }
    }
    if (northwest && ref!=='NW12' && i>0) {
      const h = f.part.top-foot;
      box(s.trim,f,u-width/2,foot+h/2,.069,buff ? .31 : .21,h,.15,C(buff?'#b9a17b':'#8d5946'));
    }
  },.15);
  if(!pedestrian) cap(s,f,foot+.07,C('#9b8775'),.119);
  if(f.part.top>6) cap(s,f,5.42,C('#9b8775'),.119);
  cap(s,f,f.part.top-.17,C('#9b8775'),.19);
  if (northwest) cap(s,f,f.part.top-.38,C('#63483a'),.143);
}

function warehouse(s,f,src) {
  if (f.part.base > 15) {
    metal(s,f,C('#a9afad'),.42,true);
    return;
  }
  const tint=brick(s,f,'#864f46');
  const front=f.nx * -.51 + f.nz * -.86 > .66;
  const hasEntry = front && f.L > 12 && f.low < 1 && f.high > 8;
  const door = f.L * .50;
  stripe(s,f,0,.62,C('#978a78'),.036);
  punches(s,f,[2.12,5.84,9.44,12.98,16.37,19.42],{
    spacing:3.8,width:1.65,height:2.37,cols:2,rows:3,surround:C('#987e74'),tint:C('#486168'),
    entry:hasEntry ? {center:door,halfWidth:2.17,top:7.28} : null,
  });
  if (hasEntry) {
    arch(s,f,door,1.90,5.13,1.19,C('#a89784'),tint.clone().multiplyScalar(.93));
    glass(s,f,door-1.31,door+1.31,.19,5.11,3,3,C('#435a61'),C('#baaf94'));
    // Deep stone surround, fanlight and two leaves within the arch.
    arch(s,f,door,1.35,5.09,1.19,C('#b7a487'),C('#384c52'));
    for (const side of [-1,1]) {
      box(s.trim,f,door+side*1.64,2.56,.088,.52,5.12,.207,C('#ac9d87'));
      box(s.trim,f,door+side*1.64,5.05,.113,.77,.24,.238,palette.limestone);
      box(s.trim,f,door+side*1.64,.50,.121,.74,1,.25,palette.bottom);
    }
    for (const shift of [-1.27,0,1.27]) box(s.trim,f,door+shift,1.36,.08,.077,2.72,.087,palette.bronze);
    box(s.trim,f,door,2.71,.085,2.67,.15,.095,palette.bronze);
  }
  cap(s,f,f.part.top-.19,C('#896a65'),.18);
}

// 211 Massachusetts Avenue, the former N42. The two streets meet at
// the copper-capped turret. A raised basement runs below two floors of sash.
function massAve211(s, f) {
  const stone=C('#c6b18c'), brickTone='#873e31';
  const front = f.nz>.7 && f.nx<-.5 && f.L>21;
  brick(s,f,brickTone);
  stripe(s,f,.02,.24,palette.bottom);
  cap(s,f,1.45,stone,.16);
  cap(s,f,10.48,stone,.15);
  cap(s,f,10.69,C('#826451'),.21);
  if (f.L<2.8) return;
  bays(f,4.03,(u,w,i)=>{
    const hw=Math.min(1.42,.36*w);
    if(front && i===4) {
      // Sandstone surround, alternating quoins and a projecting lintel.
      for(const side of [-1,1]) {
        box(s.trim,f,u+side*1.36,4.9,.07,.36,9.8,.17,stone);
        for(let j=0;j<16;j++) box(s.trim,f,u+side*1.41,.36+j*.63,.133,.53,.31,.133,C('#e1cfaa'));
      }
      arch(s,f,u,1.01,2.16,.16,stone,C('#352f28'));
      panel(s.trim,f,u-.89,u+.89,.055,2.16,.058,C('#493f32'));
      for(const dx of [-.42,.42]) panel(s.glass,f,u+dx-.33,u+dx+.33,.69,2.04,.074,C('#38505a'));
      for(const y of [4.45,8.24]) glass(s,f,u-.94,u+.94,y-.88,y+1.15,2,3,C('#394442'),stone);
      box(s.trim,f,u,6.3,.12,3.14,.28,.25,stone);
      box(s.trim,f,u,10.14,.12,3.37,.32,.27,stone);
      return;
    }
    for(const y of [3.71,8.33]) {
      glass(s,f,u-hw,u+hw,y-1.03,y+1.03,3,3,C('#3e4343'),stone);
      box(s.trim,f,u,y-1.11,.072,2*hw+.18,.12,.16,stone);
      for(const side of [-1,1]) box(s.trim,f,u+side*hw/3,y,.056,.078,2.07,.08,stone);
    }
    glass(s,f,u-hw,u+hw,.33,1.27,3,1,palette.dark,C('#957865'));
  },.41);
}

function cornerTurret(s,world) {
  const cx=-383.04,cz=-210.64,r=1.25,stone=C('#d1bf9e');
  const point=(k,radius)=>{
    const a=k*Math.PI/6;
    return [cx+Math.cos(a)*radius,cz+Math.sin(a)*radius];
  };
  const outline=radius=>Array.from({length:12},(_,i)=>point(i,radius)).flat();
  const ring=outline(r);
  addWalls(s.brick,ring,0,13.84,C('#8d4432'),1,0,1,1);
  for(const y of [1.43,10.53,12.08,13.68]) {
    const belt=outline(r+.08);
    addWalls(s.trim,belt,y-.09,y+.09,stone,1);
    for (const side of [-1,1]) addFlatPoly(s.trim,belt,[ring],y+.09*side,stone,side>0);
  }
  for(let i=0;i<12;i+=2) {
    const [x,z]=point(i,r);
    addBox(s.trim,x,6.86,z,.23,13.72,.17,Math.PI/2-i*Math.PI/6,stone);
  }
  const crown = (i,j) => {
    const a=j*Math.PI/16, [x,z]=point(i,1.34*Math.cos(a));
    return [x,13.77+1.26*Math.sin(a),z];
  };
  for(let i=0;i<12;i++) {
    const tint=C(i%2?'#5a9486':'#629e90');
    for(let j=0;j<7;j++)
      s.trim.quad(crown(i,j),crown(i,j+1),crown(i+1,j+1),crown(i+1,j),tint);
    s.trim.tri(...crown(i,7),cx,15.03,cz,...crown(i+1,7),tint);
  }
  world.indexSolid({ring, holes:[], cx,cz, minx:cx-r,maxx:cx+r,minz:cz-r,maxz:cz+r,
    i:-1,ref:'N42',name:'211 Massachusetts Avenue turret',base:0,wallTop:13.77,top:15.03,
    roofHeight:(x,z)=>13.77+1.26*Math.sqrt(Math.max(0,1-((x-cx)**2+(z-cz)**2)/1.34**2))});
}

function facade(s, f, src, world) {
  const ref = f.part.ref;
  switch (ref) {
    case 'N9': workshop(s,f,src); break;
    case 'N10': highVoltageLab(s,f); break;
    case 'N16': case 'N16A': coolingTower(s,f,ref); break;
    case 'N42': massAve211(s,f); break;
    case 'N47': engine(s,f,src); break;
    case 'N51': case 'N52': sidingLabs(s,f,ref); break;
    case 'N57': stateStreet(s,f); break;
    case 'NW10': edgerton(s,f,src,world); break;
    case 'NW13': albanyArches(s,f); break;
    case 'NW15': case 'NW20': albanyUtility(s,f,ref); break;
    case 'NW12': case 'NW14': case 'NW16': case 'NW17': case 'NW21': case 'NW22': case 'NW23':
      albanyFactory(s,f,src,ref); break;
    case 'NW30': warehouse(s,f,src); break;
    case 'NW35': ashdown(s,f,src); break;
    case 'NW61': townhouse(s,f); break;
    case 'NW98': emilyStreet(s,f,src); break;
  }
}

function surface(group, acc, name, props, material) {
  if (acc.empty) return;
  const mesh = new THREE.Mesh(acc.geometry(), material ?? new THREE.MeshStandardMaterial({ vertexColors: true, ...props }));
  mesh.name = name;
  mesh.castShadow = name !== 'North campus glazing';
  mesh.receiveShadow = true;
  group.add(mesh);
}

function exteriorParts(world, ref) {
  const parts = world.byRef.get(ref)?.parts.filter(part => part.i >= 0) ?? [];
  if (ref !== 'N16A') return parts;
  const annex = parts.find(part => !part.inheritedRef && !part.holes.length);
  if (!annex) return parts;
  // The map export also lists the lower part of this same annex as an
  // unlabelled solid with the exact outline. The taller shell encloses it.
  return parts.filter(part => !part.inheritedRef || part.base !== annex.base || part.top >= annex.top ||
    part.holes.length || part.ring.length !== annex.ring.length ||
    !part.ring.every((coord, i) => coord === annex.ring[i]));
}

function addGabledRoof(world, s, part, color) {
  // The aerials show a continuous longitudinal ridge on the N9 workshop and NW12 wing.
  part.roof = 'gable';
  part.gable = gableFor(part.ring);
  const endColor = C(part.ref === 'N9' ? '#938151' : '#ae9364');
  for (const side of [-1, 1]) {
    const half = clipHalf(part.ring, part.gable, side);
    if (half.length < 6) continue;
    const contour = [];
    for (let i = 0; i < half.length; i += 2) contour.push(new THREE.Vector2(half[i], half[i + 1]));
    const triangles = THREE.ShapeUtils.triangulateShape(contour, []);
    const ridge = contour.map(({ x, y: z }) => [x, world.roofAt(part, x, z), z]);
    for (const [i, j, k] of triangles) {
      // Earcut winds counterclockwise in XZ, so reverse it for an upward-facing roof.
      s.roof.tri(...ridge[i], ...ridge[k], ...ridge[j], color);
    }
    // The outer boundary is split at the ridge by clipHalf, so each end wall has a straight top.
    if (ringArea(half) > 0) ridge.reverse();
    for (let i = 0; i < ridge.length; i++) {
      const a = ridge[i], b = ridge[(i + 1) % ridge.length];
      if (Math.abs(a[1] - part.top) < 1e-6 && Math.abs(b[1] - part.top) < 1e-6) continue;
      const lowA = [a[0], part.wallTop, a[2]], lowB = [b[0], part.wallTop, b[2]];
      if (b[1] > part.wallTop + 1e-6) s.skin.tri(...lowA, ...lowB, ...b, endColor);
      if (a[1] > part.wallTop + 1e-6) s.skin.tri(...lowA, ...b, ...a, endColor);
    }
  }
}

export function buildNorthBuildingAudit(world) {
  const group = new THREE.Group();
  group.name = 'North and Northwest campus exterior reconstructions';
  world.group.add(group);
  const s = {
    group, brick: new Acc(true), skin: new Acc(), trim: new Acc(), glass: new Acc(), roof: new Acc(true, world.groundTex?.roof?.size ?? 9),
  };
  for (const ref of NORTH_BUILDING_AUDIT_REFS) {
    if (ref === BROWN_BUILDING) continue;
    const parts = exteriorParts(world, ref);
    if (ref === 'N42' && parts.length) cornerTurret(s,world);
    for (const face of exposedFaces(world, parts, ref)) facade(s, face, world.data.B[face.part.i], world);
    for (const part of parts) {
      const src = world.data.B[part.i];
      const roof = src.northStyle === 'screen' || src.northStyle === 'cap' ? C('#c1c3bd') :
        ref === 'N9' && part.top > 6 ? C('#836b60') :
        ['N52','NW13','NW14','NW17','NW22','NW61','NW20'].includes(ref) ? palette.asphalt : palette.roof;
      if (src.r === 'gabled' && part.rh > 0 && !part.holes.length) {
        addGabledRoof(world, s, part, ref === 'NW12' ? palette.asphalt : roof);
      } else {
        addFlatPoly(s.roof,part.ring,part.holes,part.top,roof);
      }
      if (ref === 'N16' && part.base >= 26.9 && part.ring.length >= 30) {
        const fan = offsetRing(part.ring,-0.31);
        addFlatPoly(s.roof,fan,null,part.top+.024,C('#676b66'));
        const R = Math.min(part.maxx-part.minx,part.maxz-part.minz) * .39;
        for (let i=0;i<7;i++) {
          const a=i*Math.PI*2/7+hash1(part.cx)*1.1;
          const x=part.cx+Math.cos(a)*R*.49,z=part.cz+Math.sin(a)*R*.49;
          addBox(s.trim,x,part.top+.051,z,R*.90,.043,R*.19,-a,C('#bcc1b8'));
        }
        addBox(s.trim,part.cx,part.top+.075,part.cz,R*.28,.09,R*.28,0,C('#949f99'));
      }
      if (part.base > .5) addFlatPoly(s.roof,part.ring,part.holes,part.base,palette.bottom,false);
      const ring = offsetRing(part.ring,-.028);
      const material = ['NW13','NW61','NW98','NW10'].includes(ref) && src.mat !== 'glass' ? s.brick : s.skin;
      const color = material === s.brick ? C('#8b5946') : C('#a0a4a0');
      if (ref !== 'N10') addWalls(material,ring,part.base,part.wallTop,color,1,0,1,1);
      for (const hole of part.holes) {
        const flip = ringArea(hole) > 0;
        for (let i=0;i<hole.length;i+=2) {
          const j=(i+2)%hole.length, a=flip?i:j, b=flip?j:i;
          if (Math.hypot(hole[a]-hole[b],hole[a+1]-hole[b+1]) < .19) continue;
          facade(s,frame(hole[a],hole[a+1],hole[b],hole[b+1],part.base,part.wallTop,part),src,world);
        }
      }
    }
  }
  surface(group,s.brick,'North campus brickwork',{ roughness:.91 },campusBrickMaterial());
  surface(group,s.skin,'North campus panel cladding',{ roughness:.84 });
  surface(group,s.trim,'North campus exterior details',{roughness:.75,metalness:.08,side:THREE.DoubleSide});
  surface(group,s.glass,'North campus glazing',{roughness:.46,metalness:.18});
  surface(group,s.roof,'North campus roofs',{roughness:.89,map:world.groundTex?.roof?.map ?? null});
  buildBrownBuilding(world, group);
  return group;
}
