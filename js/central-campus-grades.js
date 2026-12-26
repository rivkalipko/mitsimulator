import * as THREE from 'three';
import { Acc, addBox, addFlatPoly, addWalls } from './world.js';
import { STATA_POINTS, STATA_TRIANGLES } from './stata-geometry.js';
import { centralCampusLawnFacets } from './central-campus-grade-survey.js';
import { registerHaydenNorthApproach } from './hayden-north-approach.js';
import { registerStataPassage } from './stata-passage.js';
import { comptonStairHalfWidth, registerStataCampusCourt } from './stata-campus-court.js';

// The Vassar crossing and exposed ramp track the City of Cambridge basemap and
// 2021 USGS ground returns. Beyond the survey's sightline, the model ends at a service bay.
const garageX = 124.05, garageZ = -282;
const ux = 0.5049229703, uz = 0.8631644073;
const rx = uz, rz = -ux;
const stations = [
  [-2.8, 4.70, 0.048], [0.25, 4.80, 0.070], [5.60, 4.64, 0.055],
  [7.15, 4.57, -0.09], [10.70, 4.43, -0.37], [14.8, 4.28, -0.83],
  [17.6, 4.24, -1.14], [23.8, 4.24, -2.11], [27.2, 4.24, -2.11],
];
const garageAngle = Math.atan2(ux, uz);
const garageRoadPoint = (side, along) => [garageX + side * rx + along * ux, garageZ + side * rz + along * uz];
const garageAlong = (x, z) => (x - garageX) * ux + (z - garageZ) * uz;
export const garageSide = (x, z) => (x - garageX) * rx + (z - garageZ) * rz;

function garageFloor(along) {
  for (let i = 1; i < stations.length; i++) {
    const [d0, , y0] = stations[i - 1], [d1, , y1] = stations[i];
    if (along <= d1) return THREE.MathUtils.lerp(y0, y1, THREE.MathUtils.clamp((along - d0) / (d1 - d0), 0, 1));
  }
  return stations.at(-1)[2];
}

const garageBoundary = [
  ...stations.flatMap(([u, w]) => garageRoadPoint(w, u)),
  ...[...stations].reverse().flatMap(([u, w]) => garageRoadPoint(-w, u)),
];
export const stataGarageGradeCuts = [{ ring: garageBoundary, height: (x, z) => garageFloor(garageAlong(x, z)) }];

export const stataGaragePortal = { start: 8.0, end: 27.2, halfWidth: 4.23, lintel: 2.85 };

export function withinStataGaragePortal(x, y, z) {
  const { start, end, halfWidth, lintel } = stataGaragePortal;
  const u = garageAlong(x, z);
  return y < lintel + 0.03 && u > start && u < end && Math.abs(garageSide(x, z)) < halfWidth + 0.06;
}

// Keep the city mesh outside the covered entrance. The façade survey treats
// the open garage as a solid exterior wall, so remove that part of each face.
export function cutStataGarageWall(vertices) {
  const list = vertices.map(p => [garageSide(p.x, p.z), garageAlong(p.x, p.z), p.y]);
  const { start, end, halfWidth, lintel } = stataGaragePortal;
  const planes = [(s) => s + halfWidth, (s) => halfWidth - s, (_, u) => u - start, (_, u) => end - u, (_, __, y) => lintel - y];
  if (planes.some(plane => list.every(point => plane(...point) < 0))) return [vertices];
  let inside = list;
  const result = [];
  for (const plane of planes) {
    const pushOut = [], keepIn = [];
    for (let i = 0; i < inside.length; i++) {
      const a = inside[i], b = inside[(i + 1) % inside.length], da = plane(...a), db = plane(...b);
      (da >= 0 ? keepIn : pushOut).push(a);
      if ((da >= 0) !== (db >= 0)) {
        const t = da / (da - db);
        const p = a.map((v, k) => THREE.MathUtils.lerp(v, b[k], t));
        keepIn.push(p); pushOut.push(p);
      }
    }
    if (pushOut.length >= 3) result.push(pushOut.map(([s, u, y]) => {
      const [x, z] = garageRoadPoint(s, u);
      return new THREE.Vector3(x, y, z);
    }));
    inside = keepIn;
    if (!inside.length) break;
  }
  return result;
}

