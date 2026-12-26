import * as THREE from 'three';
import { Acc, addBox, addFlatPoly, addRibbon, addWalls, hash1, pip, ringArea } from './world.js';
import { buildAtrium, atriumLevel } from './bcs-atrium.js';
import { textTexture } from './textures.js';

const color = (s) => new THREE.Color(s);

function face(ax, az, bx, bz) {
  const length = Math.hypot(bx - ax, bz - az);
  const ux = (bx - ax) / length, uz = (bz - az) / length;
  const nx = -uz, nz = ux;
  return {
    length, heading: Math.atan2(-uz, ux), nx, nz,
    at: (u, v, y) => [ax + ux * u + nx * v, y, az + uz * u + nz * v],
  };
}

function rectangle(frame, u0, u1, v0, v1) {
  return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].flatMap(([u, v]) => {
    const [x, , z] = frame.at(u, v, 0);
    return [x, z];
  });
}

function box(acc, f, u, v, y, width, depth, height, shade) {
  const [x, , z] = f.at(u, v, y);
  addBox(acc, x, y, z, width, height, depth, f.heading, shade);
}

function panel(acc, f, u0, u1, v, y0, y1, shade) {
  if (u1 - u0 <= 0.01 || y1 - y0 <= 0.01) return;
  acc.quad(f.at(u0, v, y0), f.at(u0, v, y1), f.at(u1, v, y1), f.at(u1, v, y0), shade);
}

function mesh(root, acc, options = {}, castShadow = false) {
  if (acc.empty) return;
  const surface = new THREE.Mesh(acc.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84, ...options }));
  surface.receiveShadow = true;
  surface.castShadow = castShadow;
  root.add(surface);
}

function addSolid(world, ring, base, top, ref, name) {
  const xs = ring.filter((_, i) => i % 2 === 0), zs = ring.filter((_, i) => i % 2 === 1);
  const part = {
    ring, base, top, ref, name, wallTop: top, roof: 'flat', holes: [], i: -1, part: true,
    cx: xs.reduce((a, b) => a + b, 0) / xs.length, cz: zs.reduce((a, b) => a + b, 0) / zs.length,
    minx: Math.min(...xs), maxx: Math.max(...xs), minz: Math.min(...zs), maxz: Math.max(...zs),
    area: Math.abs(ringArea(ring)), rh: 0, R: 1, Rmax: 1,
  };
  world.addBuilding(part);
  return part;
}

function plate(acc, ring, y, depth, shade) {
  addFlatPoly(acc, ring, null, y, shade);
  addFlatPoly(acc, ring, null, y - depth, shade.clone().multiplyScalar(0.71), false);
  addWalls(acc, ring, y - depth, y, shade.clone().multiplyScalar(0.88), 1);
}

function barrier(world, a, b, base, top, width) {
  world.addRail(a[0], a[2], b[0], b[2], base, top, width);
}

function sign(root, f, u, v, y, label, width, height, fg, bg) {
  const texture = textTexture(label, { w: 1024, h: 128, font: '600 55px Arial, sans-serif', color: fg, bg });
  const material = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.9, side: THREE.DoubleSide });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
  m.position.set(...f.at(u, v, y));
  m.rotation.y = Math.atan2(f.nx, f.nz) + (v < 0 ? Math.PI : 0);
  root.add(m);
}

function parkingLines(paint, f, u0, u1, edge, direction, y, spacing, shade) {
  const length = 4.94;
  for (let u = u0; u <= u1; u += spacing) {
    const ring = rectangle(f, u - 0.044, u + 0.044, Math.min(edge, edge + direction * length), Math.max(edge, edge + direction * length));
    addFlatPoly(paint, ring, null, y + 0.013, shade.clone().multiplyScalar(0.74 + hash1(u * 0.15 + edge) * 0.24));
  }
}

