import * as THREE from 'three';
import { Acc, addFlatPoly, addRibbon } from './world.js';

// Vassar Street from Massachusetts Avenue to Main Street. Stations are measured
// along the street from Cambridge GIS curb/pavement markings and 2025 MassGIS aerials.
const x0 = -125.8, z0 = -122.3;
const east = Math.cos(Math.PI * 33 / 180), north = Math.sin(Math.PI * 33 / 180);
const worldPoint = (u, v) => [x0 + u * east + v * north, z0 - u * north + v * east];
const along = (x, z) => (x - x0) * east - (z - z0) * north;
const groundLevel = 0.085, trackLevel = 0.15;

// Station, roadway-side edge, sidewalk-side edge. Outside the raised part the
// track continues as a painted lane beside the curb, including by Massachusetts Ave.
const northTrack = [
  [-102.5, -4.83, -6.22, 0], [-90, -4.92, -6.30, 0], [-67, -5.02, -6.53, 0],
  [-40, -5.26, -6.76, 0], [-27, -5.33, -6.89, 0], [-23, -5.34, -6.96, 0],
  [-20, -5.32, -7.01], [0, -5.28, -7.30], [40, -5.61, -7.61], [65, -5.84, -7.79],
  [100, -6.32, -8.08], [140, -6.55, -8.50], [185, -7.04, -8.88], [215, -7.22, -9.17],
  [235, -7.28, -9.38], [263, -7.53, -9.62], [276, -7.58, -9.71], [287, -7.98, -9.59],
  [312, -8.72, -10.24], [345, -8.86, -10.38], [351.5, -8.95, -10.49],
  [355.0, -9.49, -11.03, 0], [358.2, -10.6, -12.16, 0], [360.0, -11.7, -13.25, 0],
];
const southTrack = [
  [-100.5, 4.87, 6.53, 0], [-88, 4.80, 6.57, 0], [-69, 4.68, 6.31, 0],
  [-42, 4.51, 6.07, 0], [-12, 4.17, 5.85, 0], [-2, 4.19, 6.01, 0],
  [5, 4.40, 6.57, 0], [10, 5.21, 7.05, 0], [14, 5.96, 7.53], [20, 6.38, 8.39],
  [50, 6.01, 8.04], [75, 5.90, 7.86], [90, 5.84, 7.47], [110, 5.73, 7.44],
  [145, 5.33, 7.08], [165, 5.20, 6.89], [190, 5.08, 6.69], [216, 4.71, 6.65],
  [230, 4.52, 6.58], [242, 4.36, 6.48], [254, 3.99, 6.14], [266, 3.20, 5.35],
  [276, 2.63, 4.40], [286, 2.07, 3.86], [291.2, 1.50, 3.29, 0], [301.7, 1.22, 3.02, 0],
  [305, 1.15, 2.95], [325, 1.13, 2.91], [349, 1.1, 2.88], [357.5, 0.24, 2.03],
  [362.5, -0.84, 0.95, 0], [368, -2.8, -1.01, 0], [372, -4.28, -2.53, 0],
];

const tracks = [
  { stations: northTrack, direction: -1, lead: [-101, -24], symbols: [-89, -55, -24.5, 12, 55.5, 85.5, 107.5, 127.5, 171.5, 203, 275, 312] },
  { stations: southTrack, direction: 1, lead: [-99.5, 12.5], symbols: [-89.5, -49.5, 8, 40.5, 89, 129, 157.4, 211, 255, 280, 317] },
];
const section = ([u, inner, outer]) => [worldPoint(u, inner), worldPoint(u, outer)];
const centerline = (stations) => stations.flatMap(([u, inner, outer]) => worldPoint(u, (inner + outer) / 2));
const trackHeight = (station) => station[3] === 0 ? groundLevel : trackLevel;

export function vassarCycleTrackRoad(r) {
  return r.n === 'Vassar Street' && along(r.p[0], r.p[1]) >= -117 && along(r.p[0], r.p[1]) <= 360;
}

function segmentAt(stations, u) {
  const i = stations.findIndex(([distance]) => distance >= u);
  return [stations[Math.max(0, i - 1)], stations[i < 0 ? stations.length - 1 : i]];
}

// Follow the same station pairs as the rendered curb and ramps. Blend into
// the street at the ends where the marked lane rejoins the intersection.
export function rideVassarTrack(world, x, z, pose) {
  const u = along(x, z);
  const { stations, direction } = tracks[pose.hx * east - pose.hz * north > 0 ? 1 : 0];
  const margin = Math.min(u - stations[0][0], stations.at(-1)[0] - u);
  if (margin <= 0) return;
  const [a, b] = segmentAt(stations, u);
  const du = b[0] - a[0], va = (a[1] + a[2]) / 2, vb = (b[1] + b[2]) / 2;
  const f = (u - a[0]) / du, blend = THREE.MathUtils.smoothstep(margin, 0, 4);
  const [px, pz] = worldPoint(u, THREE.MathUtils.lerp(va, vb, f));
  pose.x = THREE.MathUtils.lerp(pose.x, px, blend);
  pose.z = THREE.MathUtils.lerp(pose.z, pz, blend);
  const y = world.terrainCutHeight(px, pz) ?? THREE.MathUtils.lerp(trackHeight(a), trackHeight(b), f);
  pose.y = THREE.MathUtils.lerp(pose.y, y, blend);
  const slope = (vb - va) / du, scale = direction / Math.hypot(1, slope);
  pose.hx = (east + slope * north) * scale;
  pose.hz = (slope * east - north) * scale;
}