export function buildStataGarage(world) {
  const apron = new Acc(true, world.groundTex.asphalt.size), wall = new Acc(), metal = new Acc(), paint = new Acc(), lamps = new Acc();
  const concrete = new THREE.Color('#9d9990'), under = new THREE.Color('#7d7c75');
  const data = new THREE.Group();
  data.name = 'Stata Vassar loading and garage approach';
  const pt = (side, u, y) => { const [x, z] = garageRoadPoint(side, u); return [x, y, z]; };
  const box = (s, u, y, w, h, depth, col, acc = wall) => {
    const [x, z] = garageRoadPoint(s, u);
    addBox(acc, x, y, z, w, h, depth, garageAngle, col);
  };
  const asphalt = new THREE.Color('#d6d3c8'), rail = new THREE.Color('#545856');
  const marker = new THREE.Color('#c9aa63');
  const frame = new THREE.Color('#636461'), bumper = new THREE.Color('#2d302e');
  for (let i = 1; i < stations.length; i++) {
    const [u0, w0, y0] = stations[i - 1], [u1, w1, y1] = stations[i];
    apron.quad(pt(w0, u0, y0), pt(-w0, u0, y0), pt(-w1, u1, y1), pt(w1, u1, y1), asphalt);
    for (const side of [-1, 1]) {
      const a = pt(side * w0, u0, y0 - 0.025), b = pt(side * w1, u1, y1 - 0.025);
      const top = u => u < 5.7 ? 0.075 : u < 12 ? 0.18 : 2.91;
      const c = pt(side * w1, u1, top(u1)), d = pt(side * w0, u0, top(u0));
      if (side === 1) wall.quad(a, b, c, d, concrete);
      else wall.quad(b, a, d, c, concrete);
      if (u0 >= 5.5) world.addRail(a[0], a[2], b[0], Math.min(y0, y1) - 0.05, Math.max(top(u0), top(u1), 0.79), 0.16);
    }
  }
  const { lintel } = stataGaragePortal;
  box(0, 19.45, lintel + 0.19, 8.6, 0.42, 15.5, under);
  box(0, 12.01, lintel + 0.12, 8.81, 0.42, 0.77, concrete);
  for (const s of [-4.27, 4.27]) {
    box(s, 12.03, 1.16, 0.31, 3.42, 0.71, concrete);
    box(s * 0.89, 12.53, 0.16, 0.12, 1.02, 0.12, marker, metal);
    box(s * 0.89, 12.53, 0.42, 0.131, 0.09, 0.132, frame, metal);
    for (const u of [6.3, 7.9, 9.4, 10.9]) box(s * 1.069, u, 0.50, 0.055, 0.83, 0.055, rail, metal);
    box(s * 1.069, 8.6, 0.91, 0.065, 0.065, 4.97, rail, metal);
  }
  for (const u of [0.58, 4.2, 8.5, 12.7, 16.4, 20.4]) {
    const d = 0.65, y0 = garageFloor(u - d) + .009, y1 = garageFloor(u + d) + .009;
    paint.quad(pt(.045,u-d,y0),pt(-.045,u-d,y0),pt(-.045,u+d,y1),pt(.045,u+d,y1),marker);
  }
  for (const u of [14.9, 19.3, 23.7]) box(0, u, lintel - 0.023, 1.2, 0.062, 0.25, new THREE.Color('#8b8876'), lamps);
  const bay = stations.at(-1);
  box(0, bay[0], (lintel + bay[2]) / 2, 8.70, lintel - bay[2], 0.28, under);
  for (const s of [-2.05, 2.05]) {
    box(s, 26.84, bay[2] + 1.35, 3.36, 2.65, 0.17, frame, metal);
    for (let k = 1; k < 12; k++) box(s, 26.74, bay[2] + k * .22, 3.33, .021, .027, bumper, metal);
    box(s - 1.70, 26.70, bay[2] + 0.50, .13, 1.04, .17, marker, metal);
  }
  world.addRail(...garageRoadPoint(-4.24, 26.74), ...garageRoadPoint(4.24, 26.74), bay[2], lintel + .2, .18);
  const parts = [
    [apron, world.roadMat], [wall, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88 })],
    [metal, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .69, metalness: .17 })],
    [lamps, new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0xc3b782, emissiveIntensity: .58 })],
    [paint, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 })],
  ];
  for (const [acc, material] of parts) {
    const mesh = new THREE.Mesh(acc.geometry(), material);
    mesh.receiveShadow = acc !== lamps;
    mesh.castShadow = acc === wall || acc === metal;
    data.add(mesh);
  }
  world.group.add(data);
  buildAmphitheaterTerraces(world);
  buildAmphitheaterRails(world);
  return data;
}

