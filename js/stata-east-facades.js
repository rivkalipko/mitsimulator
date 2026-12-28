import * as THREE from 'three';
import { STATA_FINISH } from './stata-finish.mjs';
import { Acc, hash1 } from './world.js';
import { STATA_POINTS, STATA_TRIANGLES, STATA_WALL_PLANES } from './stata-geometry.js';

// The Cambridge model establishes the individual wall and roof planes. The
// Collier and Hockfield views identify the glazing, folded canopy and masonry
// that the city model's solid faces do not distinguish.
export const stataEastBrickFaces = new Set([
  197, 198, 199, 200, 258, 259, 260, 272, 273, 274, 275, 290, 291, 337, 462, 482, 483,
]);
export const stataEastFoldFaces = new Set([255, 256, 479, 480]);

const collierGlass = [34, 276, 455, 456, 457, 458, 459, 549, 550, 551];
const hockfieldGlass = [233, 461];
const foldRoof = new Map([
  [63, '#a5b7b8'], [64, '#778f98'], [86, '#91adab'], [87, '#759599'], [88, '#acb9b7'],
  [106, '#8eabb1'], [107, '#c0c9c5'], [563, '#899b9c'], [572, '#a5b7b8'], [624, '#9bacb2'],
]);
const eastReplacements = [...collierGlass, ...hockfieldGlass, ...foldRoof.keys()];
export const stataEastReplacedTriangles = new Set(eastReplacements.flatMap(i => STATA_WALL_PLANES[i][0]));

const C = hex => new THREE.Color(hex);

function surveyFace(plane) {
  return STATA_WALL_PLANES[plane][0].map(triangle =>
    [0, 1, 2].map(corner => new THREE.Vector3().fromArray(STATA_POINTS, STATA_TRIANGLES[triangle * 3 + corner] * 3)));
}

// Intersect the glazing rectangles with the survey façade, including the
// trapezoids and triangular top lights under the canopy folds.
function clip(points, axis, edge, sign) {
  const result = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    const da = sign * (a[axis] - edge), db = sign * (b[axis] - edge);
    if (da >= 0) result.push(a);
    if ((da >= 0) !== (db >= 0)) {
      const t = da / (da - db);
      result.push([THREE.MathUtils.lerp(a[0], b[0], t), THREE.MathUtils.lerp(a[1], b[1], t)]);
    }
  }
  return result;
}

function curtainWall(plane, glass, frame) {
  const triangles = surveyFace(plane);
  const [a, b, c] = triangles[0];
  const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
  const along = new THREE.Vector3(-normal.z, 0, normal.x).normalize();
  const flattened = triangles.map(t => t.map(p => [p.dot(along), p.y]));
  const points = flattened.flat();
  const left = Math.min(...points.map(p => p[0])), right = Math.max(...points.map(p => p[0]));
  const top = Math.max(...points.map(p => p[1])), depth = normal.dot(a);
  const lower = .025;
  const at = ([u, y], offset) => [
    along.x * u + normal.x * (depth + offset), y,
    along.z * u + normal.z * (depth + offset),
  ];
  const quad = (acc, tint, u0, u1, y0, y1, inset) => {
    for (const triangle of flattened) {
      let clipped = triangle;
      for (const [axis, edge, sign] of [[0,u0,1], [0,u1,-1], [1,y0,1], [1,y1,-1]]) {
        clipped = clip(clipped, axis, edge, sign);
        if (clipped.length < 3) break;
      }
      for (let j = 1; j + 1 < clipped.length; j++) {
        acc.tri(...at(clipped[0], inset), ...at(clipped[j], inset), ...at(clipped[j+1], inset), tint);
      }
    }
  };

  const steel = C('#adb8b3'), kickplate = C('#667475');
  const segments = Math.max(1, Math.round((right - left) / 1.19));
  const width = (right - left) / segments, mullion = .036;
  const colors = [C('#486062'), C('#6f827a'), C('#758c87'), C('#5b7175')];
  for (let j = 0; j < segments; j++) {
    const u0 = left + width * j, u1 = u0 + width;
    const tint = colors[Math.floor(hash1(plane * 23 + j) * colors.length)];
    quad(glass, tint, u0, u1, lower, Math.max(2.32, top), .012);
    quad(frame, steel, u0, u0 + mullion * 2, lower, top + .002, .05);
    quad(frame, kickplate, u0, u1, lower, lower + .18, .047);
  }
  quad(frame, steel, right - mullion * 2, right, lower, top + .002, .05);
  for (const y of [2.32, 3.88]) quad(frame, steel, left, right, y - .034, y + .034, .051);

  if (plane === 549 || plane === 233) {
    const middle = (left + right) / 2;
    for (const u of [middle - .89, middle, middle + .89]) {
      quad(frame, steel, u - .028, u + .028, lower, 2.34, .072);
    }
    for (const u of [middle - .39, middle + .39]) {
      quad(frame, steel, u - .25, u + .25, 1.04, 1.09, .095);
    }
  }
}

function foldedCanopies(roof, trim) {
  const frame = C('#aab2ae'), underside = C('#58615f');
  const edges = new Map();
  const key = p => p.toArray().map(v => v.toFixed(3)).join(',');
  const remember = (a, b) => {
    const label = [key(a), key(b)].sort().join('|');
    if (edges.has(label)) edges.get(label).count++;
    else edges.set(label, { a, b, count: 1 });
  };
  const bottom = p => [p.x, p.y - .15, p.z];
  for (const [plane, pigment] of foldRoof) {
    const color = C(pigment);
    for (const [a, b, c] of surveyFace(plane)) {
      roof.tri(...a, ...b, ...c, color);
      roof.tri(...bottom(a), ...bottom(c), ...bottom(b), underside);
      remember(a, b); remember(b, c); remember(c, a);
    }
  }
  for (const { a, b, count } of edges.values()) {
    if (count !== 1) continue;
    trim.quad(...[a.toArray(), b.toArray(), bottom(b), bottom(a)], frame);
  }
}

export function buildStataEastFacades(group) {
  const glazing = new Acc(), trim = new Acc(), roof = new Acc();
  for (const plane of [...collierGlass, ...hockfieldGlass]) curtainWall(plane, glazing, trim);
  foldedCanopies(roof, trim);
  const layers = [
    ['Collier and Hockfield curtain walls', glazing, STATA_FINISH.glass],
    ['Collier and Hockfield doors and mullions', trim, { roughness: .46, metalness: .30 }],
    ['Folded Collier and Hockfield entrance canopies', roof, { roughness: .51, metalness: .31 }],
  ];
  for (const [name, acc, finish] of layers) {
    const mesh = new THREE.Mesh(acc.geometry(), new THREE.MeshStandardMaterial({
      vertexColors: true, side: THREE.DoubleSide, ...finish,
    }));
    mesh.name = name;
    mesh.castShadow = acc !== glazing;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
}
