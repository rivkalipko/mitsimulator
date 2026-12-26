// Photo-matched exteriors from MIT/AW-ARCH and roof control from Cambridge and MassGIS.
import * as THREE from 'three';
import { Acc, addBox, addWalls, addFlatPoly, offsetRing, ringArea, hash1 } from './world.js';
import { campusBrickMaterial } from './west-campus-buildings.js';
import { makeLeafTexture, textTexture } from './textures.js';
import { facadeOpeningClear } from './central-facade-details.js';

export const CENTRAL_AUDIT_REFS = ['17', '55', '56', '68', '76'];

const color = (hex) => new THREE.Color(hex);
const silver = color('#bfc8c7'), metal = color('#464c4e'), concrete = color('#bcbaad');
const roof = color('#d5d5cd'), granite = color('#817f77');

function frame(ax, az, bx, bz, normal = 1) {
  const length = Math.hypot(bx - ax, bz - az);
  const tx = (bx - ax) / length, tz = (bz - az) / length;
  const nx = normal * tz, nz = -normal * tx;
  return { ax, az, tx, tz, nx, nz, length, angle: Math.atan2(-tz, tx),
    at: (u, w = 0, h = 0) => [ax + u * tx + w * nx, h, az + u * tz + w * nz] };
}

function faceList(ring) {
  const faces = [];
  const outward = ringArea(ring) > 0 ? 1 : -1;
  for (let i = 0; i < ring.length; i += 2) {
    const j = (i + 2) % ring.length;
    if (Math.hypot(ring[i] - ring[j], ring[i + 1] - ring[j + 1]) > 0.03) {
      faces.push(frame(ring[i], ring[i + 1], ring[j], ring[j + 1], outward));
    }
  }
  return faces;
}

// A neighbouring volume at the centre of a wall may cover only one corner
// or end several storeys below the roof. Clip only their common height.
function sharedWallTop(world, part, f) {
  let coveredTo = part.top;
  for (const u of [Math.min(.04, f.length * .1), f.length / 2, f.length - Math.min(.04, f.length * .1)]) {
    const [x,,z] = f.at(u, .025);
    let h = part.base;
    for (const other of world.cands(x, z)) {
      if (other !== part && other.ref === part.ref && !other.duplicate &&
          other.base <= part.base + .025 && world.inside(other, x, z)) h = Math.max(h, world.roofAt(other, x, z));
    }
    coveredTo = Math.min(coveredTo, h);
  }
  return coveredTo;
}

function quad(acc, a, b, c, d, tint, normal = null) {
  if (!normal) {
    acc.tri(...a, ...b, ...c, tint);
    acc.tri(...a, ...c, ...d, tint);
    return;
  }
  for (const p of [a, b, c, a, c, d]) acc.v(...p, ...normal, tint);
}

function pane(acc, f, lo, hi, y0, y1, out, tint) {
  if (hi <= lo || y1 <= y0) return;
  const a = f.at(lo, out, y0), b = f.at(hi, out, y0);
  const c = f.at(hi, out, y1), d = f.at(lo, out, y1);
  const n = [f.nx, 0, f.nz];
  if (f.nz * f.tx - f.nx * f.tz > 0) quad(acc, a, b, c, d, tint, n);
  else quad(acc, b, a, d, c, tint, n);
}

function bar(acc, f, u, y, w, h, depth, out, tint) {
  const [x, , z] = f.at(u, out);
  addBox(acc, x, y, z, w, h, depth, f.angle, tint);
}

function band(acc, f, lo, hi, y, h, out, depth, tint) {
  if (hi > lo) bar(acc, f, (lo + hi) / 2, y, hi - lo, h, depth, out, tint);
}

function girder(acc, a, b, width, tint) {
  const axis = new THREE.Vector3().fromArray(b).sub(new THREE.Vector3().fromArray(a));
  const side = new THREE.Vector3(0, 1, 0).cross(axis).normalize().multiplyScalar(width / 2);
  const up = axis.clone().cross(side).normalize().multiplyScalar(width / 2);
  const base = [1, -1].flatMap((i) => [1, -1].map((j) => side.clone().multiplyScalar(i).addScaledVector(up, j)));
  const points = [a, b].flatMap((p) => base.map((n) => n.clone().add(new THREE.Vector3().fromArray(p)).toArray()));
  for (const [i, j] of [[0, 1], [1, 3], [3, 2], [2, 0]]) quad(acc, points[i], points[j], points[j + 4], points[i + 4], tint);
}

function mesh(group, acc, name, options = {}, material = null) {
  if (acc.empty) return;
  const result = new THREE.Mesh(acc.geometry(), material ?? new THREE.MeshStandardMaterial({ vertexColors: true, ...options }));
  result.name = name;
  result.castShadow = !options.transparent;
  result.receiveShadow = true;
  group.add(result);
}

function groupAt(world, name) {
  const group = new THREE.Group();
  group.name = name;
  world.group.add(group);
  return group;
}

function plate(acc, ring, bottom, top, tint, holes = []) {
  addFlatPoly(acc, ring, holes, top, tint);
  if (bottom >= 0.12) addFlatPoly(acc, ring, holes, bottom, tint, false);
  addWalls(acc, ring, bottom, top, tint, 1);
}

function rect(f, lo, hi, near, far) {
  return [[lo, near], [hi, near], [hi, far], [lo, far]].flatMap(([u, w]) => {
    const [x, , z] = f.at(u, w);
    return [x, z];
  });
}

const pavilionName = '55 Tina and Hamid Moghadam Building';
const tunnelName = '17 Wright Brothers Wind Tunnel';
const pavilionFrame = frame(213.0, -89.24, 241.17, -101.52);
const pavilionWidth = pavilionFrame.length;
const pavilionShell = rect(pavilionFrame, 0, pavilionWidth, -8.45, 0);
const pavilionBase = rect(pavilionFrame, 0.49, pavilionWidth - 0.49, -8.45, -0.51);
const pavilionConnection = rect(pavilionFrame, 3.96, pavilionWidth - 3.59, -10.72, -8.43);
const pavilionTop = 11.14;
const pavilionOverhangFloor = 3.92;
const pavilionTrees = [[2.35,4.2],[3.35,7.1],[8.60,3.65],[11.25,6.68],[16.72,3.61],[21.13,7.21],[27.94,3.76],[29.4,7.21]];
const tunnelFrame = frame(-113.08, -39.61, -98.69, -46.08, -1);
const tunnelWidth = tunnelFrame.length;
const tunnelDepth = 10.21, tunnelRearHeight = 6.58;
const tunnelColumns = 16, tunnelRows = 12;
const glassTunnel = rect(tunnelFrame, 0, tunnelWidth, -tunnelDepth, 0);
const tunnelRear = rect(tunnelFrame, 0.10, tunnelWidth - 0.10, -26.9, -tunnelDepth + 0.05);
const tunnelRoof = (u, v) => 8.02 + v * .107 + Math.max(0,
  Math.min(.34, u * .18, (tunnelWidth - u) * .18, -v * .19, (v + tunnelDepth) * .19));
function tunnelRoofAt(x, z) {
  const dx = x - tunnelFrame.ax, dz = z - tunnelFrame.az;
  const gapU = tunnelWidth / tunnelColumns, gapV = -tunnelDepth / tunnelRows;
  const u = THREE.MathUtils.clamp((dx * tunnelFrame.tx + dz * tunnelFrame.tz) / gapU, 0, tunnelColumns);
  const v = THREE.MathUtils.clamp((dx * tunnelFrame.nx + dz * tunnelFrame.nz) / gapV, 0, tunnelRows);
  const column = Math.min(tunnelColumns - 1, Math.floor(u)), row = Math.min(tunnelRows - 1, Math.floor(v));
  const a = u - column, b = v - row;
  const near = tunnelRoof(column * gapU, row * gapV);
  const far = tunnelRoof((column + 1) * gapU, (row + 1) * gapV);
  // Follow the same diagonal as the two triangles of each glazing panel.
  if (a >= b) {
    const side = tunnelRoof((column + 1) * gapU, row * gapV);
    return (1 - a) * near + (a - b) * side + b * far;
  }
  const side = tunnelRoof(column * gapU, (row + 1) * gapV);
  return (1 - b) * near + (b - a) * side + a * far;
}
const equipmentRing = [-117.54,-61.58, -111.81,-64.24, -107.97,-62.89, -104.94,-55.97, -112.79,-53.47];
const tunnelParts = new Map([
  [-92.9, ['control', 6.59]],
  [-125.3, ['acoustic', 9.56]],
  [-123.2, ['north', 9.67]],
  [-110.7, ['service', 7.98]],
]);

function record(p, h, m, ref, n, audit) {
  return { p, h, m, ref, n, part: 1, audit };
}