const amphX = 185.35, amphZ = -207.55;
const inner = 4.745, outer = 16.754;
const amphFloor = .315, terrace = 5.869, rows = 11;
const radialStairs = [2.72, 4.365];
const progression = r => (r - inner) / (outer - inner);
const arcStart = r => THREE.MathUtils.lerp(1.009, 1.503, progression(r));
const arcEnd = r => THREE.MathUtils.lerp(5.414, 4.962, progression(r));

function curvedSector(r0, r1, start, end, count = 46) {
  const boundary = (r, i) => {
    const a = THREE.MathUtils.lerp(start(r), end(r), i / count);
    return [amphX + r * Math.cos(a), amphZ + r * Math.sin(a)];
  };
  const indices = Array.from({ length: count + 1 }, (_, i) => i);
  return [...indices.flatMap(i => boundary(r1, i)), ...indices.reverse().flatMap(i => boundary(r0, i))];
}

const radialBoundary = (r, k, side) => radialStairs[k] + side * Math.asin(.83 / r);
const rowRadius = i => THREE.MathUtils.lerp(inner, outer, i / rows);
const rowHeight = i => THREE.MathUtils.lerp(amphFloor, terrace, i / rows);
const seatRuns = [
  [arcStart, r => radialBoundary(r, 0, -1), 18],
  [r => radialBoundary(r, 0, 1), r => radialBoundary(r, 1, -1), 24],
  [r => radialBoundary(r, 1, 1), arcEnd, 13],
];

function dertouzosTiers(visit) {
  for (let i = 0; i < rows; i++) for (const [start, end, count] of seatRuns) {
    visit(curvedSector(rowRadius(i), rowRadius(i + 1), start, end, count), rowHeight(i), rowHeight(i + 1), true);
  }
  for (let i = 0; i < rows * 3; i++) for (let k = 0; k < radialStairs.length; k++) {
    const start = r => radialBoundary(r, k, -1), end = r => radialBoundary(r, k, 1);
    visit(curvedSector(rowRadius(i / 3), rowRadius((i + 1) / 3), start, end, 8),
      rowHeight(i / 3), rowHeight((i + 1) / 3), false, rowHeight(Math.floor(i / 3) + 1));
  }
}

const amphStage = Array.from({ length: 31 }, (_, i) => {
  const angle = THREE.MathUtils.lerp(arcStart(inner), arcEnd(inner), i / 30);
  return [amphX + inner * Math.cos(angle), amphZ + inner * Math.sin(angle)];
}).flat().concat([190.65,-211.18,190.05,-203.05]);

// The circular last tread and the faceted Stata terrace diverge by up to
// 39 cm. A stone coping overlaps both edges so neither stair ends over a slot.
const rim = curvedSector(outer - .07, outer + .46, () => 1.69, () => 4.94, 80);
const rimTop = terrace + .014, deckTop = 5.686;

export function keepDertouzosStageClear(data) {
  (data.lampKeepouts ??= []).push(amphStage);
}

