import * as THREE from 'three';
import { addBox, hash1 } from './world.js';

const southEnd = [34.4, -7.8], northEnd = [19.8, -40.4];
const length = Math.hypot(southEnd[0] - northEnd[0], southEnd[1] - northEnd[1]);
const tx = (northEnd[0] - southEnd[0]) / length, tz = (northEnd[1] - southEnd[1]) / length;
const nx = -tz, nz = tx;
const point = (u, y, d = 0) => [southEnd[0] + tx * u + nx * d, y, southEnd[1] + tz * u + nz * d];
const C = (hex) => new THREE.Color(hex);
const limestone = C('#bbb3a0'), stringcourse = C('#b5ad97'), reveal = C('#a1957e');
const frame = C('#3f4543'), glass = C('#3f5158'), spandrel = C('#474945');

export function isMaclaurinCourtFace(ring, i) {
  const a = i * 2, b = (a + 2) % ring.length;
  const near = (k, end) => Math.hypot(ring[k] - end[0], ring[k + 1] - end[1]) < .08;
  return near(a, southEnd) && near(b, northEnd) || near(a, northEnd) && near(b, southEnd);
}

function panel(acc, a, b, low, high, tone, d = 0) {
  if (b - a < .005 || high - low < .005) return;
  acc.quad(point(a, low, d), point(b, low, d), point(b, high, d), point(a, high, d), tone);
}

function stoneRow(acc, a, b, low, high) {
  // Slim mortar seams sit over a continuous stone backing on the historic wall.
  if (b - a < .005 || high - low < .005) return;
  panel(acc, a, b, low, high, reveal, -.011);
  for (let row = Math.floor(low / .56); row * .56 < high; row++) {
    const y0 = Math.max(low, row * .56), y1 = Math.min(high, (row + 1) * .56 - .011);
    const offset = row % 2 * .85;
    for (let course = Math.floor((a - offset) / 1.70); course * 1.70 + offset < b; course++) {
      const u0 = Math.max(a, course * 1.70 + offset), u1 = Math.min(b, (course + 1) * 1.70 + offset - .012);
      const tone = limestone.clone().multiplyScalar(.955 + .073 * hash1(row * 7.1 + course * 9.3));
      panel(acc, u0, u1, y0, y1, tone);
    }
  }
}

function frameBox(acc, a, b, y, h, d, depth, color) {
  const [x, , z] = point((a + b) / 2, y, d);
  addBox(acc, x, y, z, b - a, h, depth, Math.atan2(-tz, tx), color);
}

function opening(acc, a, b, low, top, rows, midFloor = false) {
  const inset = .27;
  const path = [[a, low], [b, low]];
  for (let j = 8; j >= 0; j--) {
    const u = a + (b - a) * j / 8;
    path.push([u, top(u)]);
  }
  for (let i = 0; i < path.length; i++) {
    const [u0, y0] = path[i], [u1, y1] = path[(i + 1) % path.length];
    acc.quad(point(u0, y0), point(u1, y1), point(u1, y1, -inset), point(u0, y0, -inset), reveal);
  }
  for (let i = 0; i < 8; i++) {
    const u0 = a + (b - a) * i / 8, u1 = a + (b - a) * (i + 1) / 8;
    const y0 = top(u0), y1 = top(u1);
    const pane = glass.clone().multiplyScalar(.86 + .17 * hash1(a + low * 6.7 + Math.floor(i / 3) * 4.1));
    acc.quad(point(u0, low, -inset), point(u1, low, -inset), point(u1, y1, -inset), point(u0, y0, -inset), pane);
    acc.quad(point(u0, y0 - .063, -.241), point(u1, y1 - .063, -.241), point(u1, y1, -.241), point(u0, y0, -.241), frame);
  }
  frameBox(acc, a, b, low + .035, .07, -.226, .052, frame);
  const columns = 3;
  for (let i = 0; i <= columns; i++) {
    const u = THREE.MathUtils.clamp(a + (b - a) * (i / columns), a + .034, b - .034);
    panel(acc, u - .026, u + .026, low, top(u) - .049, frame, -.218);
  }
  const upper = Math.max(top(a), top((a + b) / 2), top(b));
  for (let row = 1; row < rows; row++) {
    const y = low + (upper - low) * row / rows;
    for (let i = 0; i < 8; i++) {
      const u0 = a + (b - a) * i / 8, u1 = a + (b - a) * (i + 1) / 8;
      if (Math.min(top(u0), top(u1)) > y + .06) panel(acc, u0, u1, y - .023, y + .023, frame, -.218);
    }
  }
  if (midFloor) panel(acc, a + .056, b - .056, 11.30, 12.88, spandrel, -.230);
  frameBox(acc, a - .08, b + .08, low - .046, .089, .034, .15, stringcourse);
}

export function buildMaclaurinCourtFace(acc, topY) {
  const centers = [3.58, 6.21, 8.84, 15.22, 17.85, 20.48, 26.86, 29.49, 32.12];
  const half = .97;
  const arch = (u) => 19.97 + 4.27 * Math.sqrt(Math.max(0, 1 - ((u - 17.85) / 4.26) ** 2));
  // Photograph from Improbability Walk: nine narrow bays, with a three-part arched
  // opening in the center of the upper library range and darker middle spandrels.
  let base = 0;
  for (const [row, low, high, upper] of [[0, 2.28, 6.55, 6.55], [1, 8.03, 16.72, 16.72], [2, 18.47, 22.71, 24.35]]) {
    stoneRow(acc, 0, length, base, low);
    let u = 0;
    for (const [i, center] of centers.entries()) {
      const a = center - half, b = center + half;
      const arched = row === 2 && i >= 3 && i <= 5;
      const head = arched ? arch : () => high;
      stoneRow(acc, u, a, low, upper);
      if (arched) {
        for (let j = 0; j < 8; j++) {
          const left = a + (b - a) * j / 8, right = a + (b - a) * (j + 1) / 8;
          acc.quad(point(left, head(left)), point(right, head(right)), point(right, upper), point(left, upper), limestone);
        }
      } else stoneRow(acc, a, b, high, upper);
      opening(acc, a, b, low, head, row === 1 ? 11 : 6, row === 1);
      u = b;
    }
    stoneRow(acc, u, length, low, upper);
    base = upper;
  }
  stoneRow(acc, 0, length, base, topY);
  for (const [y, height, depth] of [[7.24,.15,.13], [17.81,.22,.19], [25.9,.20,.19]]) {
    frameBox(acc, .10, length - .10, y, height, .027, depth, stringcourse);
  }
}