// MIT N4.0–N4.6 plans, Cambridge building 666-1, and MassGIS spring 2025 imagery.
function buildAlbanyGarage(world, group) {
  const mapped = world.byRef.get('N4')?.parts[0];
  if (!mapped) return;
  world.removeBuildings((building) => building === mapped);
  const garage = new THREE.Group();
  garage.name = 'N4 Albany Street Garage';
  group.add(garage);

  const f = face(-91.2, -260.4, -28.7, -302.7);
  const length = 74.9, width = 37.8, middle = 18.9, entrance = [60.9, 67.7];
  const north = [0.045, 3.07, 6.12, 9.17, 12.22, 15.27];
  const south = [0.045, 1.545, 4.595, 7.645, 10.695, 13.745];
  const top = 17.74, west = 8.0, westNorth = 13.45, westSouth = 24.35;
  const stone = color('#b1ada2'), deck = color('#a4a094'), curb = color('#a7a297'), dark = color('#565755');
  const paintColor = color('#f1eee2'), asphalt = color('#676a68'), roofPaint = new Acc(), parts = new Acc();
  const trim = new Acc(), asphaltAcc = new Acc(), lamps = new Acc(), lens = new Acc();
  const solid = (ring, base, height) => addSolid(world, ring, base, height, 'N4', 'N4 Albany Garage');
  const along = (x, z) => (x + 91.2) * f.nz - (z + 260.4) * f.nx;
  const across = (x, z) => (x + 91.2) * f.nx + (z + 260.4) * f.nz;
  const rampSolid = (ring, from, to, thickness, fractionAt) => {
    const slab = solid(ring, Math.min(from, to) - thickness, Math.max(from, to));
    slab.roofHeight = (x, z) => THREE.MathUtils.lerp(from, to, fractionAt(x, z));
    slab.baseHeight = (x, z) => slab.roofHeight(x, z) - thickness;
  };

  const floor = (u0, u1, v0, v1, y, shade) => {
    const ring = rectangle(f, u0, u1, v0, v1);
    plate(parts, ring, y, 0.23, shade);
    solid(ring, y - 0.23, y);
  };
  for (let k = 0; k < north.length; k++) {
    floor(west, length, 0, middle, north[k], deck);
    floor(west, length, middle, width, south[k], deck);
    floor(0, west, 0, westNorth, north[k], deck);
    floor(0, west, westSouth, width, south[k], deck);
  }
  floor(0, west, westNorth, middle, north.at(-1), deck);
  floor(0, west, middle, westSouth, south[0], deck);

  const westRing = rectangle(f, 0, west, westNorth, westSouth), westThickness = 0.22;
  const westFraction = (x, z) => THREE.MathUtils.clamp((across(x, z) - westNorth) / (westSouth - westNorth), 0, 1);
  const westRamp = (from, to) => {
    const point = (u, v, offset = 0) => f.at(u, v, THREE.MathUtils.lerp(from, to, (v - westNorth) / (westSouth - westNorth)) + offset);
    parts.quad(point(0, westNorth), point(0, westSouth), point(west, westSouth), point(west, westNorth), deck);
    parts.quad(point(0, westNorth, -westThickness), point(west, westNorth, -westThickness),
      point(west, westSouth, -westThickness), point(0, westSouth, -westThickness), stone);
    parts.quad(point(0, westNorth, -0.23), point(0, westSouth, -0.23), point(0, westSouth, 0.68), point(0, westNorth, 0.68), curb);
    const a = point(0, westNorth), b = point(0, westSouth);
    barrier(world, a, b, Math.min(from, to) - 0.12, Math.max(from, to) + 0.68, 0.17);
    rampSolid(westRing, from, to, westThickness, westFraction);
  };
  for (let k = 0; k < north.length - 1; k++) westRamp(north[k], south[k + 1]);
  const ringOuter = 11.42, ringInner = 6.65, arcParts = 34, arcThickness = 0.28;
  const pointOn = (a, r, low, high, offset = 0) => f.at(length + Math.sin(a) * r, middle + Math.cos(a) * r,
    THREE.MathUtils.lerp(low, high, a / Math.PI) + offset);
  const arcRows = Array.from({ length: arcParts + 1 }, (_, i) => {
    const a = Math.PI * i / arcParts;
    return [ringInner, ringOuter].map(r => pointOn(a, r, 0, 1));
  });
  const arcRing = [...arcRows.map(r => r[1]), ...arcRows.map(r => r[0]).reverse()].flatMap(([x, , z]) => [x, z]);
  const arcFraction = (x, z) => {
    const angle = Math.atan2(Math.max(0, along(x, z) - length), across(x, z) - middle);
    const t = THREE.MathUtils.clamp(angle / Math.PI, 0, 1);
    const i = Math.min(arcParts - 1, Math.floor(t * arcParts));
    const [a, d] = arcRows[i], [b, c] = arcRows[i + 1];
    // Use the same diagonal as the top and underside meshes between these sections.
    for (const [p, q] of [[b, c], [c, d]]) {
      const den = (p[0] - a[0]) * (q[2] - a[2]) - (q[0] - a[0]) * (p[2] - a[2]);
      const u = ((x - a[0]) * (q[2] - a[2]) - (q[0] - a[0]) * (z - a[2])) / den;
      const v = ((p[0] - a[0]) * (z - a[2]) - (x - a[0]) * (p[2] - a[2])) / den;
      if (u >= -1e-5 && v >= -1e-5 && u + v <= 1.00001) return a[1] + u * (p[1] - a[1]) + v * (q[1] - a[1]);
    }
    return t;
  };
  for (let k = 0; k < north.length; k++) {
    const low = south[k], high = north[k];
    rampSolid(arcRing, low, high, arcThickness, arcFraction);
    for (let i = 0; i < arcParts; i++) {
      const a = Math.PI * i / arcParts, b = Math.PI * (i + 1) / arcParts;
      const at = (t, r, offset = 0) => pointOn(t, r, low, high, offset);
      parts.quad(at(a, ringInner), at(b, ringInner), at(b, ringOuter), at(a, ringOuter), deck);
      parts.quad(at(a, ringInner, -arcThickness), at(a, ringOuter, -arcThickness),
        at(b, ringOuter, -arcThickness), at(b, ringInner, -arcThickness), stone);
      const from = at(a, ringOuter), to = at(b, ringOuter);
      for (const [r, inward] of [[ringOuter, -1], [ringInner, 1]]) {
        const a0 = at(a, r, -0.29), b0 = at(b, r, -0.29), a1 = at(a, r, 0.73), b1 = at(b, r, 0.73);
        if (inward < 0) parts.quad(a0, a1, b1, b0, curb);
        else parts.quad(a0, b0, b1, a1, curb);
        parts.quad(a1, at(a, r + inward * 0.17, 0.73), at(b, r + inward * 0.17, 0.73), b1, stone);
        barrier(world, at(a, r), at(b, r), Math.min(from[1], to[1]) - 0.3, Math.max(from[1], to[1]) + 0.73, 0.16);
      }
    }
  }

  const railBox = (u0, u1, v0, v1, base, height, shade = curb) => {
    box(parts, f, (u0 + u1) / 2, (v0 + v1) / 2, base + height / 2, u1 - u0, v1 - v0, height, shade);
    const w = u1 - u0, d = v1 - v0;
    if (w > d) barrier(world, f.at(u0, (v0 + v1) / 2, base), f.at(u1, (v0 + v1) / 2, base), base, base + height, d);
    else barrier(world, f.at((u0 + u1) / 2, v0, base), f.at((u0 + u1) / 2, v1, base), base, base + height, w);
  };
  for (let k = 0; k < north.length; k++) {
    const yn = north[k], ys = south[k];
    const northSegments = k === 0 ? [[0, entrance[0]], [entrance[1], length]] : [[0, length]];
    // The precast parapet has a small projection beyond the deck edge.
    // In section its bottom overlaps the slab, so the two faces must be offset.
    const nose = 0.035;
    for (const [a, b] of northSegments) railBox(a, b, -nose, 0.36, yn - 0.15, k === 0 ? 1.02 : 1.22);
    railBox(0, length, width - 0.36, width + nose, ys - 0.15, 1.19);
    railBox(0, 0.29, 0.30, westNorth, yn, 0.89);
    railBox(0, 0.29, westSouth, width - 0.30, ys, 0.89);
    const openings = [[0.30, middle - ringOuter], [middle - ringInner, middle], [middle, middle + ringInner], [middle + ringOuter, width - 0.30]];
    for (const [a, b] of openings) railBox(length - 0.29, length, a, b, b <= middle ? yn : ys, 0.89);
    railBox(west, length, middle - 0.14, middle + 0.14, ys - 0.18, yn - ys + 1.08, curb);
  }

  for (let u = 3.7; u < length - 2; u += 4.56) {
    if (u < entrance[0] || u > entrance[1]) railBox(u - 0.19, u + 0.19, -0.12, 0.43, 0, north.at(-1) + 1.3, stone);
    else railBox(u - 0.19, u + 0.19, -0.12, 0.43, north[1] - 0.28, north.at(-1) - north[1] + 1.58, stone);
    railBox(u - 0.19, u + 0.19, width - 0.43, width + 0.12, 0, south.at(-1) + 1.30, stone);
    if (u > west && u < length - 7) railBox(u - 0.22, u + 0.22, middle - 0.20, middle + 0.20, 0, south.at(-1) - 0.04, stone);
  }
  for (const [u, v] of [[1.2, 1.1], [1.2, width - 1.16], [length + 2.0, 1.22], [length + 2.0, width - 1.11]]) {
    const h = v < middle ? top : south.at(-1) + 2.64;
    const core = rectangle(f, u - 1.60, u + 1.60, v - 1.23, v + 1.23);
    addWalls(parts, core, 0, h, stone, 1);
    plate(parts, core, h, 0.19, deck);
    solid(core, 0, h);
    for (let y = 1.65; y < h - 1.2; y += 3.03) {
      box(trim, f, u, v < middle ? v - 1.246 : v + 1.246, y, 1.72, 0.038, 0.22, dark);
    }
    box(trim, f, u + 1.62, v, 1.12, 0.055, 1.05, 2.22, dark);
    box(trim, f, u + 1.66, v, 2.15, 0.11, 1.28, 0.12, stone);
  }
  const spans = [[5.5, north.at(-1), 0.53, 1], [9.3, north.at(-1), middle - 0.48, -1],
    [9.3, south.at(-1), middle + 0.47, 1], [5.5, south.at(-1), width - 0.54, -1]];
  for (const [u, y, v, side] of spans) parkingLines(roofPaint, f, u, length - 3.25, v, side, y, 2.59, paintColor);
  if (world.site?.parked) {
    const y = south.at(-1), vehicles = [];
    for (const [u, v, kind, direction] of [[9.385, 34.72, 'sedan', 1], [63.775, 34.72, 'suv', -1]]) {
      const [x, , z] = f.at(u, v, y);
      const floor = y + .015, heading = Math.atan2(f.nx, f.nz) + (direction < 0 ? Math.PI : 0);
      // The garage deck has usable floors below it. Keep these solids local
      // to this level and follow the hood and windshield up to the cabin.
      function fitBody(profile, width) {
        const forward = profile.filter((_, i) => i % 2 === 0).map(a => v + direction * a);
        const heights = profile.filter((_, i) => i % 2 === 1);
        const body = rectangle(f, u - width / 2, u + width / 2, Math.min(...forward), Math.max(...forward));
        const part = addSolid(world, body, floor + Math.min(...heights), floor + Math.max(...heights),
          '', 'Parked car on Albany Garage');
        part.roofHeight = (px, pz) => {
          const along = v + (px - x) * f.nx + (pz - z) * f.nz;
          for (let i = 2; i < forward.length - 1; i++) {
            const t = (along - forward[i]) / (forward[i + 1] - forward[i]);
            if (t >= 0 && t <= 1) return floor + THREE.MathUtils.lerp(heights[i], heights[i + 1], t);
          }
          return floor + heights[2];
        };
      }
      vehicles.push({ x, z, y: floor, kind, heading, fitBody });
    }
    world.site.parked.set('Albany Street Garage', vehicles);
  }
  for (const [u, v, y] of [[12.5, middle - 0.4, north.at(-1)], [26.1, middle - 0.4, north.at(-1)],
    [40.2, middle - 0.4, north.at(-1)], [53.2, middle - 0.4, north.at(-1)], [67.1, middle - 0.4, north.at(-1)]]) {
    box(lamps, f, u, v, y + 1.89, 0.083, 0.083, 3.78, dark);
    box(lamps, f, u, v + 0.35, y + 3.75, 0.08, 0.76, 0.08, dark);
    box(lens, f, u, v + 0.68, y + 3.67, 0.28, 0.34, 0.08, paintColor);
  }
  const apron = rectangle(f, entrance[0] - 0.72, entrance[1] + 0.52, -4.85, 0.17);
  addFlatPoly(asphaltAcc, apron, null, 0.065, asphalt);
  for (const u of [entrance[0] + 0.22, entrance[1] - 0.22]) box(trim, f, u, 0.97, 0.53, 0.15, 0.15, 1.05, color('#b6a163'));
  panel(trim, f, entrance[0] - 0.18, entrance[1] + 0.18, -0.28, 2.46, 2.83, dark);
  sign(garage, f, (entrance[0] + entrance[1]) / 2, -0.31, 2.62, 'ALBANY STREET GARAGE', 5.3, 0.53, '#faf5e9', '#55534d');

  mesh(garage, parts, { side: THREE.DoubleSide }, true);
  mesh(garage, trim, {}, true); mesh(garage, lamps, { metalness: 0.28 }, true); mesh(garage, lens);
  mesh(garage, roofPaint, { polygonOffset: true, polygonOffsetFactor: -9, polygonOffsetUnits: -10 });
  mesh(garage, asphaltAcc, { polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -7 });
}