const whitakerName = '56 Whitaker Building';
const kochName = '68 Koch Biology Building';
// Roof outline and height from the 2025 orthophoto and USGS survey. The
// connector's four floors meet the paved court at grade.
const whitakerConnector = [221.70,-132.97, 234.19,-138.35, 235.65,-134.98, 223.16,-129.60];
const whitakerConnectorHeight = 15.60;
const kochBridge = [289.27,-169.30, 292.48,-169.15, 293.25,-152.45, 290.08,-152.53];
const kochPenthouse = [281.45,-173.38, 289.87,-170.78, 300.62,-275.03, 292.55,-277.67];
const whitakerRoofTiers = [
  [33.25, [219.59,-128.50, 218.31,-131.47, 173.78,-111.59, 171.37,-116.96, 157.76,-110.70, 162.01,-102.41]],
  [33.375, [222.32,-128.43, 222.10,-128.91, 162.25,-101.94, 162.49,-101.48]],
  [33.375, [223.70,-125.40, 223.48,-125.88, 163.77,-98.98, 164.01,-98.51]],
  [33.875, [222.60,-127.83, 222.32,-128.43, 162.49,-101.48, 162.79,-100.88]],
  [33.875, [223.48,-125.88, 223.20,-126.49, 163.47,-99.57, 163.77,-98.98]],
  [34.125, [219.70,-128.23, 222.36,-129.43, 218.31,-138.46, 215.82,-137.29]],
  [34.125, [162.79,-100.88, 163.47,-99.57, 223.20,-126.49, 222.60,-127.83]],
];

const instituteName = '76 David H. Koch Institute for Integrative Cancer Research';
// Cambridge 3D survey CAM_RJUDY-YX4FC-TW67Z, checked against 2025 MassGIS aerial imagery.
const instituteVolumes = [
  ['institute-gallery', 0, 3.75, [287.34,-305.79,289.57,-305.57,290.1,-310.73,287.87,-310.96]],
  ['institute-gallery', 0, 4.375, [220.9,-317.82,221.12,-319.88,244.13,-317.52,243.92,-315.46,287.08,-311.04,287.33,-313.46,243.46,-317.95,243.52,-318.57,222.84,-320.69,222.78,-320.16,198.06,-322.69,197.8,-320.18]],
  ['institute-gallery', 0, 4.375, [194.14,-315.34,196.43,-315.1,196.96,-320.27,194.67,-320.5]],
  ['institute-east', 0, 31.5, [285.77,-298.36,283.69,-298.58,266.65,-272.88,262.16,-273.34,261.98,-271.66,267.68,-271.08]],
  ['institute-north', 0, 32.25, [196.43,-315.1,287.34,-305.79,287.87,-310.96,243.92,-315.46,244.13,-317.52,221.12,-319.88,220.9,-317.82,196.96,-320.27]],
  ['institute-cap', 32.25, 34.25, [284.93,-306.04,285.37,-310.31,199.36,-319.11,198.92,-314.85]],
  ['institute-court', 0, 35.375, [201.47,-277.01,201.36,-275.97,264.99,-269.46,265.1,-270.5,261.9,-270.83,262.08,-272.6,246.26,-274.22,246.17,-273.42,211.08,-277.01,211.17,-277.81,204.8,-278.46,204.61,-276.69]],
  ['institute-core', 0, 38.875, [191.9,-307.83,199.14,-307.09,196.68,-283.16,205.7,-282.24,205.82,-283.46,208.76,-283.16,208.24,-278.11,211.17,-277.81,211.08,-277.01,246.17,-273.42,246.26,-274.22,262.08,-272.6,262.16,-273.34,266.65,-272.88,283.69,-298.58,294.49,-297.47,291.76,-304.38,189.27,-314.87]],
  ['institute-cap', 38.875, 39.875, [205.19,-282.29,204.8,-278.46,211.17,-277.81,211.08,-277.01,246.17,-273.42,246.26,-274.22,262.08,-272.6,262.16,-273.34,245.64,-275.03,245.56,-274.29,211.94,-277.73,212.02,-278.47,208.66,-278.82,209.1,-283.12,208.76,-283.16,208.32,-278.85,205.38,-279.15,205.82,-283.46,207.74,-283.26,207.82,-284.01,205.5,-284.25,205.34,-282.69,197.09,-283.53,199.57,-307.53,192.22,-308.29,189.78,-314.82,189.27,-314.87,191.9,-307.83,199.14,-307.09,196.68,-283.16]],
  ['institute-cap', 38.875, 39.875, [266.65,-272.88,283.69,-298.58,294.49,-297.47,291.76,-304.38,291.3,-304.43,293.96,-297.96,283.5,-299.03,266.47,-273.35,261.78,-273.83,262.16,-273.34]],
  ['institute-cap', 38.875, 41.625, [203.07,-313.46,203.09,-313.66,280.72,-305.71,280.6,-305.52,292.47,-304.31,292.03,-305.31,188.15,-315.95,188.62,-314.94]],
  ['institute-roof', 38.875, 43.375, [200.26,-286.22,207.97,-285.43,207.74,-283.26,264.52,-277.45,274.48,-292.5,272.74,-293.65,280.72,-305.71,203.09,-313.66]],
  ['institute-roof', 43.375, 44.625, [226.08,-287.07,233.71,-286.29,233.84,-287.59,226.21,-288.37]],
  ['institute-plant', 43.375, 47.625, [227.43,-284.64,227.63,-284.35,228.27,-284.08,229.12,-284.63,229.13,-285.33,228.63,-285.83,227.93,-285.83,227.43,-285.34]],
  ['institute-plant', 43.375, 47.625, [229.94,-284.64,230.54,-283.73,231.3,-283.73,231.92,-284.64,231.31,-285.55,230.55,-285.55]],
  ['institute-plant', 43.375, 47.75, [204.45,-309.68,203.51,-309.06,203.51,-308.29,204.05,-307.74,204.83,-307.73,205.38,-308.28,205.38,-309.05]],
  ['institute-plant', 43.375, 47.75, [210.93,-307.01,211.8,-306.65,212.67,-307.0,212.94,-308.34,212.28,-309.0,211.34,-309.01,210.67,-308.35]],
  ['institute-plant', 43.375, 47.75, [203.25,-306.02,203.53,-305.35,204.2,-305.07,204.88,-305.34,205.16,-306.01,204.89,-306.69,204.21,-306.97]],
  ['institute-plant', 43.375, 47.75, [214.67,-308.37,214.41,-307.09,215.49,-306.37,216.32,-306.7,216.67,-307.53,216.33,-308.36,215.05,-308.62]],
  ['institute-plant', 43.375, 47.75, [216.87,-307.27,216.96,-306.79,218.11,-306.02,219.27,-306.78,219.27,-307.74,218.6,-308.41,217.64,-308.42]],
  ['institute-plant', 43.375, 47.75, [221.39,-305.75,222.3,-305.74,222.94,-306.38,222.94,-307.28,222.31,-307.93,221.4,-307.93,220.75,-307.29,220.75,-306.39]],
  ['institute-plant', 43.375, 47.75, [229.36,-306.52,229.36,-305.61,229.99,-304.97,231.28,-305.22,231.63,-306.05,231.29,-306.89,230.46,-307.24]],
  ['institute-plant', 43.375, 47.75, [233.11,-304.54,233.94,-304.88,234.29,-305.71,233.95,-306.54,233.12,-306.88,232.03,-306.17,231.94,-305.72,232.28,-304.89]],
];