function dertouzos(site) {
  dertouzosTiers((ring, _, height) => site.add(ring, height, 'deck'));
  site.add(rim, rimTop, 'deck');
  // Match the paved landing to the actual faces of the survey. The coarse
  // building volume ends lower than the visible terrace behind the rim.
  for (let i = 0; i < STATA_TRIANGLES.length; i += 3) {
    const first = STATA_TRIANGLES[i] * 3;
    if (STATA_POINTS[first + 1] !== deckTop) continue;
    const points = STATA_TRIANGLES.slice(i, i + 3).map(j => STATA_POINTS.slice(j * 3, j * 3 + 3));
    if (points.every(([,y]) => y === deckTop) &&
        points.some(([x,,z]) => Math.hypot(x - amphX, z - amphZ) < outer + .46)) {
      site.add(points.flatMap(([x,,z]) => [x,z]), deckTop, 'deck');
    }
  }
  site.add(amphStage, amphFloor, 'granite');
  site.add([190.65,-211.18, 194.1,-210.86, 193.6,-202.90, 190.05,-203.05],
    x => THREE.MathUtils.lerp(amphFloor, .057, THREE.MathUtils.clamp((x - 190.45) / 3.35, 0, 1)), 'granite');
  site.areas.push({ n: 'Dertouzos Amphitheater', p: curvedSector(inner,outer,arcStart,arcEnd) });
}

function buildAmphitheaterTerraces(world) {
  const concrete = new Acc(true, world.groundTex.concrete.size), brick = new Acc(true, world.groundTex.pavers.size);
  const tread = new THREE.Color('#dcd1be'), stair = new THREE.Color('#aaa79c');
  const brickTint = new THREE.Color('#fff4dc').multiplyScalar(1.22);
  addFlatPoly(concrete, rim, null, rimTop, tread);
  addWalls(concrete, rim, deckTop, rimTop, stair, 1);
  dertouzosTiers((ring, low, high, seat, adjoiningSeat) => {
    addFlatPoly(concrete, ring, null, high, seat ? tread : stair);
    // The inner arc alone fronts the previous tread. The rear edge faces the
    // next tier and has no visible retaining wall beneath the lower tiers.
    const start = ring.length / 2;
    // Each seat spans three stair treads. Close the exposed sides of the
    // first two treads on both sides of the aisle, facing into the stair.
    if (!seat && high < adjoiningSeat) {
      for (const [a,b] of [[start - 2,start], [ring.length - 2,0]]) {
        const at = (i,y) => [ring[i],y,ring[i+1]];
        concrete.quad(at(a,high),at(b,high),at(b,adjoiningSeat),at(a,adjoiningSeat),tread);
      }
    }
    for (let i = start; i + 3 < ring.length; i += 2) {
      const x0 = ring[i], z0 = ring[i + 1], x1 = ring[i + 2], z1 = ring[i + 3];
      if (!seat) {
        concrete.quad([x0,low,z0],[x0,high,z0],[x1,high,z1],[x1,low,z1],stair);
        continue;
      }
      const cap = high - .078;
      concrete.quad([x0,cap,z0],[x0,high,z0],[x1,high,z1],[x1,cap,z1],tread);
      const dx = x1 - x0, dz = z1 - z0, length = Math.hypot(dx, dz);
      const uv = (x, z) => {
        const angle = (Math.atan2(z - amphZ, x - amphX) + Math.PI * 2) % (Math.PI * 2);
        return angle * Math.hypot(x - amphX, z - amphZ) / brick.uvs;
      };
      const u0 = uv(x0,z0), u1 = uv(x1,z1);
      for (const [x,y,z,u] of [[x0,low,z0,u0],[x0,cap,z0,u0],[x1,cap,z1,u1],
        [x0,low,z0,u0],[x1,cap,z1,u1],[x1,low,z1,u1]]) {
        brick.v(x,y,z,dz/length,0,-dx/length,brickTint,u,y/brick.uvs);
      }
    }
  });
  for (const [acc, textures, name] of [
    [concrete, world.groundTex.concrete, 'Dertouzos cast stone seats and stair treads'],
    [brick, world.groundTex.pavers, 'Dertouzos brick risers'],
  ]) {
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, map: textures.map, roughness: .88 });
    const mesh = new THREE.Mesh(acc.geometry(), material);
    mesh.receiveShadow = mesh.castShadow = true;
    mesh.name = name;
    world.group.add(mesh);
  }
}