export function prepareVassarCycleTracks(data, site) {
  // These OSM routes run into the middle of traffic lanes at topology nodes.
  // Replace just the eastern pair and keep the corrected cycleways in the map/fixture index.
  const mainStreetJunction = (x, z) => x === 184.1 && z === -342.6;
  const oldTrack = r => r.n === 'Vassar Street' && r.k === 'cycleway' &&
    (mainStreetJunction(r.p[0], r.p[1]) || mainStreetJunction(r.p.at(-2), r.p.at(-1)));
  const prepared = data.R.some(r => r.vassarCycleTrack);
  if (!prepared && !data.R.some(oldTrack)) return false;
  if (!prepared) data.R = data.R.filter(r => !oldTrack(r));
  for (const { stations } of tracks) {
    if (!prepared) data.R.push({ n: 'Vassar Street', k: 'cycleway', p: centerline(stations), w: 1.75, vassarCycleTrack: true });
    for (let i = 1; i < stations.length; i++) {
      const a = stations[i - 1], b = stations[i], low = trackHeight(a), high = trackHeight(b);
      if (low === groundLevel && high === groundLevel) continue;
      const height = low === high ? low : (x, z) => THREE.MathUtils.lerp(low, high,
        THREE.MathUtils.clamp((along(x, z) - a[0]) / (b[0] - a[0]), 0, 1));
      const [an, as] = section(a), [bn, bs] = section(b);
      site?.add([...an, ...bn, ...bs, ...as], height, 'cycleway');
      const border = Math.sign(a[2] - a[1]) * 0.17;
      site?.add([...as, ...bs, ...worldPoint(b[0], b[2] + border), ...worldPoint(a[0], a[2] + border)], height, 'cycleEdge');
    }
  }
  return true;
}

function drawBikeMark(acc, u, v, direction, y, color) {
  const line = (points, width = 0.047) => addRibbon(acc, points.flatMap(([x, z]) => worldPoint(u + x * direction, v + z)), width, y, color);
  for (const wheel of [-0.43, 0.40]) {
    const points = Array.from({ length: 13 }, (_, i) => [wheel + Math.cos(i * Math.PI / 6) * 0.19, Math.sin(i * Math.PI / 6) * 0.19]);
    line(points);
  }
  line([[-0.43, 0], [-0.12, -0.19], [0.12, 0], [-0.43, 0]]);
  line([[-0.21, -0.25], [-0.12, -0.19], [0.12, 0], [0.31, -0.22], [0.40, 0]]);
  line([[0.22, -0.24], [0.33, -0.24], [0.36, -0.17]]);
  line([[0.72, 0], [1.12, 0]], 0.085);
  addFlatPoly(acc, [[1.28, 0], [1.04, -0.14], [1.04, 0.14]].flatMap(([x, z]) => worldPoint(u + x * direction, v + z)), null, y, color);
}

export function drawVassarCycleTracks(world, roads, white) {
  const marks = new Acc();
  const asphalt = new THREE.Color('#f5f5f5');
  const conflict = new THREE.Color('#64876d');
  for (const { stations, direction, lead, symbols } of tracks) {
    // Widen the road locally beneath the painted approaches where the map's
    // default ten-metre roadway underestimates its actual shoulder width.
    for (let i = 1; i < stations.length; i++) {
      const a = stations[i - 1], b = stations[i];
      if (a[0] >= lead[1]) break;
      const [an, as] = section(a), [bn, bs] = section(b);
      addFlatPoly(roads, [...worldPoint(a[0], a[1] - direction * 0.8), ...worldPoint(b[0], b[1] - direction * 0.8), ...bs, ...as],
        null, groundLevel, asphalt);
      if (b[0] <= lead[0]) continue;
      addRibbon(marks, [...an, ...bn], 0.11, groundLevel + 0.016, white);
    }
    for (let i = stations.length - 1; i > 0 && trackHeight(stations[i]) === groundLevel; i--) {
      const [an, as] = section(stations[i - 1]), [bn, bs] = section(stations[i]);
      addFlatPoly(roads, [...an, ...bn, ...bs, ...as], null, groundLevel, asphalt);
      addRibbon(marks, [...an, ...bn], 0.12, groundLevel + 0.016, white);
    }
    for (const u of symbols) {
      const [a, b] = segmentAt(stations, u);
      const blend = (u - a[0]) / (b[0] - a[0]);
      const v = THREE.MathUtils.lerp((a[1] + a[2]) / 2, (b[1] + b[2]) / 2, blend);
      const y = Math.max(groundLevel, world.gradeAt(...worldPoint(u, v))) + 0.019;
      drawBikeMark(marks, u, v, direction, y, white);
    }
  }
  // The garage crossing remains at driveway grade within its terrain cut.
  for (const u of [292.6, 294.4, 296.2, 298, 299.8]) {
    const [a, b] = segmentAt(southTrack, u);
    const side = (i) => THREE.MathUtils.lerp(a[i], b[i], (u - a[0]) / (b[0] - a[0]));
    const ring = [worldPoint(u, side(1) + 0.09), worldPoint(u + 1.35, side(1) + 0.09),
      worldPoint(u + 1.35, side(2) - 0.09), worldPoint(u, side(2) - 0.09)];
    const points = ring.map(([x, z]) => [x, world.gradeAt(x, z) + 0.012, z]);
    marks.quad(points[0], points[3], points[2], points[1], conflict);
  }
  const mesh = new THREE.Mesh(marks.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8,
    polygonOffset: true, polygonOffsetFactor: -12, polygonOffsetUnits: -12 }));
  mesh.name = 'Vassar Street bicycle pavement markings';
  mesh.receiveShadow = true;
  world.group.add(mesh);
}