export function prepareCentralCampusAudit(data) {
  if (data.B.some((p) => p.audit === 'pavilion-base' || p.audit === 'institute-core')) return;
  const added = [];
  // The mapped path across Killian Court runs under the three
  // projecting Building 10 steps. Follow their foot, keeping the central spur.
  for (const route of data.R ?? []) {
    if (route.k !== 'footway') continue;
    const p = route.p;
    if (p[0] === 105.7 && p[1] === 82.3 && p[22] === -18.5 && p[24] === 25.5) {
      p.splice(24, 2, -8.0,33.7, 1.0,33.2, 26.9,21.95, 51.8,10.55, 59.0,3.86);
    } else if (p[0] === 25.5 && p[1] === 18.8 && p[2] === 24.2 && p[3] === 16) {
      p.splice(0, 2, 26.9,21.95);
    }
  }
  const approach = data.R?.find(({ k, p }) => k === 'footway' && p.length === 4 &&
    p[0] === 225.1 && p[1] === -131.5 && p[2] === 232.7 && p[3] === -115.6);
  if (approach) approach.p = [226.27,-128.86, ...approach.p.slice(2)];
  if (data.B.some(({ref}) => ref === '76')) {
    data.B = data.B.filter(({ref}) => ref !== '76');
    for (const [role,m,h,ring] of instituteVolumes) added.push(record(ring,h,m,'76',instituteName,role));
  }
  const bridges = (p, lower, upper, ref, name, style) => {
    const bottom = record(p, lower, lower - 0.54, ref, name, style + '-deck');
    added.push(record(p, upper, upper - 0.51, ref, name, style + '-roof'));
    return bottom;
  };
  data.B = data.B.map((p) => {
    if (p.ref === '55') {
      added.push(
        record(pavilionShell, pavilionTop, pavilionOverhangFloor, '55', pavilionName, 'pavilion-glass'),
        record(pavilionConnection, pavilionTop - 0.35, 0, '55', pavilionName, 'pavilion-connector'),
      );
      return record(pavilionBase, pavilionOverhangFloor, 0, '55', pavilionName, 'pavilion-base');
    }
    if (p.ref === '17') {
      if (p.p[0] === -104.7) {
        added.push(
          record(glassTunnel, 8.24, 0, '17', tunnelName, 'tunnel-hip'),
          record(equipmentRing, 11.79, tunnelRearHeight, '17', tunnelName, 'tunnel-penthouse'),
        );
        return { ...p, p: tunnelRear, h: tunnelRearHeight, audit: 'tunnel-body' };
      }
      if (tunnelParts.has(p.p[0])) {
        const [audit, h] = tunnelParts.get(p.p[0]);
        return { ...p, h, audit };
      }
    }
    if (p.ref === '56' && !p.m) {
      for (const [h, ring] of whitakerRoofTiers) added.push(record(ring, h, 31.75, '56', whitakerName, 'whitaker-roof'));
      return { ...p, h: 31.75, audit: 'whitaker' };
    }
    if (p.ref === '56') return { ...p, h: 36.50, m: 31.75, audit: 'whitaker-penthouse' };
    if (p.ref === '66' && p.p[0] === 221.9 && p.p[1] === -133.9) {
      return record(whitakerConnector, whitakerConnectorHeight, 0, '56', whitakerName, 'whitaker-connector');
    }
    if (!p.ref && p.p[0] === 224.8 && p.p[1] === -329.4) {
      return record(p.p,2.68,2.16,'76',instituteName,'institute-shelter');
    }
    if (p.k === 'roof' && p.p[0] === 227.9 && p.p[1] === -272.4) {
      // North Court's entrance hood is an aluminum extension of the first-floor soffit.
      return { ...p, ...record([227.98,-273.2,227.6,-269.5,235.7,-268.6,236.08,-272.4],
        4.625,4.125,'76',instituteName,'institute-court-hood') };
    }
    if (p.ref === '68') {
      added.push(
        record(kochPenthouse, 32.875, 26, '68', kochName, 'koch-penthouse'),
        bridges(kochBridge, 10.87, 15.33, '68', kochName, 'koch-link'),
      );
      return { ...p, h: 26, audit: 'koch' };
    }
    return p;
  });
  data.B.push(...added);
}

function glassStrip(glass, trim, f, lo, hi, y0, y1, bay, out, tint, mullion = metal) {
  lo = Math.max(lo,0.035);
  hi = Math.min(hi,f.length - 0.035);
  if (hi - lo < 0.30 || y1 - y0 < 0.34) return;
  const count = Math.max(1, Math.round((hi - lo) / bay));
  const step = (hi - lo) / count;
  for (let i = 0; i < count; i++) {
    const a = lo + i * step, b = a + step;
    pane(glass, f, a + 0.022, b - 0.022, y0 + 0.02, y1 - 0.02, out, tint.clone().multiplyScalar(0.88 + 0.15 * hash1(f.ax + f.az * 0.71 + a * 2.7 + y0)));
    bar(trim, f, a, (y0 + y1) / 2, 0.045, y1 - y0, 0.074, out, mullion);
  }
  bar(trim, f, hi, (y0 + y1) / 2, 0.045, y1 - y0, 0.074, out, mullion);
  for (const h of [y0, y1]) band(trim, f, lo, hi, h, 0.063, out, 0.08, mullion);
}

function pavilionLowerFacade(panel, trim, glazing, f, front, isEnd) {
  const l = f.length;
  const wood = color(isEnd || front ? '#a37550' : '#8b7e69');
  const bottom = .17, top = pavilionOverhangFloor + .015;
  const clad = (start, end) => {
    // Tile the wall face, including the shallow-looking seams, on a single plane.
    const joint = wood.clone().multiplyScalar(.82);
    const jointWidth = .024;
    const rows = Math.ceil((top - bottom) / .40);
    const columns = Math.max(1, Math.round((end - start) / 2.12));
    for (let row = 0; row < rows; row++) {
      const y0 = THREE.MathUtils.lerp(bottom, top, row / rows);
      const y1 = THREE.MathUtils.lerp(bottom, top, (row + 1) / rows);
      const y2 = y0 + (row ? jointWidth : 0);
      if (row) pane(panel, f, start, end, y0, y2, 0, joint);
      for (let column = 0; column < columns; column++) {
        const a = THREE.MathUtils.lerp(start, end, column / columns);
        const b = THREE.MathUtils.lerp(start, end, (column + 1) / columns);
        const left = a + (column ? jointWidth : 0);
        const tone = wood.clone().multiplyScalar(.93 + .12 * hash1(row * 13.2 + column + f.ax));
        if (column) pane(panel, f, a, left, y2, y1, 0, joint);
        pane(panel, f, left, b, y2, y1, 0, tone);
      }
    }
  };
  if (!front) {
    clad(0, l);
    return;
  }
  const lowerStart = .72, lowerEnd = l - 3.87;
  clad(0, lowerStart);
  clad(lowerEnd, l);
  const sill = .19, head = pavilionOverhangFloor - .09;
  pane(panel, f, lowerStart, lowerEnd, bottom, sill, 0, metal);
  pane(panel, f, lowerStart, lowerEnd, head, top, 0, metal);
  glassStrip(glazing, trim, f, lowerStart, lowerEnd, sill, head, 1.64, .004, color('#527374'));
  for (const [a, b] of [[8.44,10.52],[18.87,20.84]]) {
    band(trim, f, a, b, 2.4, .07, .07, .12, metal);
    for (const u of [a, (a + b) / 2, b]) bar(trim, f, u, 1.28, .085, 2.32, .096, .09, metal);
    for (const u of [a + .88, b - .88]) bar(trim, f, u, 1.06, .035, .36, .045, .16, silver);
  }
}

function pavilionFacade(panel, trim, shingles, f, front) {
  const l = f.length;
  const innerGlass = color('#466568');
  const high = pavilionTop - 0.35;
  const dry = color('#9e724d');
  const upperWidth = front ? 1.55 : 1.18;
  const bays = Math.max(1, Math.round(l / upperWidth));
  const width = (l - 0.18) / bays;
  for (let i = 0; i < bays; i++) {
    const a = 0.09 + width * i, b = a + width;
    const c = front && ((i >= 3 && i <= 5) || (i >= 12 && i <= 14)) ? innerGlass : dry;
    pane(panel, f, a + 0.017, b - 0.017, pavilionOverhangFloor, high, -0.21, c.clone().multiplyScalar(0.91 + 0.14 * hash1(f.az * 6 + i)));
    for (let row = 0; row < 11; row++) {
      const bottom = pavilionOverhangFloor + 0.08 + (high - pavilionOverhangFloor - 0.13) * row / 11;
      const top = pavilionOverhangFloor + 0.06 + (high - pavilionOverhangFloor - 0.13) * (row + 1) / 11;
      const sky = color('#7ba3ba').lerp(color('#c2d3d6'), 0.28 + 0.49 * row / 11);
      const tint = sky.multiplyScalar(0.87 + 0.23 * hash1(row * 4.2 + i + f.ax));
      pane(shingles, f, a + 0.019, b - 0.020, bottom, top, 0.042, tint);
      band(trim, f, a + 0.013, b - 0.013, bottom, 0.016, 0.047, 0.03, color('#8da9af'));
      bar(trim, f, a + 0.03, bottom + 0.07, 0.060, 0.072, 0.28, -0.06, silver);
      if (i === bays - 1) bar(trim, f, b - 0.03, bottom + 0.07, 0.060, 0.072, 0.28, -0.06, silver);
    }
  }
  for (const h of [pavilionOverhangFloor, high]) band(trim, f, 0, l, h, 0.13, 0.015, 0.24, silver);
}