function buildAmphitheaterRails(world) {
  const bars = new Acc();
  const steel = new THREE.Color('#a1a8a6');
  for (const stairAngle of radialStairs) {
    const point = (r) => {
      const angle = stairAngle - Math.asin(.72 / r);
      return [amphX + r*Math.cos(angle), amphZ + r*Math.sin(angle)];
    };
    for (let r = 5.4; r <= outer + .03; r += 1.52) {
      const [x,z] = point(r), y = world.gradeAt(x,z);
      addBox(bars,x,y+.41,z,.046,.84,.046,0,steel);
    }
    for (let r = 5.4; r < outer - .1; r += .78) {
      const [x0,z0] = point(r), [x1,z1] = point(Math.min(r+.79,outer-.035));
      const a = [x0,world.gradeAt(x0,z0)+.82,z0], b = [x1,world.gradeAt(x1,z1)+.82,z1];
      const normal = [z1-z0, x0-x1];
      const len = Math.hypot(...normal) || 1;
      const p = (v, s, y) => [v[0] + s * normal[0] / len,v[1]+y,v[2] + s * normal[1] / len];
      const d = .026;
      bars.quad(p(a,-d,0),p(b,-d,0),p(b,d,0),p(a,d,0),steel);
      bars.quad(p(a,d,0),p(b,d,0),p(b,d,-d),p(a,d,-d),steel);
      bars.quad(p(b,-d,0),p(a,-d,0),p(a,-d,-d),p(b,-d,-d),steel);
    }
  }
  const mesh = new THREE.Mesh(bars.geometry(), new THREE.MeshStandardMaterial({ vertexColors:true,roughness:.4,metalness:.65 }));
  mesh.name = 'Dertouzos radial stair handrails';
  mesh.castShadow = mesh.receiveShadow = true;
  world.group.add(mesh);
}

function ribbon(a, b, width) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const k = width * .5 / Math.hypot(dx,dz), x = dz*k, z = -dx*k;
  return [a[0]+x,a[1]+z,a[0]-x,a[1]-z,b[0]-x,b[1]-z,b[0]+x,b[1]+z];
}

function comptonCourt(site) {
  // The two upper flights adjoin a separate lower accessible approach visible in the municipal plan.
  const first = [114.79,-149.53], landing = [125.42,-154.29], turn = [126.27,-157.06], deck = [124.91,-176.03];
  const lowerFlight = ribbon(first,landing,3.44), upperFlight = ribbon(turn,deck,2*comptonStairHalfWidth);
  site.steps(lowerFlight,first,landing,.31,2.54,12,'plaza');
  site.steps(upperFlight,turn,deck,2.54,5.88,18,'plaza');
  const landingCenter = [(landing[0]+turn[0])/2,(landing[1]+turn[1])/2];
  const facing = ([x,z]) => Math.atan2(z-landingCenter[1],x-landingCenter[0]);
  const joining = [lowerFlight.slice(4,6),lowerFlight.slice(6,8),upperFlight.slice(0,2),upperFlight.slice(2,4)];
  site.add(joining.sort((a,b)=>facing(a)-facing(b)).flat(),2.54,'granite');
  const lower = [[112.82,-151.98,.32],[115.8,-153.45,.61],[120.63,-155.60,.61],
    [121.84,-159.57,.61],[121.42,-162.72,.82],[121.15,-167.08,1.15],[120.70,-172.88,1.48]];
  const normals = lower.slice(1).map(([x, z], i) => {
    const [prevX, prevZ] = lower[i];
    return new THREE.Vector2(z - prevZ, prevX - x).normalize();
  });
  // Each slope starts at the same cross section where the previous one ends.
  const sections = lower.map(([x, z, y], i) => {
    const before = normals[i - 1] ?? normals[i], after = normals[i] ?? before;
    const miter = before.clone().add(after).multiplyScalar(1.13 / (1 + before.dot(after)));
    const direction = new THREE.Vector2(-miter.y, miter.x).normalize();
    return {
      left: [x + miter.x, z + miter.y],
      right: [x - miter.x, z - miter.y],
      height: y,
      forward: (px, pz) => (px - x) * direction.x + (pz - z) * direction.y,
    };
  });
  for (let i = 1; i < sections.length; i++) {
    const a = sections[i - 1], b = sections[i];
    const grade = (x, z) => {
      const distance = a.forward(x, z);
      const weight = THREE.MathUtils.clamp(distance / (distance - b.forward(x, z)), 0, 1);
      return THREE.MathUtils.lerp(a.height, b.height, weight);
    };
    site.add([...a.left, ...a.right, ...b.right, ...b.left], grade, 'granite');
  }
}

