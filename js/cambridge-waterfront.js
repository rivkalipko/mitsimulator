import * as THREE from 'three';
import { Acc, WATER_Y, addBox, addFlatPoly, addWalls, pip } from './world.js';

// Dock traces from the 2025 MassGIS aerial, dockage inventory from CRYC, and
// Harvard Athletics' description of the barge and its two strings of floats.
const club = 'Charles River Yacht Club';
const sailing = 'Harvard Sailing Center';
export const CAMBRIDGE_WATERFRONT_REFS = ['HARVARD-SAILING'];
const [sailingRef] = CAMBRIDGE_WATERFRONT_REFS;
const floatY = WATER_Y + 0.60;
const wood = new THREE.Color('#a39a81');
const edge = new THREE.Color('#746d5e');
const dockRubber = new THREE.Color('#4c514e');
const handrail = new THREE.Color('#79807a');

const yachtStrings = [
  { a: [528.4, 74.3], b: [588.4, 50.7], width: 2.55, fingers: [0, 9.5, 17.9, 27.8, 36.8, 46.1, 55.4], inshore: 9.4, offshore: 10.5 },
  { a: [581.0, 29.9], b: [657.0, -2.0], width: 2.75, fingers: [13, 20.8, 28.5, 35.5, 42.6, 49.5, 56.9, 63.7, 70.7, 77], offshore: 13.3 },
  { a: [670.5, 23.1], b: [721.0, 1.4], width: 2.40, fingers: [12.2, 24.0, 36.0, 47.4], inshore: 13.4, offshore: 10.7 },
];

const yachtLinks = [
  [[581.0, 29.9], [595.9, 60.0], 2.95],
  [[595.9, 60.0], [606.6, 55.5], 2.88],
  [[657.0, -2.0], [674.3, 35.0], 2.83],
  [[714.8, -11.8], [725.9, 12.7], 2.25],
  [[586.6, 26.1], [615.4, 13.9], 11.75],
];

const harvardDeck = [792.6,-61.8, 830.35,-80.0, 834.8,-71.45, 795.9,-53.55];
const harvardApron = [754.8,-56.7, 760.6,-44.2, 781.8,-53.7, 776.3,-66.1];

function segment(a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz);
  const tx = dx / length, tz = dz / length;
  return { length, point: (along, across = 0) => [a[0] + along * tx - across * tz, a[1] + along * tz + across * tx] };
}

function ribbon(f, start, end, firstSide, secondSide) {
  return [f.point(start, firstSide), f.point(end, firstSide), f.point(end, secondSide), f.point(start, secondSide)].flat();
}

function addFloat(acc, supports, shapes, ring, top = floatY) {
  addFlatPoly(acc, ring, null, top, wood);
  addWalls(supports, ring, top - 0.39, top, edge, 1);
  shapes.push({ ring, height: () => top });
}

function boardwalk(acc, supports, shapes, a, b, width) {
  const f = segment(a, b), half = width * 0.5;
  addFloat(acc, supports, shapes, ribbon(f, 0, f.length, -half, half));
  for (let i = 0.38; i < f.length - 0.38; i += 0.76) {
    const color = wood.clone().multiplyScalar(0.88 + 0.085 * Math.sin(i * 4.95));
    addFlatPoly(acc, ribbon(f, i, i + 0.12, -half, half), null, floatY + 0.004, color);
  }
  for (const side of [-half, half]) for (let i = 1.4; i < f.length - 0.9; i += 5.2) {
    const [x, z] = f.point(i, side * 0.94);
    addBox(supports, x, floatY + 0.04, z, 0.16, 0.14, 0.14, 0, dockRubber);
  }
  return f;
}