function buildPavilionGrove(world, root) {
  const branches = new Acc(), leaves = new Acc(true);
  const winter = world.season === 'winter';
  const autumn = world.season === 'fall';
  for (let i = 0; i < pavilionTrees.length; i++) {
    const [u,v] = pavilionTrees[i], [x, , z] = pavilionFrame.at(u,v);
    const h = 4.65 + 1.45 * hash1(i * 7.1), lean = 0.26 * (hash1(i + 9.4) - 0.5);
    const bark = color('#776a53').multiplyScalar(0.84 + 0.22 * hash1(i + 2.1));
    girder(branches, [x,0.14,z],[x + lean + 0.045,h - 0.33,z + 0.045],0.117,bark);
    (world.extraColliders ??= []).push({x,z,base:0.14,top:h,r:0.080});
    for (let branch = 0; branch < 11; branch++) {
      const angle = Math.PI * 2 * hash1(i * 18 + branch * 2.44);
      const spread = 0.63 + 0.92 * hash1(i + branch * 7.45);
      const trunkY = h * (0.45 + 0.28 * hash1(i * 14 + branch * 5.91));
      const end = [x + Math.cos(angle) * spread,trunkY + 0.63 + 1.32 * hash1(branch + i * 2.2),z + Math.sin(angle) * spread];
      girder(branches, [x + lean / 2,trunkY,z + 0.022],end,0.032,bark);
      if (winter) continue;
      for (let leaf = 0; leaf < 9; leaf++) {
        const seed = i * 29.3 + branch * 17.47 + leaf;
        const ex = end[0] + (hash1(seed * 2.87) - 0.5) * 1.23;
        const ey = end[1] + (hash1(seed * 7.76) - 0.5) * 1.03;
        const ez = end[2] + (hash1(seed * 6.27) - 0.5) * 1.23;
        const rot = hash1(seed) * Math.PI * 2, size = 0.22 + 0.18 * hash1(seed * 8.3);
        const tx = Math.cos(rot), tz = Math.sin(rot), slant = (hash1(seed * 11.5) - 0.5) * size * 0.72;
        const tint = color(autumn ? '#9a8544' : '#769b51').lerp(color(autumn ? '#b27e43' : '#57733d'), hash1(seed * 9.2));
        const ps = [[ex - tx * size,ey - size,ez - tz * size,0,0],[ex + tx * size,ey - size - slant,ez + tz * size,1,0],
          [ex + tx * size,ey + size,ez + tz * size,1,1],[ex - tx * size,ey + size + slant,ez - tz * size,0,1]];
        for (const j of [0,1,2,0,2,3]) {
          const [px,py,pz,s,t] = ps[j];
          leaves.v(px,py,pz,-tz,0,tx,tint,s,t);
        }
      }
    }
  }
  mesh(root, branches, 'Newly planted grove tree trunks', { roughness: 0.97, side: THREE.DoubleSide });
  if (!leaves.empty && typeof document !== 'undefined') {
    const texture = makeLeafTexture();
    mesh(root, leaves, 'Light deciduous canopy', { map: texture, side: THREE.DoubleSide, alphaTest: 0.48, roughness: 0.94 });
  }
}

function modelPavilion(world) {
  if (!world.byRef.get('55')?.parts.some((b) => world.data.B[b.i]?.audit === 'pavilion-base')) return;
  const root = groupAt(world, '55 Moghadam Pavilion');
  buildPavilionGrove(world, root);
  const structure = new Acc(), trim = new Acc(), glass = new Acc(), outerGlass = new Acc();
  const court = new Acc(true, 3.2), plant = new Acc(true, 5);
  const faces = faceList(pavilionShell);
  faces.forEach((f, i) => pavilionFacade(structure, trim, outerGlass, f, i === 2));
  faceList(pavilionBase).forEach((f, i) => pavilionLowerFacade(structure, trim, glass, f, i === 2, i === 1 || i === 3));
  plate(structure, pavilionBase, 0, 0.17, concrete);
  const veilBacking = rect(pavilionFrame, .26, pavilionWidth - .26, -8.19, -.26);
  addWalls(structure, veilBacking, pavilionOverhangFloor, pavilionTop - .35, color('#8d745f'), 1);
  addFlatPoly(structure, pavilionShell, null, pavilionOverhangFloor, metal, false);
  plate(structure, pavilionShell, pavilionTop - 0.35, pavilionTop, roof);
  plate(structure, pavilionConnection, 0.12, pavilionTop - 0.35, color('#727b78'));
  plate(structure, rect(pavilionFrame, 0.18, pavilionWidth - 0.18, -8.26, -7.89), 3.93, pavilionTop, concrete);
  const rim = offsetRing(pavilionShell, -0.30);
  addFlatPoly(structure, pavilionShell, [rim], pavilionTop + 0.22, silver);
  addWalls(structure, pavilionShell, pavilionTop, pavilionTop + 0.22, silver, 1);
  addWalls(structure, rim, pavilionTop, pavilionTop + 0.22, silver, -1);

  for (const [a,b,v,w] of [[0.77,29.96,-1.65,-0.58],[0.77,29.96,-7.45,-6.44],
    [0.77,6.72,-5.92,-2.11],[7.44,13.61,-5.92,-2.11],[14.38,22.72,-5.92,-2.11],[25.65,29.96,-5.92,-2.11]]) {
    addFlatPoly(plant, rect(pavilionFrame, a,b,v,w), null, pavilionTop + 0.035, color('#81915b'), true,
      (x,z) => color('#8a9659').lerp(color('#667949'), hash1(x * 32.12 + z * 7.13)));
  }
  glassStrip(glass, trim, pavilionFrame, 4.34, pavilionWidth - 3.88, 10.85, 11.12, 1.54, -9.01, color('#7c9aa3'), silver);
  for (const u of [3.8,9.5,15.18,20.88,26.51]) {
    bar(trim, pavilionFrame, u, 2.18, 0.21, 4.0, 0.30, -2.12, metal);
  }
  // The low side of the photographed atrium has a continuous gallery against the tower.
  plate(structure, rect(pavilionFrame, 0.58,29.97,-7.98,-4.57), 4.10, 4.32, color('#c8c4b7'));
  for (let stair = 0; stair < 13; stair++) {
    const h = 0.39 + stair * 0.304;
    bar(structure, pavilionFrame, 13.75, h / 2, 3.15, h, 0.31, -1.11 - stair * 0.302, color('#a6764d'));
  }
  const courtEdge = rect(pavilionFrame, -0.45, pavilionWidth + 0.45, 0.32, 10.44);
  addFlatPoly(court, courtEdge, null, 0.082, concrete);
  for (const [a,b] of [[0.22,4.65],[6.75,12.88],[15.13,23.93],[26.13,30.46]]) {
    const plot = rect(pavilionFrame, a,b, 1.66,9.04);
    const lip = offsetRing(plot, -0.085);
    addFlatPoly(court, plot, null, 0.101, color('#65523f'));
    addFlatPoly(plant, lip, null, 0.117, color('#788c52'), true,
      (x,z) => color('#758552').lerp(color('#5c5133'), hash1(x * 3.12 + z * 7.13)));
    addWalls(trim, plot, 0.08, 0.17, color('#654b34'), 1);
  }
  for (const u of [1.95,8.03,15.87,22.23,28.45]) bar(structure, pavilionFrame, u, 0.31, 1.5, 0.47, 0.51, 9.86, granite);
  mesh(root, structure, 'Pavilion roof, oak panel backing and atrium', { roughness: 0.84 });
  mesh(root, trim, 'Brackets, metal frames and interior columns', { roughness: 0.57, metalness: 0.2 });
  mesh(root, glass, 'Clear atrium glazing', { roughness: 0.24, transparent: true, opacity: 0.31, depthWrite: false, side: THREE.DoubleSide });
  mesh(root, outerGlass, 'Stand-off glass panels', { roughness: 0.21, metalness: 0.16, transparent: true, opacity: 0.53, depthWrite: false, side: THREE.DoubleSide });
  mesh(root, court, 'Grove paving', { roughness: 0.96, map: world.groundTex?.concrete?.map ?? null, polygonOffset: true, polygonOffsetFactor: -2 });
  mesh(root, plant, 'Roof and grove planting', { roughness: 1, map: world.groundTex?.grass?.map ?? null });
}

function sign(group, value, f, u, y, width, height, tint, out = 0.085) {
  if (typeof document === 'undefined') return;
  const texture = textTexture(value, { w: Math.max(768, Math.ceil(value.length * 43)), h: 100, font: '700 57px Arial, sans-serif', color: tint });
  const result = new THREE.Mesh(new THREE.PlaneGeometry(width,height), new THREE.MeshStandardMaterial({ map: texture, transparent: true, alphaTest: 0.42, roughness: 0.85 }));
  result.position.set(...f.at(u,out,y));
  result.rotation.y = Math.atan2(f.nx, f.nz);
  group.add(result);
}