// Cambridge basemap and USGS ground returns determine the footprint and grades.
// KVA's 2021 plan shows the stair return and the two ramp runs along the library wall.
const haydenLow = 0.14, haydenHigh = 1.47;
const stairRun = Math.hypot(1.35, 3.0), approachWidth = Math.hypot(8.70, 3.91), divider = 6.76;
const rampLandings = [[0, haydenLow], [7.35, 0.79], [8.9, 0.79], [16.2, haydenHigh]];
const haydenPoint = (across, along) => [211.07 + 8.70 * across / approachWidth - 1.35 * along / stairRun,
  90.11 - 3.91 * across / approachWidth - 3.0 * along / stairRun];
const haydenAlong = (x, z) => ((211.07 - x) * 1.35 + (90.11 - z) * 3.0) / stairRun;
const haydenRect = (west, east, start, end) => [
  ...haydenPoint(west, start), ...haydenPoint(east, start), ...haydenPoint(east, end), ...haydenPoint(west, end),
];
const haydenWestGardenEdge = [203.00,47.69, 194.19,51.62, 197.18,57.17, 201.05,62.06,
  201.96,62.76, 202.95,63.11, 203.99,62.99, 204.72,62.65, 203.28,59.26, 204.21,58.97, 205.67,62.20, 208.81,60.55];

function haydenApproach(site) {
  const end = rampLandings.at(-1)[0];
  site.steps([...haydenPoint(0, 0), ...haydenPoint(divider, 0), ...haydenPoint(divider, stairRun),
    ...haydenPoint(1.16, stairRun), ...haydenPoint(1.16, 1.62), ...haydenPoint(0, 0.46)],
    haydenPoint(0, 0), haydenPoint(0, stairRun), haydenLow, haydenHigh, 9, 'granite');
  site.add([...haydenPoint(divider, stairRun), ...haydenPoint(1.16, stairRun), 209.72,87.11,
    196.54,60.34, 193.11,58.53, 188.47,51.15, 201.85,45.15, ...haydenWestGardenEdge,
    211.00,65.38, 210.47,65.62,
    ...haydenPoint(approachWidth, end), ...haydenPoint(divider, end)], haydenHigh, 'granite');
  // The garden beside the library sits at terrace height. The aerial also shows
  // the short paved spur retained in the Cambridge footpath outline.
  site.add(haydenWestGardenEdge, (_, z) => haydenHigh + 0.075 + (z - 47.69) * 0.004, 'garden');

  for (let i = 1; i < rampLandings.length; i++) {
    const [a, y0] = rampLandings[i - 1], [b, y1] = rampLandings[i];
    site.add(haydenRect(divider, approachWidth, a, b), (x, z) =>
      THREE.MathUtils.lerp(y0, y1, THREE.MathUtils.clamp((haydenAlong(x, z) - a) / (b - a), 0, 1)), 'granite');
  }
  site.add(haydenRect(-0.72, 1.16, 1.63, stairRun), haydenHigh + 0.14, 'granite',
    [haydenRect(-0.53, 0.97, 1.82, stairRun - 0.19)]);
  site.add(haydenRect(-0.53, 0.97, 1.82, stairRun - 0.19), haydenHigh + 0.10, 'mulch');

  const lowerWalk = [182.98,62.92, 200.50,101.49, 213.50,95.53, 211.07,90.11,
    219.77,86.20, 220.48,87.76, 222.05,87.06, 225.27,94.45, 232.97,111.50,
    222.71,116.10, 214.35,97.51, 201.21,103.39, 209.71,121.94, 208.36,122.55,
    199.81,104.01, 197.20,105.36, 194.35,99.05, 194.94,98.79, 178.20,61.74, 181.86,59.95];
  site.add(lowerWalk, (_, z) => haydenLow + (88.15 - z) * 0.00185, 'granite');
}