const track = [-56.48, -224.90, -45.74, -232.02, -36.22, -238.31, -25.20, -245.65, -18.61, -249.98,
  -15.21, -252.21, -7.41, -257.36, 6.90, -266.79, 98.53, -330.31, 105.14, -336.93, 108.20, -339.99,
  110.99, -342.83, 114.82, -346.92, 116.51, -348.75, 118.92, -351.63, 123.14, -356.52];
const mainFront = face(105.5, -330.4, 43.08, -335.43);
const albanyCurve = [-11.85, -309.58, 12.97, -326.45, 21.35, -332.47, 26.2, -334.99,
  30.95, -336.3, 36.8, -336.41, 43.08, -335.43];
const albanyFront = Array.from({ length: albanyCurve.length / 2 - 1 }, (_, i) =>
  face(albanyCurve[2 * i + 2], albanyCurve[2 * i + 3], albanyCurve[2 * i], albanyCurve[2 * i + 1]));

const labRecesses = [
  { east: 2.95, west: 15.8, sill: 7.8, head: 34.4, depth: 7.1 },
  { east: 33.45, west: 50.35, sill: 8.25, head: 31.0, depth: 9.1 },
];
const mainPlan = (u, v) => {
  const [x, , z] = mainFront.at(u, v, 0);
  return [x, z];
};

function clipRing(ring, side) {
  const out = [];
  for (let i = 0; i < ring.length; i += 2) {
    const j = (i + 2) % ring.length;
    const a = side(ring[i], ring[i + 1]), b = side(ring[j], ring[j + 1]);
    if (a >= 0) out.push(ring[i], ring[i + 1]);
    if ((a < 0) === (b < 0)) continue;
    const t = a / (a - b);
    out.push(THREE.MathUtils.lerp(ring[i], ring[j], t), THREE.MathUtils.lerp(ring[i + 1], ring[j + 1], t));
  }
  return out;
}

function frontDistance(f, x, z) {
  const [ax, , az] = f.at(0, 0, 0);
  return (x - ax) * f.nx + (z - az) * f.nz;
}

function uncoveredInfillSpans(f) {
  const [ax, , az] = f.at(0, 0, 0), [bx, , bz] = f.at(f.length, 0, 0);
  const along = ([x, , z]) => (x - ax) * f.nz - (z - az) * f.nx;
  let spans = [[0, f.length]];
  for (const front of [...albanyFront, mainFront]) {
    if (Math.abs(frontDistance(front, ax, az) + .075) >= .012 ||
        Math.abs(frontDistance(front, bx, bz) + .075) >= .012) continue;
    // The half-plane clipping the footprint continues past the street façade.
    // Omit only the span backed by the authored wall or its portal.
    const a = along(front.at(0, 0, 0)), b = along(front.at(front.length, 0, 0));
    const lo = Math.min(a, b), hi = Math.max(a, b);
    spans = spans.flatMap(([left, right]) => [[left, Math.min(right, lo)], [Math.max(left, hi), right]]
      .filter(([start, end]) => end - start > .01));
  }
  return spans;
}

export function prepareNorthCampusBuildings(data) {
  // These two lawns are modelled on the raised Picower terrace instead of at street grade.
  data.G = data.G.filter(([x, z]) => !(x === 67.2 && z === -277.1) && !(x === 86.1 && z === -284.5));
  const [ax, az, bx, bz] = track.slice(14, 18);
  const corridor = face(ax, az, bx, bz);
  // The simplified source includes low infill volumes on both wings of 46.
  // Clip their ground façades away from TRANS_Rail 92 and retain a 21 cm portal soffit.
  for (const b of data.B.slice()) {
    // Replace the zigzag behind the two street façades with their actual
    // perimeter. Keep the surveyed rear edges along the rail passage.
    if (b.ref === '46' && b.m === 35.5 && b.h === 40 && b.p[0] === 84) {
      const front = mainPlan(0, 0);
      for (let i = albanyCurve.length - 2; i >= 0; i -= 2) front.push(albanyCurve[i], albanyCurve[i + 1]);
      b.p = [...front, ...b.p.slice(14), 111.2, -321.7];
      b.labFront = true;
    }
    // The triangular glass entrance was an unlabelled part. Join its
    // narrow back edge to the recessed curtain wall below the limestone.
    if (!b.ref && b.mat === 'glass' && b.h === 12 && b.p[0] === 78.9 && b.p[1] === -332.8) {
      b.p = [...b.p.slice(0, 6), ...mainPlan(34.25, -2.30), ...mainPlan(26.71, -2.30)];
      b.ref = '46';
      b.labEntry = true;
    }
    if (b.ref !== '46' || !b.fill || b.h !== 6 || b.m) continue;
    const ring = [...albanyFront, mainFront].reduce((p, f) => clipRing(p, (x, z) => -0.075 - frontDistance(f, x, z)), b.p);
    // Set back the tip of the infill that protruded through the glazing.
    for (let i = 0; i < ring.length; i += 2) {
      const u = (ring[i] - 105.5) * mainFront.nz - (ring[i + 1] + 330.4) * mainFront.nx;
      if (u > 18.1 && u < 48.9 && frontDistance(mainFront, ring[i], ring[i + 1]) > -2.36) {
        [ring[i], ring[i + 1]] = mainPlan(u, -2.36);
      }
    }
    const side = (x, z) => (x - ax) * corridor.nx + (z - az) * corridor.nz;
    const keep = [clipRing(ring, (x, z) => -3.13 - side(x, z)), clipRing(ring, (x, z) => side(x, z) - 3.85)]
      .filter((r) => r.length >= 6 && Math.abs(ringArea(r)) > 0.5);
    const area = keep.reduce((sum, r) => sum + Math.abs(ringArea(r)), 0);
    if (!keep.length) continue;
    b.p = keep[0];
    for (const p of keep.slice(1)) data.B.push({ ...b, p });
    if (Math.abs(ringArea(ring)) - area >= 0.5) data.B.push({ ...b, p: ring, m: 5.79, mat: 'metal' });
  }
}

function exposedFaces(ring, callback) {
  const clockwise = ringArea(ring) < 0;
  for (let i = 0; i < ring.length; i += 2) {
    const j = (i + 2) % ring.length;
    const a = clockwise ? i : j, b = clockwise ? j : i;
    if (Math.hypot(ring[a] - ring[b], ring[a + 1] - ring[b + 1]) < 0.25) continue;
    callback(face(ring[a], ring[a + 1], ring[b], ring[b + 1]), i);
  }
}