function modelTunnel(world) {
  const parts = world.byRef.get('17')?.parts.filter((b) => world.data.B[b.i]?.audit);
  if (!parts?.length) return;
  const root = groupAt(world, '17 Wright Brothers Wind Tunnel');
  const structure = new Acc(), trim = new Acc(), masonry = new Acc(true), glass = new Acc();
  const charcoal = color('#333e45'), dawn = color('#4c6875'), aluminum = color('#6c7e86');
  const brick = color('#bd9e6a'), lintel = color('#73716c');
  const glazingBaseTop = 6.91;
  const roofPart = parts.find((b) => world.data.B[b.i].audit === 'tunnel-hip');
  if (roofPart) roofPart.roofHeight = tunnelRoofAt;
  const southGlass = faceList(glassTunnel);
  for (const f of southGlass) {
    const lo = 0.05, hi = f.length - 0.05;
    const glazingTop = f.nz > .7 ? tunnelRoof(0, 0) : f.nz < -.7 ? tunnelRoof(0, -tunnelDepth) : glazingBaseTop;
    glassStrip(glass, trim, f, lo, hi, 0.37, glazingTop, 0.82, -0.018, dawn, charcoal);
    for (const y of [0.55, 1.68, 2.78, 3.87, 4.96, 6.18]) band(trim, f, lo, hi, y, 0.094, 0.028, 0.076, charcoal);
    if (f.nz > 0.7) {
      for (const [y,h] of [[2.33,0.62],[5.17,0.78],[7.0,0.23]]) band(trim, f, lo, hi, y, h, 0.047, 0.047, color('#48575e'));
      for (let i = 0; i < 17; i++) bar(trim, f, f.length * (i + 0.5) / 17, 4.10, 0.058, 7.22, 0.106, 0.077, charcoal);
    }
    band(structure, f, lo, hi, 0.20, 0.38, 0.009, 0.16, concrete);
  }
  for (let side = 0; side < 2; side++) {
    const u = side === 0 ? 0 : tunnelWidth;
    for (let i = 0; i < tunnelRows; i++) {
      const v0 = -i * tunnelDepth / tunnelRows, v1 = -(i + 1) * tunnelDepth / tunnelRows;
      const a = tunnelFrame.at(u,v0,glazingBaseTop), b = tunnelFrame.at(u,v1,glazingBaseTop);
      const c = tunnelFrame.at(u,v1,tunnelRoof(u,v1)), d = tunnelFrame.at(u,v0,tunnelRoof(u,v0));
      quad(glass, a,b,c,d, dawn);
    }
  }
  for (let iu = 0; iu < tunnelColumns; iu++) for (let iv = 0; iv < tunnelRows; iv++) {
    const u0 = iu * tunnelWidth / tunnelColumns, u1 = (iu + 1) * tunnelWidth / tunnelColumns;
    const v0 = -iv * tunnelDepth / tunnelRows, v1 = -(iv + 1) * tunnelDepth / tunnelRows;
    const a = tunnelFrame.at(u0,v0,tunnelRoof(u0,v0)), b = tunnelFrame.at(u1,v0,tunnelRoof(u1,v0));
    const c = tunnelFrame.at(u1,v1,tunnelRoof(u1,v1)), d = tunnelFrame.at(u0,v1,tunnelRoof(u0,v1));
    quad(glass, a,b,c,d, dawn.clone().multiplyScalar(0.89 + 0.22 * hash1(iu * 12.71 + iv)));
    girder(trim, a,b,0.062,aluminum);
    girder(trim, a,d,0.049,aluminum);
    if (iu === tunnelColumns - 1) girder(trim, b,c,0.049,aluminum);
    if (iv === tunnelRows - 1) girder(trim, d,c,0.062,aluminum);
  }
  for (const [u,v,toU,toV] of [[0,0,3.1,-2.43],[tunnelWidth,0,tunnelWidth-3.1,-2.43],
    [0,-tunnelDepth,3.1,-7.78],[tunnelWidth,-tunnelDepth,tunnelWidth-3.1,-7.78]]) {
    girder(trim,tunnelFrame.at(u,v,tunnelRoof(u,v) + 0.05),tunnelFrame.at(toU,toV,tunnelRoof(toU,toV) + 0.05),0.14,aluminum);
  }

  for (const b of parts) {
    const type = world.data.B[b.i].audit;
    if (type === 'tunnel-hip') continue;
    if (type === 'tunnel-body') {
      // The front hip roof covers the south segment of this polyline. The rear
      // tray continues below the exposed cooling and equipment block.
      plate(structure, b.ring, 0, b.top, color('#687674'));
      for (let i = 0; i < 16; i++) {
        bar(trim, tunnelFrame, 1.15 + (tunnelWidth - 1.9) * i / 16, 6.71, 0.079, 0.23, 4.45, -12.62, aluminum);
      }
      continue;
    }
    const cap = type === 'north' ? color('#858b8a') : roof;
    const faces = faceList(b.ring);
    addFlatPoly(structure, b.ring, null, b.top, cap);
    for (const f of faces) {
      if (f.length < 0.20) continue;
      const lo = 0.06, hi = f.length - 0.06;
      const angle = f.angle;
      const tint = type === 'control' ? brick : type === 'acoustic' ? charcoal : type === 'tunnel-penthouse' ? color('#c8ccca') : color('#868c89');
      const sharedTop = sharedWallTop(world, b, f);
      if (sharedTop >= b.top - .005) continue;
      if (type !== 'control') pane(structure, f, 0, f.length, sharedTop, b.top, 0, tint);
      band(trim, f, lo, hi, b.top + 0.10, 0.15, 0.005, 0.27, lintel);
      if (type === 'tunnel-penthouse' || type === 'acoustic') {
        const step = type === 'acoustic' ? 0.80 : 0.34;
        for (let x = lo + 0.22; x < hi; x += step) bar(trim, f, x, (b.top + b.base) / 2, 0.049, b.top - b.base - 0.20, type === 'acoustic' ? 0.25 : 0.058, 0.07, type === 'acoustic' ? color('#525a5d') : silver);
        if (type === 'acoustic') for (const y of [0.51,2.22,3.92,5.57]) band(trim, f, lo, hi, y, 0.13, 0.075, 0.16, color('#4e5556'));
      }
      if (type !== 'control') continue;
      const openings = [];
      if (f.nz > 0.6 && f.length >= 4.55 && f.length < 8.5) {
        const center = f.length / 2;
        if (facadeOpeningClear(world,b,f.at,center - 2.12,center + 2.12,0.18,5.06,0.14)) {
          openings.push([center - 2.12,center + 2.12,0.18,5.06,2.47]);
          const [x, , z] = f.at(center, 0.42);
          addBox(structure, x, 0.085, z, 4.43, 0.17, 0.50, angle, concrete);
          sign(root, 'WRIGHT BROTHERS WIND TUNNEL', f, center, 5.79, Math.min(f.length - 0.28,5.72), 0.34, '#392a1d');
          sign(root, 'A GIFT FROM THE BOEING COMPANY', f, center, 5.40, Math.min(f.length - 0.28,5.15), 0.23, '#3e2f25');
        }
      } else if (f.length > 5.3) {
        const count = Math.max(1, Math.round(hi / 2.56));
        for (let k = 0; k < count; k++) {
          const u = f.length * (k + 0.5) / count;
          if (facadeOpeningClear(world,b,f.at,u - 0.72,u + 0.72,0.49,5.40,0.14)) {
            openings.push([u - 0.72,u + 0.72,0.49,5.40,3.31]);
          }
        }
      }
      const brickRect = (left,right,bottom,top) => {
        if (right-left < 0.025 || top-bottom < 0.025) return;
        const ring = rect(f,left,right,-0.017,0);
        addWalls(masonry,ring,bottom,top,tint,1,0,1,1);
      };
      let edge = 0;
      for (const [left,right,bottom,top,crossbar] of openings) {
        brickRect(edge,left,b.base,b.top);
        brickRect(left,right,b.base,bottom);
        brickRect(left,right,top,b.top);
        glassStrip(glass,trim,f,left + 0.024,right - 0.024,bottom + 0.035,top - 0.035,0.90,-0.14,color('#2b3c3b'),charcoal);
        band(trim,f,left,right,crossbar,0.085,-0.105,0.074,charcoal);
        const outer = [[left,bottom],[right,bottom],[right,top],[left,top]];
        for (let i = 0; i < 4; i++) {
          const [u,y] = outer[i], [v,h] = outer[(i+1)%4];
          quad(structure,f.at(u,0,y),f.at(v,0,h),f.at(v,-0.14,h),f.at(u,-0.14,y),tint.clone().multiplyScalar(0.79));
        }
        edge = right;
      }
      brickRect(edge,f.length,b.base,b.top);
    }
  }
  mesh(root, structure, 'Control and equipment roof structure', { roughness: 0.89, side: THREE.DoubleSide });
  mesh(root, masonry, 'Original buff-brick control building', {}, campusBrickMaterial());
  mesh(root, trim, 'Tunnel roof framing and black window sashes', { roughness: 0.63, metalness: 0.24, side: THREE.DoubleSide });
  mesh(root, glass, 'Blue gridded tunnel glazing', { roughness: 0.43, metalness: 0.12, side: THREE.DoubleSide });
}

export function buildCentralCampusAudit(world) {
  modelPavilion(world);
  modelTunnel(world);
  modelWhitaker(world);
  modelKoch(world);
  modelInstitute(world);
}

function elevatedLink(world, structure, trim, glass, ring, floor, top, sill) {
  plate(structure, ring, floor - 0.54, floor, sill);
  plate(structure, ring, top - 0.51, top, roof);
  for (const f of faceList(ring)) {
    if (f.length < 6) continue;
    glassStrip(glass, trim, f, 0.11, f.length - 0.11, floor + 0.10, top - 0.58, 1.53, -0.033, color('#658489'), metal);
    band(trim, f, 0, f.length, floor + 0.34, 0.17, 0.022, 0.14, sill);
    band(trim, f, 0, f.length, floor + 1.44, 0.06, 0.02, 0.09, silver);
    const a = f.at(0), b = f.at(f.length);
    world.addRail(a[0], a[2], b[0], b[2], floor, top - 0.51, 0.18);
  }
}

