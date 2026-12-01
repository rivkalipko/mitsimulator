import * as THREE from 'three';
import { Acc, STEP, addBox, addFlatPoly, addWalls, pip } from './world.js';
import { mountWindowFrame } from './west-campus-buildings.js';
import { memorialApartmentSections, memorialBalconyFootprints } from './memorial-apartment-survey.js';

const NAME = '100 Memorial Drive Apartments';
const REF = '100MD';
const slab = new THREE.Color('#a9a997');
const concrete = new THREE.Color('#9b9d8d');
const metal = new THREE.Color('#b4b5a7');
const glass = new THREE.Color('#536866');
const deckStart = 3.25;
const floorSpacing = 3.04;
const awning = 32.70;

export function prepareMemorialApartments(data) {
  if (!data.B.some((part) => part.n === NAME && !part.ref)) return;
  data.B = data.B.filter((part) => part.n !== NAME &&
    !(part.p[0] === 530.6 && part.p[1] === -65.6 && part.h === 36));
  for (const [m, h, p, o] of memorialApartmentSections) {
    data.B.push({ n: NAME, ref: REF, k: 'apartments', mat: 'brick', rc: '#aeaaa0', part: 1, m, h, p, o });
  }
}

function edgeRail(world, trim, infill, a, b, y) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const length = Math.hypot(dx, dz), angle = Math.atan2(-dz, dx);
  const at = (t, height) => [a[0] + dx * t, height, a[1] + dz * t];
  for (const height of [0.13, 1.03]) addBox(trim, ...at(0.5, y + height), length, 0.042, 0.045, angle, metal);
  const bays = Math.max(1, Math.round(length / 1.28));
  for (let i = 0; i <= bays; i++) addBox(trim, ...at(i / bays, y + 0.53), 0.036, 1.04, 0.043, angle, metal);
  infill.quad(at(0, y + 0.13), at(0, y + 1.01), at(1, y + 1.01), at(1, y + 0.13), metal);
  world.addRail(a[0], a[1], b[0], b[1], y, y + 1.05, 0.075);
}

export function buildMemorialApartments(world, group) {
  if (!world.byRef.has(REF)) return;
  const structure = new Acc(), trim = new Acc(), glazing = new Acc(), infill = new Acc();
  for (const ring of memorialBalconyFootprints) {
    let a = ring.slice(0, 2), b = ring.slice(2, 4), c = ring.slice(4, 6), d = ring.slice(6, 8);
    const length = Math.hypot(d[0] - a[0], d[1] - a[1]);
    let tx = (d[0] - a[0]) / length, tz = (d[1] - a[1]) / length;
    if ((b[0] - a[0]) * -tz + (b[1] - a[1]) * tx < 0) {
      [a, b, c, d] = [d, c, b, a];
      tx = -tx;
      tz = -tz;
    }
    const f = { x: a[0], z: a[1], tx, tz, nx: -tz, nz: tx };
    const wallPoint = (t, y) => [a[0] + tx * t + f.nx * 0.027, y, a[1] + tz * t + f.nz * 0.027];
    const panelCount = Math.max(2, Math.round(length / 1.52));
    for (let y = deckStart; y + 1.95 < awning; y += floorSpacing) {
      addWalls(structure, ring, y - 0.19, y, concrete, 1);
      addFlatPoly(structure, ring, null, y, slab);
      addFlatPoly(structure, ring, null, y - 0.19, concrete, false);
      edgeRail(world, trim, infill, a, b, y);
      edgeRail(world, trim, infill, b, c, y);
      edgeRail(world, trim, infill, c, d, y);
      const first = length * 0.05, doorWidth = length * 0.90 / panelCount;
      for (let i = 0; i < panelCount; i++) {
        const left = first + i * doorWidth + 0.025, right = left + doorWidth - 0.048;
        mountWindowFrame(trim, f, left, right, y + 0.10, y + 2.42, 0.023, metal);
        glazing.quad(wallPoint(left + 0.042, y + 0.14), wallPoint(right - 0.042, y + 0.14),
          wallPoint(right - 0.042, y + 2.37), wallPoint(left + 0.042, y + 2.37), glass);
      }
    }
    addWalls(structure, ring, awning - 0.22, awning, concrete, 1);
    addFlatPoly(structure, ring, null, awning, slab);
    addFlatPoly(structure, ring, null, awning - 0.22, concrete, false);
  }
  (world.extraGround ??= []).push((x, z, y) => {
    if (x < 460 || x > 596 || z < -90 || z > -15 || !memorialBalconyFootprints.some((ring) => pip(x, z, ring))) return null;
    if (y + STEP >= awning) return awning;
    const floor = Math.floor((y + STEP - deckStart) / floorSpacing);
    const height = deckStart + floor * floorSpacing;
    return floor >= 0 && height + 1.95 < awning ? height : null;
  });
  for (const [acc, name, options] of [
    [structure, 'Memorial Drive balcony slabs', { roughness: 0.9 }],
    [trim, 'Memorial Drive balcony rail and sash frames', { roughness: 0.60, metalness: 0.15 }],
    [glazing, 'Memorial Drive balcony doors', { roughness: 0.36, metalness: 0.14, side: THREE.DoubleSide }],
    [infill, 'Memorial Drive balcony railing panels', { roughness: 0.75, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide }],
  ]) {
    const mesh = new THREE.Mesh(acc.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, ...options }));
    mesh.name = name;
    mesh.receiveShadow = true;
    mesh.castShadow = acc === structure;
    group.add(mesh);
  }
}