function curtainWall(glass, trim, frame, u0, u1, faceOffset, low, top, blue = true) {
  const width = u1 - u0;
  if (width < 0.2 || top - low < 0.2) return;
  const rows = Math.max(1, Math.round((top - low) / 2.18)), cols = Math.max(1, Math.round(width / 2.10));
  const cellX = width / cols, cellY = (top - low) / rows;
  const steel = color('#45505a'), dark = color('#343b40');
  for (let i = 0; i < cols; i++) {
    const u = u0 + i * cellX;
    for (let j = 0; j < rows; j++) {
      const shade = blue ? (j / rows > 0.61 ? '#42647b' : j % 2 ? '#526063' : '#3d535b') :
        (j % 2 ? '#4d5a61' : '#586b72');
      panel(glass, frame, u, u + cellX, faceOffset, low + j * cellY, low + (j + 1) * cellY,
        color(shade).multiplyScalar(0.81 + hash1(i * 1.8 + j * 0.27) * 0.44));
    }
    box(trim, frame, u, faceOffset + 0.022, (low + top) / 2, i === 0 ? 0.13 : 0.055, 0.085, top - low, steel);
  }
  box(trim, frame, u1, faceOffset + 0.022, (low + top) / 2, 0.13, 0.085, top - low, steel);
  for (let j = 0; j <= rows; j++) {
    box(trim, frame, (u0 + u1) / 2, faceOffset + 0.037, low + j * cellY, width, 0.10, j % 2 ? 0.07 : 0.095, dark);
  }
}

function ashlarFace(stone, trim, frame, u0, u1, offset, low, high, openings = []) {
  const pale = color('#c6bfb0'), seam = color('#b1a99a'), width = u1 - u0;
  if (width < 0.2 || high - low < 0.2) return;
  const solid = (acc,a,b,v,y0,y1,tint) => {
    let fields = [[a,b,y0,y1]];
    for (const [left,right,bottom,top] of openings) {
      if (left >= b || right <= a || bottom >= y1 || top <= y0) continue;
      fields = fields.flatMap(([x0,x1,base,head]) => {
        if (left >= x1 || right <= x0 || bottom >= head || top <= base) return [[x0,x1,base,head]];
        const lo = Math.max(x0,left), hi = Math.min(x1,right);
        return [[x0,lo,base,head],[hi,x1,base,head],[lo,hi,base,bottom],[lo,hi,top,head]]
          .filter(([xa,xb,yb,yt]) => xb-xa > 0.01 && yt-yb > 0.01);
      });
    }
    for (const [left,right,bottom,top] of fields) panel(acc,frame,left,right,v,bottom,top,tint);
  };
  solid(stone,u0,u1,offset,low,high,pale);
  const across = Math.max(1, Math.round(width / 1.43)), courses = Math.max(1, Math.round((high - low) / 0.92));
  const w = width / across, h = (high - low) / courses;
  for (let j = 1; j < courses; j++) {
    solid(trim,u0,u1,offset+0.024,low+j*h-0.006,low+j*h+0.006,seam);
  }
  for (let i = 1; i < across; i++) {
    solid(trim,u0+i*w-0.008,u0+i*w+0.008,offset+0.020,low,high,seam);
  }
}

function slottedWing(stone, glass, trim, f, low, high, offset = 0.037, continuous = false) {
  const L = f.length;
  if (L < 5.5 && !continuous) {
    ashlarFace(stone,trim,f,0,L,offset,low,high);
    return;
  }
  const columns = Math.max(1, Math.floor((L - 1.65) / 2.42)), step = (L - 1.65) / columns;
  const left = continuous ? 0 : 0.83;
  const windows = continuous ? Math.max(1, Math.round(L / 2.47)) : columns;
  const bay = continuous ? L / windows : step;
  const reveal = color('#807c74'), frame = color('#4c514f');
  const openings = [];
  // The top row on the raised wings clears the atrium roof at 35.5 m.
  const pitch = low > 5 && high > 39 ? 4.60 : 4.38;
  for (let y = low + 3.05; y + 0.86 < high - 1.25; y += pitch) {
    for (let k = 0; k < windows; k++) {
      const u = left + (k + 0.5) * bay;
      const wi = continuous ? bay - 0.14 : Math.min(1.66, bay * 0.69);
      const half = continuous ? 0.57 : 0.75;
      if (wi < 0.27) continue;
      const a = u - wi/2, b = u + wi/2, bottom = y-half, top = y+half;
      openings.push([a,b,bottom,top]);
      const shade = color('#425960').multiplyScalar(0.78 + 0.32 * hash1(k * 2.5 + y + L));
      panel(glass,f,a,b,offset-0.058,bottom,top,shade);
      paneReturns(stone,f,a,b,bottom,top,0.06,offset);
      box(trim, f, u, offset + 0.020, y - half, wi + 0.085, 0.108, 0.073, reveal);
      for (const side of [-1, 1]) box(trim, f, u + side * wi / 2, offset + 0.012, y,
        0.065, 0.062, 2 * half, frame);
      box(trim, f, u, offset + 0.012, y + half, wi + 0.11, 0.064, 0.063, frame);
    }
  }
  ashlarFace(stone,trim,f,0,L,offset,low,high,openings);
}

function paneReturns(stone, f, u0, u1, y0, y1, depth, offset = 0) {
  const inner = color('#a9a293'), shade = color('#777b76');
  const back = offset-depth;
  for (const u of [u0,u1]) stone.quad(f.at(u,offset,y0),f.at(u,offset,y1),f.at(u,back,y1),f.at(u,back,y0),inner);
  stone.quad(f.at(u0,offset,y0),f.at(u1,offset,y0),f.at(u1,back,y0),f.at(u0,back,y0),inner);
  stone.quad(f.at(u1,offset,y1),f.at(u0,offset,y1),f.at(u0,back,y1),f.at(u1,back,y1),shade);
}

function mainStreetPortal(world, stone, trim, glass, roof, block) {
  const f = mainFront, ceiling = 5.90, glazing = 6.51;
  const concrete = color('#9e9c92'), reveal = color('#747a75');
  const lightwell = [[3.68, -0.78], [14.42, -1.15], [13.54, -5.35], [7.08, -5.35]];
  const ring = lightwell.flatMap(([u, v]) => mainPlan(u, v));
  // Close the gap between the Main Street fascia and the lower interior soffit.
  // The recessed blue lightwell is visible looking up from the rail passage.
  addFlatPoly(roof, block.ring, [ring], ceiling, concrete, false);
  // The two deep windows leave a walkable shelf in front of the glass.
  // Use the same profile for the sill, jambs, lintel and recessed wall.
  const slab = addSolid(world, block.ring, ceiling, glazing, '', 'Building 46 rail soffit');
  slab.holes = [ring];
  const outline = [...block.ring.slice(0, 2)];
  for (const { east, west, sill, head, depth } of labRecesses) {
    const back = -depth + 0.055;
    outline.push(...mainPlan(east, 0), ...mainPlan(east, back), ...mainPlan(west, back), ...mainPlan(west, 0));
    const fill = rectangle(f, east, west, back, 0);
    addSolid(world, fill, glazing, sill, '', 'Building 46 window sill');
    addSolid(world, fill, head, block.base, '', 'Building 46 window head');
  }
  outline.push(...block.ring.slice(2));
  addSolid(world, outline, glazing, block.base, '', 'Building 46 upper laboratory block');
  addWalls(stone, ring, ceiling, glazing, reveal, -1);
  const point = (u, v, y) => {
    const [a, b, c, d] = lightwell;
    const value = (i) => THREE.MathUtils.lerp(THREE.MathUtils.lerp(a[i], b[i], u), THREE.MathUtils.lerp(d[i], c[i], u), v);
    return f.at(value(0), value(1), y);
  };
  for (let u = 0; u < 8; u++) for (let v = 0; v < 3; v++) {
    const a = u / 8, b = (u + 1) / 8, c = v / 3, d = (v + 1) / 3;
    const tint = color('#4f778a').multiplyScalar(0.88 + hash1(u * 2.1 + v * 13.2) * 0.19);
    glass.quad(point(a, c, glazing), point(b, c, glazing), point(b, d, glazing), point(a, d, glazing), tint);
  }
  const mullion = (a, b) => addRibbon(trim, [a[0], a[2], b[0], b[2]], 0.07, glazing - 0.027, reveal);
  for (let u = 1; u < 8; u++) mullion(point(u / 8, 0, glazing), point(u / 8, 1, glazing));
  for (let v = 1; v < 3; v++) mullion(point(0, v / 3, glazing), point(1, v / 3, glazing));
}