function modelWhitakerConnector(structure, trim, glass, part) {
  const castConcrete = color('#b4ad9b');
  const visionGlass = color('#628084');
  const openings = [[0.62,3.29],[4.21,7.18],[8.09,11.06],[11.96,14.55]];
  addFlatPoly(structure, part.ring, null, part.top, color('#8b8d86'));
  for (const f of faceList(part.ring)) {
    if (f.length < 6) {
      pane(structure, f, 0, f.length, 0, part.top, 0, castConcrete);
      continue;
    }
    const left = 1.88, right = f.length - 1.83, recess = -0.23;
    pane(structure, f, 0, left, 0, part.top, 0, castConcrete);
    pane(structure, f, right, f.length, 0, part.top, 0, castConcrete);
    let bandTop = 0;
    for (const [sill, head] of openings) {
      pane(structure, f, left, right, bandTop, sill, 0, castConcrete);
      const corners = [[left,sill],[right,sill],[right,head],[left,head]];
      for (let i = 0; i < corners.length; i++) {
        const [u, y] = corners[i], [v, h] = corners[(i + 1) % corners.length];
        quad(structure, f.at(u,recess,y), f.at(v,recess,h), f.at(v,0,h), f.at(u,0,y), castConcrete);
      }
      pane(glass, f, left, right, sill, head, recess - 0.05, color('#242e30'));
      glassStrip(glass, trim, f, left, right, sill, head, 1.55, recess, visionGlass, metal);
      band(trim, f, left, right, sill + 0.034, 0.068, -0.085, 0.24, castConcrete);
      bandTop = head;
    }
    pane(structure, f, left, right, bandTop, part.top, 0, castConcrete);
  }
}