export function drawHaydenWestRails(world, group) {
  const upright = new THREE.Vector3(0, 1, 0);
  const matrices = [], pose = new THREE.Object3D();
  function bar(a, b) {
    const axis = new THREE.Vector3().subVectors(b, a);
    pose.position.copy(a).lerp(b, 0.5);
    pose.scale.y = axis.length();
    pose.quaternion.setFromUnitVectors(upright, axis.normalize());
    pose.updateMatrix();
    matrices.push(pose.matrix.clone());
  }
  function line(across, levels) {
    const points = levels.map(([u, y]) => {
      const [x, z] = haydenPoint(across, u);
      const base = new THREE.Vector3(x, y, z), top = base.clone().addScaledVector(upright, 0.90);
      return { base, top };
    });
    for (const { base, top } of points) bar(base, top);
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i];
      bar(a.top, b.top);
      world.addRail(a.base.x, a.base.z, b.base.x, b.base.z,
        Math.min(a.base.y, b.base.y), Math.max(a.top.y, b.top.y), 0.052);
    }
  }
  for (const across of [2.66, 5.39]) {
    line(across, [[0.17,haydenLow], [stairRun / 2,world.gradeAt(...haydenPoint(across, stairRun / 2))], [stairRun,haydenHigh]]);
  }
  const rampPosts = [rampLandings[0]];
  for (let i = 1; i < rampLandings.length; i++) {
    const [u, y] = rampLandings[i - 1], [v, top] = rampLandings[i];
    const posts = Math.ceil((v - u) / 1.7);
    for (let j = 1; j <= posts; j++) rampPosts.push([THREE.MathUtils.lerp(u,v,j/posts), THREE.MathUtils.lerp(y,top,j/posts)]);
  }
  line(divider + 0.09, rampPosts);
  line(approachWidth - 0.17, rampPosts);
  const rails = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.022, 0.022, 1, 8),
    new THREE.MeshStandardMaterial({ color: '#747874', metalness: 0.67, roughness: 0.44 }), matrices.length);
  rails.name = 'Hayden west stair and ramp handrails';
  rails.castShadow = rails.receiveShadow = true;
  for (const [i, matrix] of matrices.entries()) rails.setMatrixAt(i, matrix);
  rails.computeBoundingSphere();
  group.add(rails);
}

function surveyedLawns(site) {
  for (const [x0,z0,y0,x1,z1,y1,x2,z2,y2] of centralCampusLawnFacets) {
    const det = (z1-z2)*(x0-x2)+(x2-x1)*(z0-z2);
    if (Math.abs(det) < .001) continue;
    site.add([x0,z0,x1,z1,x2,z2],(x,z)=>{
      const a=((z1-z2)*(x-x2)+(x2-x1)*(z-z2))/det;
      const b=((z2-z0)*(x-x2)+(x0-x2)*(z-z2))/det;
      return y0*a + y1*b + y2*(1-a-b);
    },'garden');
  }
}

export function registerCentralCampusGrades(site) {
  dertouzos(site);
  comptonCourt(site);
  registerStataPassage(site);
  registerStataCampusCourt(site);
  haydenApproach(site);
  registerHaydenNorthApproach(site);
  surveyedLawns(site);
  // Killian's pitched lawn rises above the default 6 cm path at the
  // colonnade. Continue the stone walk along the foot of the stair.
  site.add([-8.48,32.61, .7,32.02, 26.41,20.85, 51.10,9.54, 58.19,2.98,
    59.81,4.74, 52.46,11.56, 27.39,23.05, 1.28,34.39, -7.52,34.79], .28, 'plaza');
}