function mainStreetFront(world, stone, trim, glass, roof, block) {
  const f = mainFront;
  const high = 39.84;
  let end = 0;
  for (const { east, west, sill, head, depth } of labRecesses) {
    ashlarFace(stone, trim, f, end, east, 0, 5.90, high);
    ashlarFace(stone, trim, f, east, west, 0, head, high);
    ashlarFace(stone, trim, f, east, west, 0, 5.90, sill);
    paneReturns(stone, f, east, west, sill, head, depth);
    curtainWall(glass, trim, f, east + 0.045, west - 0.045, -depth + 0.055, sill, head, true);
    for (let v = -1.07; v > -depth; v -= 1.63) {
      box(trim, f, (east + west) / 2, v, head - 0.13, west - east, 0.107, 0.18, color('#858b86'));
    }
    end = west;
  }
  ashlarFace(stone, trim, f, end, f.length, 0, 0.1, high);
  barrier(world, f.at(48.9, -0.12, 0), f.at(f.length, -0.12, 0), 0.1, 5.90, 0.24);
  // The limestone frame spans the track at its east end. The occupied low frontage begins west of the opening.
  curtainWall(glass, trim, f, 18.1, 48.9, -2.28, 0.18, 5.87, false);
  ashlarFace(stone, trim, f, 48.9, end, 0, 0.1, 5.90);
  barrier(world, f.at(18.1, -2.40, 0), f.at(48.9, -2.40, 0), 0.1, 5.90, 0.24);
  for (const u of [18.1, 48.9]) {
    const start = u === 18.1 ? -3.75 : 0;
    stone.quad(f.at(u, start, 0.1), f.at(u, start, 5.90), f.at(u, -2.28, 5.90), f.at(u, -2.28, 0.1), color('#aaa69c'));
    barrier(world, f.at(u, start, 0), f.at(u, -2.28, 0), 0.1, 5.90, 0.12);
  }
  mainStreetPortal(world, stone, trim, glass, roof, block);
  const photoRecesses = [
    [104.20, -329.84, 92.28, -331.05, 98.79, -322.28],
    [71.88, -332.58, 56.32, -334.11, 62.06, -325.57],
  ];
  // In plan the two projecting stone frames sit over triangular glazed recesses.
  const cap = color('#c6beb0');
  plate(roof, rectangle(f, 0, f.length, -0.47, 0.08), high + 0.18, 0.22, cap);
  const top = block.top, underside = high - .03;
  addFlatPoly(roof, block.ring, photoRecesses, top, color('#a5a29a'));
  addFlatPoly(roof, block.ring, photoRecesses, underside, color('#888980'), false);
  addWalls(roof, block.ring, underside, top, cap, 1);
  for (const opening of photoRecesses) addWalls(roof, opening, underside, top, cap, -1);
  for (const marker of photoRecesses) {
    const [ax, az, bx, bz, tx, tz] = marker;
    addFlatPoly(glass, marker, null, high + 0.15, color('#56666c'));
    for (let i = 0; i < 5; i++) {
      const t = i / 5;
      const member = face(THREE.MathUtils.lerp(ax, bx, t), THREE.MathUtils.lerp(az, bz, t),
        THREE.MathUtils.lerp(tx, bx, t), THREE.MathUtils.lerp(tz, bz, t));
      box(trim, member, member.length / 2, 0, high + 0.20, member.length, 0.125, 0.11, cap);
    }
  }
  // The two smaller study bays project from the same stone face alongside the large openings.
  for (const [u, y, width] of [[34.6, 17.5, 5.25], [49.1, 17.5, 4.78]]) {
    const slab = rectangle(f, u - width / 2 - .175, u + width / 2 + .175, -.13, 1.25);
    addSolid(world, slab, y - 1.89, y - 1.55, '', 'Building 46 study bay sill');
    addSolid(world, slab, y + 1.265, y + 1.495, '', 'Building 46 study bay cap');
    addSolid(world, rectangle(f, u - width / 2, u + width / 2, 0.03, 1.23), y - 1.55, y + 1.265, '', 'Building 46 study bay');
    box(stone, f, u, 0.56, y - 1.72, width + 0.35, 1.38, 0.34, color('#c9c0b0'));
    box(stone, f, u, 0.56, y + 1.38, width + 0.35, 1.38, 0.23, color('#c6bdaf'));
    curtainWall(glass, trim, f, u - width / 2, u + width / 2, 1.19, y - 1.53, y + 1.27, false);
    panel(glass, f, u - width / 2, u + width / 2, 0.03, y - 1.55, y + 1.27, color('#435761'));
    for (const edge of [u - width / 2, u + width / 2]) {
      stone.quad(f.at(edge, 0.03, y - 1.54), f.at(edge, 0.03, y + 1.27),
        f.at(edge, 1.23, y + 1.27), f.at(edge, 1.23, y - 1.54), color('#a6a392'));
    }
  }
  for (const [u, y, width, height] of [[26.7, 24.4, 1.94, 1.91], [24.1, 10.1, 0.58, 0.85],
    [25.6, 10.1, 0.58, 0.85], [27.1, 10.1, 0.58, 0.85]]) {
    curtainWall(glass, trim, f, u - width / 2, u + width / 2, 0.078, y - height / 2, y + height / 2, false);
  }
}

function mainStreetEntry(b, glass, trim, roof) {
  const steel = color('#828e90');
  plate(roof, b.ring, b.top, 0.19, steel);
  exposedFaces(b.ring, (f, edge) => {
    curtainWall(glass, trim, f, 0, f.length, 0, 0.12, b.top - 0.19);
    box(trim, f, f.length / 2, 0, 0.09, f.length, 0.14, 0.18, color('#3d494b'));
    box(trim, f, 0, 0, b.top / 2, 0.18, 0.18, b.top, steel);
    if (edge !== 2) return;
    const mid = f.length / 2;
    for (const x of [mid - 1.03, mid, mid + 1.03]) box(trim, f, x, .095, 1.28, .075, .12, 2.56, steel);
    box(trim, f, mid, .095, 2.59, 2.14, .12, .11, steel);
    for (const x of [mid - .16, mid + .16]) box(trim, f, x, .13, 1.05, .042, .11, .64, steel);
  });
}

function albanyStreetFront(world, stone, trim, glass, roof) {
  const high = 39.86;
  for (const f of albanyFront) {
    slottedWing(stone, glass, trim, f, 0.08, high, 0, true);
    if (f.length > 8.0) {
      for (let u = 1.33; u + 2.58 < f.length; u += 4.73) {
        curtainWall(glass, trim, f, u, u + 2.23, 0.095, 0.36, 2.08, false);
      }
    }
    const coping = rectangle(f, 0, f.length, -4.3, 0);
    plate(roof, coping, high + 0.12, 0.22, color('#d0c8ba'));
    addSolid(world, coping, high - 0.10, high + 0.12, '', 'Building 46 Albany Street coping');
    barrier(world, f.at(0, -0.12, 0), f.at(f.length, -0.12, 0), 0.08, 5.90, 0.24);
  }
}

const atriumRoof = [23.67, -293.04, 44.74, -308.26, 54.56, -292.49, 30.51, -279.02];