function gangway(world, acc, supports, shapes, shore, dock, width) {
  const f = segment(shore, dock), half = width * 0.5, shoreY = 0.066;
  const level = (u) => THREE.MathUtils.lerp(shoreY, floatY, THREE.MathUtils.clamp(u / f.length, 0, 1));
  const point = (u, v, y) => { const [x, z] = f.point(u, v); return [x, y, z]; };
  const ring = ribbon(f, 0, f.length, -half, half);
  acc.quad(point(0, -half, shoreY), point(0, half, shoreY), point(f.length, half, floatY), point(f.length, -half, floatY), edge);
  shapes.push({ ring, height: (x, z) => {
    const a = f.point(0), b = f.point(f.length);
    return level(((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / f.length);
  } });
  for (const side of [-half, half]) {
    for (let u = 0.2; u <= f.length; u += 0.81) {
      const [x, z] = f.point(u, side);
      addBox(supports, x, level(u) + 0.42, z, 0.052, 0.84, 0.052, 0, handrail);
    }
    for (let u = 0; u < f.length; u += 0.77) {
      const end = Math.min(f.length, u + 0.77), midpoint = (u + end) * 0.5;
      const [x, z] = f.point(midpoint, side), [bx, bz] = f.point(end, side), [ax, az] = f.point(u, side);
      addBox(supports, x, level(midpoint) + 0.83, z, end - u + 0.018, 0.062, 0.055, Math.atan2(az - bz, bx - ax), handrail);
    }
    world.addRail(...f.point(0, side), ...f.point(f.length, side), floatY, shoreY + 0.88, 0.095);
  }
}

function harvardShoreRail(world, acc) {
  const green = new THREE.Color('#407e78');
  for (const [a,b] of [[[744.2,-56.2],[768.75,-66.66]], [[771.8,-67.93],[835.3,-94.9]]]) {
    const f = segment(a,b), [x,z] = f.point(f.length / 2);
    const rotation = Math.atan2(a[1] - b[1], b[0] - a[0]);
    for (const y of [0.21, 1.03]) addBox(acc, x, y, z, f.length, 0.061, 0.067, rotation, green);
    for (let u = 0.05; u < f.length; u += 0.19) {
      const [px,pz] = f.point(u);
      addBox(acc, px, 0.62, pz, 0.032, 0.83, 0.040, rotation, green);
    }
    for (let u = 0.11; u < f.length; u += 2.13) {
      const [px,pz] = f.point(u);
      addBox(acc, px, 0.57, pz, 0.113, 1.09, 0.113, rotation, green);
    }
    world.addRail(...a, ...b, 0.05, 1.11, 0.12);
  }
}

function yacht(hulls, trim, start, bow, width, length, white, cover) {
  const f = segment(start, bow);
  const points = [[0,-0.43],[0.17,-0.50],[0.62,-0.48],[0.84,-0.29],[1,0],[0.84,0.29],[0.62,0.48],[0.17,0.50],[0,0.43]];
  const ring = points.flatMap(([along, across]) => f.point(along * length, across * width));
  const motorboat = width > 2.3;
  const top = floatY + (motorboat ? 0.38 : 0.11);
  addFlatPoly(hulls, ring, null, top, white);
  addWalls(hulls, ring, WATER_Y - 0.10, top, white.clone().multiplyScalar(0.76), 1);
  const cabin = ribbon(f, length * 0.23, length * 0.57, -width * 0.34, width * 0.34);
  addFlatPoly(trim, cabin, null, top + 0.014, cover);
  if (motorboat) {
    const [x,z] = f.point(length * 0.52), [nx,nz] = f.point(length * 0.72);
    addBox(trim, x, top + 0.23, z, length * 0.33, 0.46, width * 0.64, Math.atan2(z - nz, nx - x), white.clone().multiplyScalar(0.93));
    addBox(trim, nx, top + 0.15, nz, length * 0.11, 0.24, width * 0.57, Math.atan2(z - nz, nx - x), cover);
  }
}

export function prepareCambridgeWaterfront(data) {
  for (const part of data.B) {
    if (part.n === club) Object.assign(part, { h: 3.65, m: floatY, c: '#b6ad98', rc: '#e4dfd0' });
    if (part.n === sailing) Object.assign(part, { m: floatY, ref: sailingRef });
    // The small footprint at the road is the landing of the covered access
    // gangway, and shares the elevation of the floating platform.
    if (!part.n && part.p.length === 12 && part.p[0] === 771.9 && part.p[1] === -63.4) {
      Object.assign(part, { h: floatY, m: floatY - 0.50, ref: sailingRef, part: 1 });
    }
  }
  // The surveyed ramp below replaces the level bridge in the map export.
  const oldGangway = data.R.findIndex((path) => path.b && path.k === 'footway' && path.p.length === 6
    && path.p[0] === 770 && path.p[1] === -67.9 && path.p[4] === 771.9 && path.p[5] === -63.4);
  if (oldGangway >= 0) data.R.splice(oldGangway, 1);
}

function sailingCladding() {
  const size = 48, pixels = new Uint8Array(size * size * 4);
  for (let z = 0; z < size; z++) for (let x = 0; x < size; x++) {
    const joint = (x + z) % 12;
    const shade = joint === 0 ? 154 : joint === 1 ? 193 : 234;
    pixels.set([shade, shade, shade, 255], (z * size + x) * 4);
  }
  const texture = new THREE.DataTexture(pixels, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function buildSailingExterior(world, root, supports, trim) {
  const parts = world.byRef.get(sailingRef)?.parts;
  const house = parts?.find((p) => p.name === sailing);
  if (!house) return;
  const boards = new Acc(true);
  const white = new THREE.Color('#e3e0d8'), bronze = new THREE.Color('#a39989');
  const siding = new THREE.Color('#aeb0aa'), glass = new THREE.Color('#596566');
  const fascia = Array.from(house.ring, (value, i) => {
    const center = i % 2 ? house.cz : house.cx;
    return center + (value - center) * 1.052;
  });
  addWalls(boards, house.ring, floatY, house.top - 1.12, siding, 1, 0, 1.2, 1.2);
  addWalls(supports, fascia, house.top - 1.18, house.top, white, 1);
  addFlatPoly(supports, fascia, null, house.top, new THREE.Color('#a6a9a6'));
  addFlatPoly(supports, fascia, null, house.top - 1.18, white.clone().multiplyScalar(0.78), false);

  const west = segment([755.8,-56.1], [760.8,-45.3]);
  const waterview = segment([760.8,-45.3], [780,-53.9]);
  const fixture = (f, u, y, width, height, depth, c) => {
    const [x,z] = f.point(u, depth * 0.42 + 0.015);
    const [ax,az] = f.point(0), [bx,bz] = f.point(1);
    addBox(trim, x, y, z, width, height, depth, Math.atan2(az-bz,bx-ax), c);
  };
  for (const u of [7.86, 8.55]) fixture(west, u, floatY + 0.97, 0.66, 1.94, 0.070, bronze);
  fixture(west, 8.205, floatY + 1.99, 1.62, 0.11, 0.38, new THREE.Color('#555b59'));
  fixture(west, 6.03, floatY + 4.86, 0.36, 0.29, 0.21, new THREE.Color('#626766'));
  for (const u of [9.5, 10.85, 12.20, 13.55, 14.90, 16.25, 17.60]) {
    fixture(waterview, u, house.top - 1.80, 1.22, 0.72, 0.028, glass);
  }
  const mesh = new THREE.Mesh(boards.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, map: sailingCladding(), roughness: 0.88 }));
  mesh.name = 'Harvard Sailing Center diagonal cladding';
  mesh.castShadow = mesh.receiveShadow = true;
  root.add(mesh);
}

export function buildCambridgeWaterfront(world, parent) {
  const deck = new Acc(), supports = new Acc(), hulls = new Acc(), trim = new Acc();
  const floors = [];
  const root = new THREE.Group();
  root.name = 'Charles River Yacht Club and Harvard Sailing Center floats';
  parent.add(root);
  const strings = yachtStrings.map(({ a, b, width, fingers, inshore = 0, offshore = 0 }) => {
    const f = boardwalk(deck, supports, floors, a, b, width);
    for (const t of fingers) boardwalk(deck, supports, floors, f.point(t, -inshore), f.point(t, offshore), 1.35);
    return f;
  });
  for (const [a, b, width] of yachtLinks) boardwalk(deck, supports, floors, a, b, width);
  gangway(world, deck, supports, floors, [578.3, 18.8], [585.7, 26.7], 1.73);
  const offWhite = new THREE.Color('#eae6d7'), warmWhite = new THREE.Color('#d9d6c6');
  const blue = new THREE.Color('#5b7279'), slate = new THREE.Color('#65665f');
  const placeRow = (f, start, end, step, side, depth, big) => {
    for (let u = start, i = 0; u < end; u += step, i++) {
      if ((i === 4 || i === 9) && big) continue;
      const width = big ? 2.55 + 0.24 * (i % 4) : 1.30;
      const length = big ? 8.70 + 0.89 * (i % 5) : 3.12;
      yacht(hulls, trim, f.point(u, side * (depth + length)), f.point(u, side * depth), width, length,
        i % 4 === 1 ? warmWhite : offWhite, i % 3 ? slate : blue);
    }
  };
  placeRow(strings[1], 8.1, 81.5, 4.26, 1, 1.70, true);
  placeRow(strings[2], 4.5, 53.2, 4.74, -1, 1.68, true);
  yacht(hulls, trim, strings[0].point(46.2,-9.6), strings[0].point(46.2,-1.8), 2.6, 7.8, warmWhite, slate);
  for (const along of [52, 75]) yacht(hulls, trim, strings[1].point(along-10,-4.8), strings[1].point(along,-4.8), 3.12, 10, offWhite, blue);

  addFloat(deck, supports, floors, harvardApron);
  addFloat(deck, supports, floors, harvardDeck);
  boardwalk(deck, supports, floors, [779.55,-55.35], [795.8,-61.6], 2.2);
  gangway(world, deck, supports, floors, [770.0,-68.15], [771.60,-63.78], 1.35);
  boardwalk(deck, supports, floors, [766.8,-46.85], [769.3,-41.71], 3.00);
  const sailingLine = segment([795.8,-59.2], [832.35,-75.75]);
  placeRow(sailingLine, 0.6, 40, 1.61, -1, 0.56, false);
  placeRow(sailingLine, 0.55, 40, 1.61, 1, 0.56, false);
  buildSailingExterior(world, root, supports, trim);
  harvardShoreRail(world, supports);

  for (const [acc, name, roughness] of [[deck, 'Timber dock boards', 0.81], [supports, 'Dock edges and boathouse fascia', 0.89], [hulls, 'Moored hulls', 0.42], [trim, 'Boat and boathouse fittings', 0.53]]) {
    const mesh = new THREE.Mesh(acc.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness }));
    mesh.name = name;
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    root.add(mesh);
  }
  (world.extraGround ??= []).push((x, z) => {
    if (x < 522 || x > 836 || z < -82 || z > 87) return null;
    let y = null;
    for (const { ring, height } of floors) if (pip(x, z, ring)) y = Math.max(y ?? -Infinity, height(x, z));
    return y;
  });
  return root;
}