function modelWhitakerCourt(world, root, trim) {
  const paving = new Acc(true, 2.65);
  const apron = [221.44,-132.59, 235.09,-134.82, 237.98,-136.14, 242.17,-126.76,
    241.50,-120.43, 243.40,-115.70, 232.60,-110.90, 228.00,-117.90, 225.13,-124.42, 222.90,-129.35];
  addFlatPoly(paving, apron, null, 0.088, color('#c0c4c4'));
  world.site?.add(apron, 0.088, 'deck');
  const { map, normalMap } = world.groundTex.pavers ?? {};
  const material = new THREE.MeshStandardMaterial({ map, normalMap, vertexColors: true, roughness: 0.9,
    polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      float shade = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
      diffuseColor.rgb = (0.095 + 1.40 * shade) * vec3(0.98, 1.00, 1.02);`);
  };
  mesh(root, paving, 'Granite setts at the Landau entrance court', {}, material);
  const rack = frame(225.45,-129.65,232.04,-132.49);
  const stainless = color('#757c7c');
  for (let u = 0.42; u < rack.length - 0.12; u += 0.82) {
    for (const offset of [-0.27, 0.27]) bar(trim, rack, u, 0.40, 0.043, 0.65, 0.043, offset, stainless);
    const [ax, , az] = rack.at(u,-0.27), [bx, , bz] = rack.at(u,0.27);
    const top = frame(ax,az,bx,bz);
    band(trim, top, 0, top.length, 0.72, 0.043, 0, 0.043, stainless);
    world.addRail(ax,az,bx,bz,0.088,0.742,0.06);
  }
}

function modelWhitaker(world) {
  const parts = world.byRef.get('56')?.parts;
  if (!parts?.some((b) => world.data.B[b.i]?.audit === 'whitaker')) return;
  const root = groupAt(world, '56 Whitaker Building and Landau connector');
  const structure = new Acc(), trim = new Acc(), glass = new Acc();
  const limestone = color('#bbae95'), white = color('#b0b7b2'), spandrel = color('#989f9e');
  const activeGlass = color('#537475'), greyGlass = color('#798987'), charcoal = color('#4b4d46');
  for (const b of parts) {
    const type = world.data.B[b.i]?.audit;
    if (type === 'whitaker-connector') {
      modelWhitakerConnector(structure, trim, glass, b);
      continue;
    }
    if (type === 'whitaker-roof' || type === 'whitaker-penthouse') {
      plate(structure, b.ring, b.base, b.top, type === 'whitaker-roof' ? roof : limestone);
      if (type === 'whitaker-penthouse') for (const f of faceList(b.ring)) {
        if (f.length < 8) continue;
        const count = Math.round(f.length / 1.49);
        for (let i = 1; i < count; i++) {
          const u = i * f.length / count;
          band(trim, f, u - 0.38, u + 0.38, b.base + 2.50, 2.89, 0.027, 0.047, charcoal);
          for (let y = b.base + 1.15; y < b.top - 0.72; y += 0.13) band(trim, f, u - 0.38, u + 0.38, y, 0.029, 0.06, 0.013, white);
        }
      }
      continue;
    }
    addFlatPoly(structure, b.ring, null, b.top, roof);
    for (const f of faceList(b.ring)) {
      const l = f.length;
      const westOrEast = Math.abs(f.tx * 0.911 - f.tz * 0.413) < 0.78;
      if (l < 1.85 || (westOrEast && l > 11.5)) {
        pane(structure, f, 0, l, 0, b.top, 0, limestone);
        for (let y = 0.45; y < b.top - 0.42; y += 0.53) band(trim, f, 0, l, y, 0.012, 0.007, 0.015, color('#a39c8b'));
        continue;
      }
      const count = Math.max(1, Math.round(l / 1.56));
      const corner = 0.075;
      const dx = (l - 2 * corner) / count;
      const floors = 8;
      const level = (b.top - 1.08) / floors;
      pane(structure, f, 0, l, 0.18, b.top - 0.21, -0.075, color('#526367'));
      pane(structure, f, 0, l, 0, 0.37, 0, concrete);
      pane(structure, f, 0, l, b.top - 0.35, b.top, 0, white);
      for (const [left,right] of [[0,corner],[l-corner,l]]) {
        pane(structure, f, left,right, 0.37,b.top - 0.35,0,white);
      }
      for (let i = 0; i < count; i++) {
        const left = corner + dx * i, right = left + dx;
        for (let row = 0; row < floors; row++) {
          const lo = 0.39 + level * row, hi = lo + level;
          if (!facadeOpeningClear(world,b,f.at,left + 0.025,right - 0.025,lo + 0.025,hi - 0.11,0.037)) continue;
          const tone = hash1(f.ax + i * 2.8 + row * 16.47);
          pane(glass, f, left + 0.025,right - 0.025,lo + 0.025,lo + 1.22,-0.037,spandrel.clone().multiplyScalar(0.83 + 0.28 * tone));
          pane(glass, f, left + 0.025,right - 0.025,lo + 1.29,hi - 0.11,-0.037,activeGlass.clone().lerp(greyGlass, tone * 0.77));
          if (tone >= 0.49) pane(glass, f, left + 0.038,right - 0.038,hi - (0.34 + 0.43 * tone),hi - 0.125,-0.030,color('#a5aaa2'));
        }
        bar(trim, f, left, (b.top + 0.31) / 2, i % 3 === 0 ? 0.067 : 0.041, b.top - 0.33, 0.053, -0.027, white);
      }
      bar(trim, f, l - corner, (b.top + 0.31) / 2, 0.075, b.top - 0.33, 0.053, -0.027, white);
      for (let row = 0; row <= floors; row++) {
        const lo = 0.39 + level * row;
        band(trim, f, corner, l-corner,lo,0.100,-0.020,0.046,white);
        if (row < floors) band(trim,f,corner,l-corner,lo+1.25,0.047,-0.020,0.046,white);
      }
    }
  }
  modelWhitakerCourt(world, root, trim);
  mesh(root, structure, 'Roof tiers and exposed buff masonry ends', { roughness: 0.84 });
  mesh(root, trim, 'Whitaker curtain framing and penthouse louvers', { roughness: 0.57, metalness: 0.16 });
  mesh(root, glass, 'Whitaker spandrel and vision glass', { roughness: 0.35, metalness: 0.19 });
}

const exhausts = [
  [286.0,-177.5,3.4],[286.6,-183.9,4.55],[287.1,-188.4,3.3],[287.9,-195.2,2.48],
  [288.5,-212.5,3.5],[289.5,-212.3,3.8],[289.4,-216.6,4.97],[289.3,-221.2,2.9],
  [290.6,-231.4,3.93],[291.4,-231.3,3.8],[291.7,-235.7,4.94],
  [293.5,-253.5,4.6],[293.9,-257.6,4.20],[295.0,-258.3,3.30],[294.2,-266.7,4.1],
  [296.4,-263.5,3.0],[297.1,-268.9,3.8],
];

function modelKoch(world) {
  const parts = world.byRef.get('68')?.parts;
  if (!parts?.some((b) => world.data.B[b.i]?.audit === 'koch')) return;
  const root = groupAt(world, '68 Koch Biology Building and Ames Street skybridge');
  const structure = new Acc(), trim = new Acc(), glass = new Acc(), lobby = new Acc();
  const stone = color('#c9c2b0'), piers = color('#cdd4cb'), window = color('#436660');
  for (const b of parts) {
    const type = world.data.B[b.i]?.audit;
    if (type?.startsWith('koch-link-')) continue;
    if (type === 'koch-penthouse') {
      plate(structure, b.ring, b.base, b.top, stone);
      for (const f of faceList(b.ring)) {
        const count = Math.max(1, Math.round(f.length / 17.42));
        for (let i = 0; i < count; i++) {
          const u = f.length * (i + 0.5) / count;
          if (f.length < 4) continue;
          bar(trim, f, u, 30.74, 1.96, 2.72, 0.076, 0.02, metal);
          for (let y = 29.50; y < 32; y += 0.13) band(trim, f, u - 0.95, u + 0.95, y, 0.029, 0.068, 0.042, silver);
        }
      }
      continue;
    }
    addFlatPoly(structure, b.ring, null, b.top, roof);
    for (const f of faceList(b.ring)) {
      const l = f.length;
      if (l < 0.8) {
        pane(structure, f, 0, l, 0, b.top, 0, stone);
        continue;
      }
      const center = f.at(l / 2), widthwise = Math.abs(f.tz) < 0.67;
      const narrowBay = l < 9.6 && !widthwise;
      const isEntry = l > 12 && (f.nx < -0.75 || f.nz > 0.73);
      const lobbyTint = color('#526968');
      const base = isEntry ? 0.25 : 0.55;
      const groundBays = Math.max(1,Math.round(l/1.40));
      for (let i = 0; i < groundBays; i++) {
        const a = l * i / groundBays + 0.065, c = l * (i+1) / groundBays - 0.065;
        if (facadeOpeningClear(world,b,f.at,a,c,base,4.11,0.05)) {
          glassStrip(lobby,trim,f,a,c,base,4.11,1.4,-0.050,lobbyTint);
        }
      }
      pane(structure, f, 0, l, 0, base, 0.012, stone);
      band(structure, f, 0, l, 4.27, 0.31, 0.034, 0.41, stone);
      if (isEntry) band(structure, f, 0, l, 4.31, 0.20, 0.65, 1.01, stone);
      const bayCount = Math.max(1, Math.round(l / (widthwise ? 3.65 : 4.35)));
      const spacing = l / bayCount;
      const pierWidth = Math.min(narrowBay ? 0.24 : 0.64, spacing * 0.26);
      const from = 4.47, to = b.top - 1.15, stories = 5, floor = (to - from) / stories;
      pane(structure, f, 0, l, 0, b.top, -0.108, color('#4f605c'));
      for (let i = 0; i <= bayCount; i++) {
        const u = spacing * i;
        const w = i === 0 || i === bayCount ? pierWidth * 0.67 : pierWidth;
        // The precast ducts project through the glazing. Their taper is visible
        // at both ends of the photograph of the Ames Street elevation.
        const bottom = 8.96, upper = b.top - 1.33, projection = narrowBay ? 0.41 : 0.75;
        bar(structure, f, u, (bottom + upper) / 2, w, upper - bottom, projection + 0.17, projection / 2 - 0.07, piers);
        for (let n = 0; n < 5; n++) {
          const y = bottom - 0.82 + n * 0.17;
          const v = projection * (n + 1) / 5;
          bar(structure, f, u, y, w, 0.18, v + 0.13, v / 2 - 0.062, piers);
        }
        for (let y = bottom + 1.9; y < upper - 0.30; y += 2.2) bar(trim, f, u, y, w, 0.014, 0.013, projection + 0.021, silver);
        bar(structure, f, u, (base + 4.30) / 2, w * 0.86, 4.30 - base, 0.35, 0.055, stone);
        if (i === bayCount) continue;
        const lo = u + pierWidth / 2 + 0.028, hi = u + spacing - pierWidth / 2 - 0.028;
        for (let row = 0; row < stories; row++) {
          const y = from + floor * row;
          if (!facadeOpeningClear(world,b,f.at,lo,hi,y+0.08,y+floor-0.13,0.068)) continue;
          const tone = hash1(center[0] + u * 40 + row * 12.33);
          pane(glass, f, lo, hi, y+0.08,y+floor-0.13,-0.068,window.clone().lerp(color('#93a29b'),tone*0.55));
          pane(glass, f, lo, hi, y+0.08,y+0.79,-0.060,color('#465b57'));
          band(trim,f,lo,hi,y+0.82,0.056,-0.044,0.045,silver);
          band(trim,f,lo,hi,y+0.020,0.15,-0.044,0.051,silver);
          for (let k = 1; k <= 2; k++) bar(trim,f,lo+(hi-lo)*k/3,y+floor/2,0.049,floor-0.25,0.045,-0.043,silver);
        }
      }
      pane(structure, f, 0, l, to, b.top, 0.018, stone);
      band(structure, f, 0, l, to + 0.11, 0.21, 0.17, 0.32, piers);
      band(structure, f, 0, l, b.top, 0.19, 0.10, 0.22, stone);
    }
  }
  elevatedLink(world, structure, trim, glass, kochBridge, 10.87, 15.33, piers);
  for (const start of [[289.50,13.58,-164.53],[292.84,13.58,-164.36]]) {
    girder(trim, start, [start[0] - 0.27, 20.58, start[2] - 5.87], 0.052, silver);
  }
  const tops = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.26, 0.26, 1, 12, 1, true),
    new THREE.MeshStandardMaterial({ color: '#ccd1cc', roughness: 0.64, side: THREE.DoubleSide }),
    exhausts.length,
  );
  const matrix = new THREE.Matrix4();
  exhausts.forEach(([x,z,h], i) => {
    matrix.makeScale(0.85 + 0.29 * hash1(i * 23),h,0.85 + 0.29 * hash1(i * 23)).setPosition(x,32.87 + h / 2,z);
    tops.setMatrixAt(i,matrix);
  });
  tops.name = 'Mapped penthouse flues';
  tops.castShadow = tops.receiveShadow = true;
  root.add(tops);
  mesh(root, structure, 'Limestone roof, duct piers and skybridge structure', { roughness: 0.86 });
  mesh(root, trim, 'Ames Street window frames and bridge framing', { roughness: 0.57, metalness: 0.20 });
  mesh(root, glass, 'Koch Biology curtain wall and bridge glazing', { roughness: 0.36, metalness: 0.20 });
  mesh(root, lobby, 'Double-height Koch Biology lobby glazing', { roughness: 0.41, metalness: 0.16 });
}

function instituteGround(world, part, walls, glass, trim, f, high, streetside) {
  const gray = color('#a6a7a1'), door = color('#66878a');
  const l = f.length, count = Math.max(1, Math.round(l / 1.63));
  for (let i = 0; i < count; i++) {
    const a = l * i / count + 0.065, b = l * (i + 1) / count - 0.065;
    if (facadeOpeningClear(world,part,f.at,a,b,0.23,high - 0.22,0.054)) {
      glassStrip(glass,trim,f,a,b,0.23,high - 0.22,1.63,-0.054,door,metal);
    } else pane(walls,f,a,b,0.23,high - 0.22,0,gray);
    // Join adjacent glazing modules with continuous sashes, including the end jambs.
    const u = l * i / count;
    pane(trim, f, Math.max(0, u - .066), Math.min(l, u + .066), .20, high - .20, -.03, metal);
  }
  pane(trim, f, Math.max(0, l - .066), l, .20, high - .20, -.03, metal);
  pane(walls, f, 0, l, 0, 0.21, 0.006, gray);
  band(trim, f, 0, l, high - 0.11, 0.19, 0.061, 0.23, metal);
  for (let i = 1; i < count; i++) {
    if (i % 4 !== 1) continue;
    const u = l * i / count;
    bar(walls, f, u, high / 2, 0.43, high - 0.09, 0.36, 0.027, gray);
  }
  if (streetside && l > 6) {
    band(trim, f, 0, l, high + 0.045, 0.14, 0.62, 1.43, color('#b3b2a8'));
    for (const u of [l * 0.245, l * 0.76]) {
      const a = u - 0.71, b = u + 0.71;
      band(trim, f, a, b, 2.59, 0.077, 0.065, 0.13, metal);
      for (const side of [-1, 1]) bar(trim, f, u + side * 0.11, 1.10, 0.036, 0.40, 0.06, 0.10, silver);
    }
  }
}

function instituteWindows(world, part, walls, glass, trim, f, bottom, top, variant) {
  const l = f.length;
  const floors = variant === 'main' ? 6 : 7, step = (top - bottom) / floors;
  const count = Math.max(1, Math.round(l / (variant === 'main' ? 3.32 : 3.09)));
  const edge = 0.10;
  const w = (l - edge*2) / count, tint = color('#537477');
  const neutral = color('#c0c3bd'), sill = color('#9aaba8'), pale = color('#d8d3c7');
  const f0 = f.at(0.2), f1 = f.at(l - 0.2);
  const absoluteX = (f0[0] + f1[0]) / 2;
  const atrium = variant === 'main' && absoluteX > 262;
  pane(walls, f, 0, l, bottom, top, -0.075, color('#59686a'));
  for (let i = 0; i < count; i++) {
    const a = edge + i * w, b = a + w;
    for (let row = 0; row < floors; row++) {
      const y = bottom + row * step, h = y + step;
      const gap = variant === 'main' && !atrium ? 0.29 : 0.073;
      if (!facadeOpeningClear(world,part,f.at,a+gap,b-gap,y+0.25,h-0.15,0.05)) {
        pane(walls,f,a,b,y,h,-0.044,pale);
        continue;
      }
      const tone = hash1(absoluteX * 0.69 + i * 3.77 + row * 8.11);
      pane(glass,f,a+gap,b-gap,y+0.25,h-0.15,-0.050,tint.clone().lerp(color('#8e9b94'),tone*0.53));
      pane(glass,f,a+gap,b-gap,y+0.26,y+0.62,-0.043,color('#56716f'));
      if (tone > 0.71 && !atrium) pane(glass,f,a+gap+0.03,b-gap-0.03,h-0.72,h-0.16,-0.040,color('#a4a8a0'));
      for (let k = 1; k <= 2; k++) bar(trim,f,(a+gap)+(b-a-2*gap)*k/3,(y+h+0.10)/2,0.046,h-y-0.41,0.041,-0.033,sill);
    }
    if (variant === 'main' && !atrium) {
      const width = i === 0 ? 0.18 : i % 3 === 0 ? 0.51 : 0.24;
      bar(walls,f,a,(bottom+top)/2,width,top-bottom,0.28,0.018,pale);
    } else bar(trim,f,a,(bottom+top)/2,0.071,top-bottom,0.09,-0.039,neutral);
  }
  bar(trim,f,l-edge,(top+bottom)/2,0.084,top-bottom,0.09,-0.039,neutral);
  for (let row = 0; row <= floors; row++) {
    const y = bottom + row * step;
    if (atrium) band(trim, f, 0, l, y, 0.12, 0.09, 0.19, neutral);
    else band(walls, f, 0, l, y, variant === 'main' ? 0.36 : 0.42, 0.15, variant === 'main' ? 0.33 : 0.55, pale);
    if (row < floors) band(trim, f, 0, l, y + 0.63, 0.06, 0.05, 0.12, sill);
  }
}

function modelInstitute(world) {
  const parts = world.byRef.get('76')?.parts;
  if (!parts?.some((b) => world.data.B[b.i]?.audit === 'institute-core')) return;
  const root = groupAt(world, '76 Koch Institute Main Street galleries and laboratory wings');
  const walls = new Acc(), panels = new Acc(), glass = new Acc(), trim = new Acc(), gallery = new Acc();
  const limestone = color('#c8c2b2'), aluminum = color('#aeb8b9');
  for (const b of parts) {
    const role = world.data.B[b.i]?.audit;
    if (role === 'institute-court-hood') {
      const underside = b.top - 0.19;
      b.baseHeight = () => underside;
      plate(panels,b.ring,underside,b.top,aluminum);
      const front = frame(b.ring[2],b.ring[3],b.ring[4],b.ring[5],-1);
      band(trim,front,0,front.length,b.top - 0.075,0.058,0,0.055,color('#949d9e'));
      for (let u = 0.61; u < front.length - 0.38; u += 0.65) {
        bar(trim,front,u,underside - 0.007,0.014,0.019,3.26,-1.63,color('#727d7d'));
      }
      continue;
    }
    if (role === 'institute-shelter') {
      b.baseHeight = () => 2.57;
      plate(panels,b.ring,2.57,2.68,color('#688482'));
      for (const f of faceList(b.ring)) {
        if (f.nz < -0.72) continue;
        const l = f.length, start = f.nz > 0.73 ? 0.08 : Math.max(0,l * 0.40);
        for (const x of [start, l - 0.06]) bar(trim,f,x,1.3,0.074,2.6,0.075,0,metal);
        pane(gallery,f,start + 0.06,l - 0.095,0.40,2.53,-0.015,color('#8da7a6'));
        const a=f.at(start), c=f.at(l - 0.06);
        world.addRail(a[0],a[2],c[0],c[2],0.08,2.57,0.085);
        if (f.nz > 0.73) {
          band(trim,f,0.40,l - 0.41,0.50,0.095,-0.32,0.35,metal);
          for (const x of [0.63,l - 0.63]) bar(trim,f,x,0.27,0.08,0.52,0.08,-0.32,metal);
        }
      }
      continue;
    }
    const upper = b.base > 29, entrance = role === 'institute-gallery';
    addFlatPoly(panels, b.ring, null, b.top, entrance ? color('#888a83') : roof);
    // The crown projects past the laboratory walls along Main Street and
    // at the court returns. Close the exposed bottoms at the survey height.
    if (role === 'institute-cap' || role === 'institute-roof') {
      addFlatPoly(panels, b.ring, b.holes, b.base, limestone, false);
    }
    for (const f of faceList(b.ring)) {
      const l = f.length;
      const south = f.nz > 0.71, toMain = f.nz < -0.73;
      const top = b.top;
      const neighborTop = sharedWallTop(world, b, f);
      if (neighborTop >= top - .005) continue;
      if (l < .30) {
        pane(walls, f, 0, l, neighborTop, top, 0, limestone);
        continue;
      }
      if (entrance) {
        const outsideGallery = toMain && l > 9.9;
        instituteGround(world,b,walls,outsideGallery ? gallery : glass,trim,f,top,outsideGallery);
        if (outsideGallery) {
          pane(walls, f, 0, l, 0.14, top - 0.18, -1.97, color('#a7a58d'));
          for (let x = 1.45; x < l - 1.49; x += 3.4) {
            const tone = color('#637d7e').lerp(color('#b2ad87'), hash1(x * 2.13));
            bar(trim, f, x, 1.94, 1.66, 1.16, 0.034, -1.94, color('#c7bca4'));
            bar(trim, f, x, 1.94, 1.52, 1.02, 0.031, -1.91, tone);
          }
          plate(walls, rect(f, 0, l, -2.03, -0.03), 0, 0.12, color('#ad9d87'));
        }
        continue;
      }
      if (upper) {
        const tint = role === 'institute-plant' ? aluminum : limestone;
        pane(walls, f, 0, l, b.base, top, 0, tint);
        band(trim, f, 0, l, top + 0.05, 0.08, 0.043, 0.12, aluminum);
        if (role === 'institute-roof' && l > 4.7) {
          const groups = Math.max(1, Math.round(l / 9.72));
          for (let i = 0; i < groups; i++) {
            const u = (i + 0.5) * l / groups;
            band(trim, f, u - 1.82, u + 1.82, b.base + (top - b.base) * 0.63, (top - b.base) * 0.47, 0.027, 0.047, metal);
            for (let y = b.base + 2.02; y < top - 0.57; y += 0.15) band(trim, f, u - 1.80, u + 1.80, y, 0.026, 0.059, 0.028, aluminum);
          }
        }
        continue;
      }
      if (role === 'institute-north' && toMain && l > 4) {
        const base = 4.35;
        if (neighborTop < 4.0) instituteGround(world,b,walls,glass,trim,f,base,false);
        instituteWindows(world,b,walls,glass,trim,f,base,top-0.92,'main');
        pane(walls, f, 0, l, top - 0.96, top, 0.014, limestone);
        continue;
      }
      const open = l > 5.5 && (south || role === 'institute-east' || (f.nx > 0.55 && f.nz > -0.55));
      if (open) {
        const bottom = Math.max(4.30, neighborTop);
        if (neighborTop < 4.20) instituteGround(world,b,walls,glass,trim,f,4.30,false);
        if (top - bottom > 6.1) instituteWindows(world,b,walls,glass,trim,f,bottom,top-0.81,'court');
        else pane(walls, f, 0, l, bottom, top - .9, 0, limestone);
        pane(walls, f, 0, l, top - 0.9, top, 0.012, limestone);
      } else {
        pane(walls, f, 0, l, Math.max(0,neighborTop - 0.04), top, 0, limestone);
        for (let y = Math.max(0,neighborTop) + 0.67; y < top - 0.10; y += 0.67) band(trim, f, 0, l, y, 0.013, 0.009, 0.012, color('#b0aea0'));
      }
    }
  }
  const main = frame(198.06,-322.69,287.33,-313.46);
  sign(root,'KOCH INSTITUTE',main,main.length * 0.86,4.59,6.25,0.49,'#3a3931',0.06);
  mesh(root,walls,'Stone-framed laboratories and recessed galleries',{roughness:0.83});
  mesh(root,panels,'Surveyed Koch Institute roof terraces',{roughness:0.93});
  mesh(root,trim,'Metal window subdivisions and rooftop equipment',{roughness:0.61,metalness:0.21});
  mesh(root,glass,'Main Street and court glazing',{roughness:0.39,metalness:0.17});
  mesh(root,gallery,'Main Street public gallery windows',{roughness:0.29,transparent:true,opacity:0.40,depthWrite:false});
}