function atriumSkylight(world, lab, roof, trim, glass) {
  // The atrium spans the rail tunnel. Follow the adjacent lab walls up
  // from the existing tunnel deck and glaze the two exposed ends.
  const enclosure = [16.3,-289.8, 12.4,-294.4, 43.6,-314.8, 58.5,-292.5,
    60.2,-291.96, 47.8,-284, 43.9,-281.5, 28.6108,-271.7126];
  addSolid(world, enclosure, 6, atriumLevel, '46', 'Building 46 atrium floor');
  const shell = addSolid(world, enclosure, atriumLevel, 35.28, '', 'Building 46 atrium walls');
  const cap = addSolid(world, enclosure, 35.28, 35.5, '46', 'Building 46 atrium roof');
  cap.holes = [atriumRoof];
  addFlatPoly(roof, enclosure, null, 5.995, color('#817f75'), false);
  addFlatPoly(roof, enclosure, cap.holes, 35.50, color('#969891'));
  addWalls(roof, enclosure, 35.28, 35.50, color('#898d88'), 1);
  addWalls(roof, atriumRoof, 35.28, 35.70, color('#b5b0a5'), -1);
  exposedFaces(enclosure, (f, edge) => {
    if (edge === 0 || edge === 6) curtainWall(glass, trim, f, 0, f.length, 0, 5.995, 35.28);
    // This face rises above the lower neighbouring laboratory.
    if (edge === 10) curtainWall(glass, trim, f, 0, f.length, 0, 31.5, 35.28);
  });
  const points = [0, 2, 4, 6].map((i) => atriumRoof.slice(i, i + 2));
  const bilinear = (u, v, dy = 0) => {
    const blend = (j) => THREE.MathUtils.lerp(THREE.MathUtils.lerp(points[0][j], points[1][j], u),
      THREE.MathUtils.lerp(points[3][j], points[2][j], u), v);
    return [blend(0), 35.71 + 0.91 * Math.sin(v * Math.PI) + dy, blend(1)];
  };
  const steel = color('#afb7b6'), joist = color('#718382');
  const glazing = color('#789099');
  const panels = [];
  const panes = new Acc();
  for (let u = 0; u < 15; u++) for (let v = 0; v < 10; v++) {
    const a = u / 15, b = (u + 1) / 15, c = v / 10, d = (v + 1) / 10;
    const corners = [bilinear(a, c, 0.08), bilinear(a, d, 0.08), bilinear(b, d, 0.08), bilinear(b, c, 0.08)];
    panes.quad(...corners, glazing.clone().multiplyScalar(0.82 + hash1(u * 4.68 + v * 0.39) * 0.22));
    panels.push([corners[0], corners[1], corners[2]], [corners[0], corners[2], corners[3]]);
  }
  mesh(lab, panes, { side: THREE.DoubleSide, transparent: true, opacity: .28,
    depthWrite: false, roughness: .18, metalness: .12 });
  world.bcsAtrium = buildAtrium(world, lab, bilinear, atriumRoof);
  shell.holes = [world.bcsAtrium.room];
  // Close the four sides of the vault down to the perimeter curb.
  // Each return follows the same subdivisions as the arched glazing.
  function fascia(a, b) {
    trim.quad([a[0], 35.70, a[2]], a, b, [b[0], 35.70, b[2]], joist);
  }
  for (const side of [0, 1]) {
    for (let i = 0; i < 10; i++) fascia(bilinear(side, i / 10, .08), bilinear(side, (i + 1) / 10, .08));
    fascia(bilinear(0, side, .08), bilinear(1, side, .08));
  }
  function bar(a, b, thick, shade) {
    const dx = b[0] - a[0], dz = b[2] - a[2], len = Math.hypot(dx, dz);
    // Both ends meet the next frame even on the steep outer panels.
    const edge = (p, sign) => [p[0] - sign * dz * thick / (2 * len), p[1], p[2] + sign * dx * thick / (2 * len)];
    const rim = [edge(a, -1), edge(b, -1), edge(b, 1), edge(a, 1)];
    const bottom = rim.map(([x, y, z]) => [x, y - 0.12, z]);
    trim.quad(...rim, shade);
    trim.quad(...bottom, shade);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      trim.quad(rim[i], rim[j], bottom[j], bottom[i], shade);
    }
  }
  for (let u = 0; u <= 15; u++) for (let v = 0; v < 10; v++) {
    bar(bilinear(u / 15, v / 10, 0.17), bilinear(u / 15, (v + 1) / 10, 0.17), u % 5 ? 0.12 : 0.24, steel);
  }
  for (let v = 0; v <= 10; v++) bar(bilinear(0, v / 10, 0.18), bilinear(1, v / 10, 0.18), v % 5 ? 0.14 : 0.24, joist);
  const atrium = addSolid(world, atriumRoof, 35.50, 36.70, '', 'Building 46 atrium skylight');
  atrium.roofHeight = (x, z) => {
    for (const [[ax, ay, az], [bx, by, bz], [cx, cy, cz]] of panels) {
      const denom = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
      const u = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / denom;
      const v = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / denom;
      if (u >= -1e-5 && v >= -1e-5 && u + v <= 1.00001) return ay + u * (by - ay) + v * (cy - ay);
    }
    return 35.79;
  };
}

function drawTrack(world, root) {
  const base = new Acc(true, 3.6), steel = new Acc(), fence = new Acc(), ties = new Acc();
  const gravel = color('#787464'), timber = color('#685e4a'), rust = color('#705849'), rail = color('#aaa499'), wire = color('#515653');
  addRibbon(base, track, 3.8, 0.039, gravel);
  for (let i = 2; i < track.length; i += 2) {
    const f = face(track[i - 2], track[i - 1], track[i], track[i + 1]);
    const L = f.length;
    const paved = (u) => {
      if (i < 18 || !world.roadHash) return false;
      const [x, , z] = f.at(u, 0, 0);
      return world.streetAt(x, z)?.n === 'Main Street';
    };
    const count = i >= 18 ? Math.ceil(L / 0.64) : 1;
    for (let k = 0; k < count; k++) {
      const width = L / count, u = (k + 0.5) * width, inPavement = paved(u);
      for (const v of [-0.7175, 0.7175]) {
        if (!inPavement) box(steel, f, u, v, 0.105, width + 0.034, 0.085, 0.095, rust);
        box(steel, f, u, v, inPavement ? 0.069 : 0.157, width + 0.034, 0.071, 0.041, rail);
      }
    }
    for (let u = 0.19; u < L; u += 0.57) {
      if (!paved(u)) box(ties, f, u, 0, 0.061, 0.20, 2.58, 0.064, timber);
    }
    if (i === 16) {
      const edges = [[-3.05, 2.4, L - 1.8], [3.75, 1.3, L - 2.1]];
      for (const [v, start, end] of edges) {
        for (let u = start; u < end + 0.02; u += 2.55) box(fence, f, u, v, 0.59, 0.075, 0.075, 1.18, wire);
        box(fence, f, (start + end) / 2, v, 1.18, end - start, 0.049, 0.049, wire);
        box(fence, f, (start + end) / 2, v, 0.22, end - start, 0.033, 0.033, wire);
        barrier(world, f.at(start, v, 0), f.at(end, v, 0), 0, 1.18, 0.07);
      }
    }
  }
  mesh(root, base, { map: world.groundTex?.roof?.map ?? null, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  mesh(root, ties); mesh(root, steel, { metalness: 0.34 }); mesh(root, fence, { metalness: 0.34 });
}

function laboratoryFront(stone, trim, glass, f, top) {
  ashlarFace(stone, trim, f, 0, f.length, 0.046, 0.04, 1.07);
  curtainWall(glass, trim, f, 0.07, f.length - 0.07, 0.052, 1.07, top - 0.19);
  const steel = color('#667278'), floor = color('#464e53');
  for (let y = top - 0.45; y > 3.11; y -= 4.0) {
    box(trim, f, f.length / 2, 0.11, y, f.length, 0.22, 0.67, floor);
    box(trim, f, f.length / 2, 0.26, y + 0.33, f.length, 0.48, 0.065, steel);
  }
  if (f.nz < 0.33 || f.length < 5.0) return;
  const bays = Math.max(2, Math.round(f.length / 1.52));
  for (let i = 1; i < bays; i++) {
    box(trim, f, i * f.length / bays, 0.16, (top + 3.1) / 2, 0.06, 0.29, top - 3.3, steel);
  }
}

function vassarLimestoneWing(stone, trim, glass, f, top) {
  // The top corner window turns onto the short return toward the
  // recessed entrance. Stop the normal grid below the corner glazing.
  if (f.nx > .79 && f.nz < -.45 && f.length > 15 && f.length < 17) {
    slottedWing(stone,glass,trim,f,0.08,26.14);
    ashlarFace(stone,trim,f,0,f.length,.037,26.14,top);
    curtainWall(glass,trim,f,0,7.2,.086,26.67,top-.48);
    return;
  }
  if (f.nz < 0.78 || f.length < 32) {
    slottedWing(stone, glass, trim, f, 0.08, top - 0.02);
    return;
  }
  const L = f.length;
  ashlarFace(stone, trim, f, 0, L, 0.036, 0.04, top);
  const show = (u, width, y, height) => curtainWall(glass, trim, f, u, u + width, 0.078, y, y + height, true);
  const courses = [6.2, 10.65, 15.02, 19.46, 23.82];
  for (const y of courses) {
    for (let i = 0; i < 15; i++) {
      const u = 1.51 + i * 2.41;
      show(u, 1.19, y, 1.52);
      box(trim, f, u + 0.585, 0.13, y, 1.33, 0.16, 0.083, color('#8a897f'));
    }
  }
  show(1.13, 5.6, 0.16, 2.84);
  show(L-8.14, 8.14, 26.67, top-27.15);
  for (const u of [4.1, 18.55]) show(u, 1.68, 29.68, 1.95);
  box(stone, f, L * 0.48, 0.34, 11.64, 2.27, 0.65, 2.31, color('#c0bbad'));
  curtainWall(glass, trim, f, L * 0.48 - 0.93, L * 0.48 + 0.93, 0.69, 10.71, 12.62, false);
}

function roofExhaust(roof, trim, b) {
  const flange = b.ring.map((p, i) => {
    const c = i % 2 ? b.cz : b.cx;
    return c + (p - c) * 1.11;
  });
  const inner = b.ring.map((p, i) => {
    const c = i % 2 ? b.cz : b.cx;
    return c + (p - c) * 0.74;
  });
  // The rim is higher than the recessed exhaust screen.
  const pipe = color('#b8bcbc'), grate = b.top - 0.46;
  b.roofHeight = (x, z) => pip(x, z, inner) ? grate : b.top;
  addWalls(trim, b.ring, b.base, b.top, pipe, 1);
  addWalls(trim, inner, grate, b.top, color('#5a6669'), -1);
  addWalls(trim, flange, b.top - 0.27, b.top, pipe, 1);
  addFlatPoly(roof, flange, [inner], b.top, color('#d0cfcb'));
  addFlatPoly(roof, flange, [b.ring], b.top - 0.27, pipe, false);
  addFlatPoly(roof, inner, null, grate, color('#333b40'));
}

function vassarEntrance(world, lab, stone, trim, glass, paving) {
  const f = face(56.5, -273.7, 65.1, -279.4), W = f.length, center = W / 2;
  const aluminum = color('#a2a6a6'), jamb = color('#777f81'), frame = color('#424b4f');
  // The Picower entrance is a double-height glazed portal. The mapped
  // entrance mass stops at the first slab. Return the metal frame around
  // the upper panes to the recessed laboratory glazing.
  const top = 12.65, landing = 1.04, head = top - 1.12;
  const [x, , z] = f.at(center, 2.65, landing);
  world.bcsAtrium.entrance = { x, z, heading: Math.atan2(f.nx, f.nz), level: landing };
  for (const u of [0.44, W-0.44]) {
    box(trim, f, u, 0.38, (landing+head)/2, .88, 1.53, head-landing, jamb);
    addSolid(world, rectangle(f,u-.44,u+.44,-.385,1.145), landing, head, '', 'Picower portal pier');
  }
  box(trim, f, center, .38, (head+top)/2, W, 1.53, top-head, aluminum);
  addSolid(world, rectangle(f,0,W,-.385,1.145), head, top, '', 'Picower portal lintel');
  sign(lab, f, center, 1.15, (head+top)/2, 'THE PICOWER INSTITUTE', 6.22, .61, '#f0eee6', '#787c7c');
  const light = color('#98adb2');
  const bay = (W-1.76)/6;
  for (let i=0;i<6;i++) {
    const left=.88+i*bay, right=left+bay;
    for (let j=0;j<4;j++) {
      const lo=landing+j*(head-landing)/4, hi=landing+(j+1)*(head-landing)/4;
      panel(glass,f,left,right,.13,lo,hi,color(j===0?'#47616a':'#617c84').multiplyScalar(.85+.29*hash1(i+j*4.37)));
      box(trim,f,(left+right)/2,.19,lo+.05,bay,.15,.10,frame);
    }
    box(trim,f,left,.21,(head+landing)/2,.069,.20,head-landing,jamb);
    if (i===0 || i===5) continue;
    box(trim,f,(left+right)/2,.24,landing+1.05,bay-.08,.13,.09,light);
    const u = i%2 ? right-.14 : left+.14;
    box(trim,f,u,.34,landing+1.08,.044,.055,.53,aluminum);
    box(trim,f,(left+right)/2,.26,landing+.14,bay-.06,.076,.21,jamb);
  }
  box(trim,f,W-.88,.21,(head+landing)/2,.069,.20,head-landing,jamb);
  // Back of the glazed section above the mapped vestibule.
  const upper = rectangle(f,.865,W-.865,-1.92,.09);
  addSolid(world,upper,6,head,'','Picower upper glazing');
  addWalls(trim,upper,6,head,frame,1);
  addFlatPoly(trim,upper,null,6,frame,false);
  const lid=rectangle(f,0,W,-1.92,-.385);
  plate(trim,lid,top,top-head,aluminum);
  addSolid(world,lid,head,top,'','Picower portal cap');

  const footprint = (corners) => corners.flatMap(([u, v]) => {
    const [x, , z] = f.at(u, v, 0);
    return [x, z];
  });
  // The front approach is a raised terrace set back from the curb. Both stairs reach the same landing.
  const terrace = footprint([[0.02, -0.16], [W, -0.16], [W + 0.17, 1.87], [32.75, 2.98],
    [34.12, 3.77], [31.03, 7.92], [37.05, 7.92], [37.05, 10.31], [31.03, 10.31],
    [30.70, 12.64], [10.35, 12.74], [7.42, 9.48], [7.42, 8.33], [0.02, 8.33]]);
  plate(paving, terrace, landing, landing, color('#bdb6a7'));
  addSolid(world, terrace, 0, landing, '', 'Picower entrance terrace');
  world.addWalkSurface(terrace, landing);
  const lawns = [footprint([[10.80, 3.14], [10.69, 5.77], [7.67, 5.53], [7.57, 9.21], [32.58, 3.74], [32.56, 3.02]]),
    footprint([[30.58, 7.42], [30.54, 12.41], [10.66, 12.49], [10.65, 11.78]])];
  for (const lawn of lawns) plate(paving, lawn, landing + 0.12, 0.12, color('#6d7650'));

  for (const [u0, u1, inner, outer] of [[0.02, 7.42, 8.33, 10.72], [31.03, 37.05, 10.31, 12.66]]) {
    const steps = 6, mid = (u0 + u1) / 2, width = u1 - u0;
    for (let i = 0; i < steps; i++) {
      const v1 = THREE.MathUtils.lerp(outer, inner, i / steps);
      const v0 = THREE.MathUtils.lerp(outer, inner, (i + 1) / steps);
      const height = landing * (i + 1) / steps;
      const tread = rectangle(f, u0, u1, v0, v1);
      plate(paving, tread, height, height, color(i % 2 ? '#c2b9ab' : '#c9c1b2'));
      addSolid(world, tread, 0, height, '', 'Vassar entry stair');
      world.addWalkSurface(tread, height);
      box(trim, f, mid, v1 - 0.035, height + 0.014, width - 0.11, 0.062, 0.026, color('#90877a'));
    }
    for (const u of [u0 + 0.20, u1 - 0.2]) {
      const a = new THREE.Vector3(...f.at(u, outer, 0.88));
      const b = new THREE.Vector3(...f.at(u, inner, landing + 0.82));
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, a.distanceTo(b), 8),
        new THREE.MeshStandardMaterial({ color: '#6d7474', metalness: 0.51, roughness: 0.43 }));
      tube.position.addVectors(a, b).multiplyScalar(0.5);
      tube.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
      lab.add(tube);
      for (const [v, y] of [[outer, 0.44], [(outer + inner) / 2, 0.92], [inner, landing + 0.42]]) {
        box(trim, f, u, v, y, 0.055, 0.055, 0.88, jamb);
      }
      for (let i = 0; i < steps; i++) {
        const from = THREE.MathUtils.lerp(outer, inner, i / steps);
        const to = THREE.MathUtils.lerp(outer, inner, (i + 1) / steps);
        barrier(world, f.at(u, from, 0), f.at(u, to, 0), landing * i / steps,
          0.88 + (landing - 0.06) * (i + 1) / steps, 0.054);
      }
    }
  }
}

// Site footprint, MassGIS 2025 orthophotography, and MIT and Charles Correa's elevation photographs.
function buildBrainAndCognitiveSciences(world, group) {
  if (!world.byRef.has('46')) return;
  const lab = new THREE.Group();
  lab.name = '46 Brain and Cognitive Sciences Complex';
  group.add(lab);
  const stone = new Acc(), trim = new Acc(), glass = new Acc(), roof = new Acc(), paving = new Acc(true, 4.1);
  const parts = world.byRef.get('46').parts.slice();
  for (const b of parts) {
    const src = world.data.B[b.i];
    if (!src) continue;
    if (src.mat === 'metal' && b.top === 48.5) {
      roofExhaust(roof, trim, b);
      continue;
    }
    if (src.labEntry) {
      mainStreetEntry(b, glass, trim, roof);
      continue;
    }
    if (src.labFront) {
      mainStreetFront(world, stone, trim, glass, roof, b);
      // Start with the west return at Albany. The first seven faces
      // already have their own Main Street and Albany Street elevations.
      exposedFaces(b.ring, (f, edge) => {
        if (edge >= albanyCurve.length) slottedWing(stone, glass, trim, f, 5.90, b.top - 0.05, 0);
      });
      continue;
    }
    if (b.base === 40 && b.top === 43) {
      plate(roof, b.ring, b.top, 0.23, color('#6f7372'));
      addWalls(stone, b.ring, b.base, b.top - 0.19, color('#adaaa1'), 1);
      continue;
    }
    if (b.base === 35.5 && b.top === 40 && b.area > 400) {
      const base = 5.98;
      const mass = [...b.ring];
      addSolid(world, mass, base, b.base, '', 'Building 46 upper laboratory block');
      addFlatPoly(roof, mass, null, base, color('#817f75'), false);
      plate(roof, mass, b.top, 0.18, color('#8c8d87'));
      exposedFaces(mass, (f) => {
        slottedWing(stone, glass, trim, f, base, b.top - 0.05);
      });
      continue;
    }
    if (src.fill) {
      // The 21 cm spanning slab is thinner than the default minimum height
      // for mapped solids. Match the roof and collision to the portal fascia.
      if (b.base > 0) b.wallTop = b.top = src.h;
      plate(roof, b.ring, b.top, b.base > 0 ? b.top - b.base : 0.18, color('#aeaaa0'));
      if (b.base > 0) continue;
      exposedFaces(b.ring, (f) => {
        for (const [lo, hi] of uncoveredInfillSpans(f)) {
          curtainWall(glass, trim, f, lo, hi, 0.028, 0.12, b.top - 0.15, false);
          panel(stone, f, lo, hi, 0.003, -0.02, 0.12, color('#aea79a'));
        }
      });
      continue;
    }
    if (b.top === 6) {
      plate(roof, b.ring, 6, 0.18, color('#aaa9a2'));
      exposedFaces(b.ring, (f) => {
        if (f.nz > 0.35 && f.length > 8.5) return;
        ashlarFace(stone, trim, f, 0, f.length, 0.029, 0.04, b.top - 0.19);
      });
      continue;
    }
    plate(roof, b.ring, b.top, 0.17, color(src.mat === 'glass' ? '#848c8c' : '#a4a196'));
    if (src.mat === 'glass') {
      exposedFaces(b.ring, (f) => laboratoryFront(stone, trim, glass, f, b.top));
    } else if (b.area > 500 && b.cx < 52) {
      exposedFaces(b.ring, (f) => vassarLimestoneWing(stone, trim, glass, f, b.top));
    } else if (b.area > 125 && b.cx > 65) {
      exposedFaces(b.ring, (f) => slottedWing(stone, glass, trim, f, b.base, b.top - 0.02));
    } else {
      exposedFaces(b.ring, (f) => ashlarFace(stone, trim, f, 0, f.length, 0.03, b.base, b.top - 0.02));
    }
  }
  albanyStreetFront(world, stone, trim, glass, roof);
  atriumSkylight(world, lab, roof, trim, glass);
  vassarEntrance(world, lab, stone, trim, glass, paving);

  // The long low hedge and banks of bicycle racks line the glass labs along Vassar.
  const promenade = face(72.26, -269.13, 89.06, -280.27);
  const racks = new Acc();
  for (let u = 2.3; u < promenade.length - 2; u += 1.05) {
    for (const offset of [-0.25, 0.25]) box(racks, promenade, u + offset, 0.68, 0.42, 0.038, 0.039, 0.84, color('#5b615e'));
    box(racks, promenade, u, 0.68, 0.85, 0.55, 0.042, 0.044, color('#5b615e'));
  }
  const shrub = new THREE.IcosahedronGeometry(1, 1);
  const shrubMaterial = new THREE.MeshStandardMaterial({ roughness: 0.98, flatShading: true });
  const shrubMesh = new THREE.InstancedMesh(shrub, shrubMaterial, Math.floor((promenade.length - 2.4) / 0.37) + 1);
  const matrix = new THREE.Matrix4();
  const scaled = new THREE.Vector3();
  const pos = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  let j = 0;
  for (let u = 1.2; u < promenade.length - 1.2; u += 0.37) {
    const n = hash1(u * 2.2), spread = 0.34 + n * 0.27;
    pos.set(...promenade.at(u, -1.15, 1.35 + n * 0.19));
    scaled.set(spread, spread * 0.83, spread * 0.88);
    shrubMesh.setMatrixAt(j, matrix.compose(pos, rotation, scaled));
    shrubMesh.setColorAt(j++, color('#60794c').multiplyScalar(0.82 + n * 0.26));
  }
  shrubMesh.count = j;
  shrubMesh.receiveShadow = shrubMesh.castShadow = true;
  lab.add(shrubMesh);
  mesh(lab, racks, { metalness: 0.48 }, true);
  mesh(lab, paving, { map: world.groundTex?.concrete?.map ?? null, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -10 });
  mesh(lab, stone, { side: THREE.DoubleSide }, true);
  mesh(lab, trim, { side: THREE.DoubleSide }, true);
  mesh(lab, glass, { side: THREE.DoubleSide, roughness: 0.37, metalness: 0.20 });
  mesh(lab, roof, { side: THREE.DoubleSide }, true);
  drawTrack(world, lab);
}

export function buildNorthCampusBuildings(world) {
  const group = new THREE.Group();
  group.name = 'North Campus surveyed buildings';
  world.group.add(group);
  buildAlbanyGarage(world, group);
  buildBrainAndCognitiveSciences(world, group);
  return group;
}
