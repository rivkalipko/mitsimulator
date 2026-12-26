import * as THREE from 'three';
import { Acc, addBox } from './world.js';
import { textTexture } from './textures.js';

const heading = Math.atan2(1308.9 - 1249.6, 721.7 - 562.6);
const c = Math.cos(heading), s = Math.sin(heading);
const at = (u, v) => [562.6 + u * c + v * s, 1308.9 - u * s + v * c];

// The sidewalk along Boylston enters the Hynes frontage near the drop-off
// loop and passes behind the line of the upper gable. Keep the full gable
// and canopy, recess only the ground floor, and support it on masonry piers.
function hynesArcade(buildings) {
  const front = buildings.find(b => b.n === 'Hynes Convention Center' && b.r === 'gabled' &&
    b.p[0] === 562.6 && b.p[1] === 1308.9);
  if (!front || front.m) return;
  const base = { n: front.n, k: front.k, part: 1, c: front.c, h: 3.6 };
  front.m = base.h;
  buildings.push({ ...base, p: [
    ...front.p.slice(0, 14), ...at(167, 0), ...at(167, 3.9), ...at(70, 3.9), ...at(70, 0),
  ] });
  // Leave both diagonal approaches and the Gloucester Street crossing open.
  for (let u = 80; u <= 157; u += 7) {
    buildings.push({ ...base, c: '#bfb9ae', p: [
      ...at(u - .28, .06), ...at(u + .28, .06), ...at(u + .28, .55), ...at(u - .28, .55),
    ] });
  }
}

export function buildHynesEntrance(world) {
  if (!world.data.B.some(b => b.n === 'Hynes Convention Center' && b.r === 'gabled' && b.m === 3.6)) return;
  const windows = new Acc(), trim = new Acc();
  const dark = new THREE.Color('#293940'), aluminum = new THREE.Color('#b5c1c1');
  const glass = new THREE.Color('#46636f'), transom = new THREE.Color('#7193a0');
  const panel = (acc, u, v, y, width, height, depth, color) => {
    const [x, z] = at(u, v);
    addBox(acc, x, y, z, width, height, depth, heading, color);
  };
  // Center the three pairs of doors on the Gloucester Street crosswalk.
  for (const center of [83.5, 97.5, 111.5, 125.5, 140.45, 153.5]) {
    const entry = center === 140.45, bays = entry ? 10 : 6, w = 1.23;
    const low = entry ? .13 : .65, left = center - bays * w / 2;
    for (let i = 0; i < bays; i++) {
      const u = left + (i + .5) * w;
      panel(windows, u, 3.86, (low + 2.43) / 2, w, 2.43 - low, .05, glass);
      panel(windows, u, 3.86, 2.80, w, .74, .05, transom);
      if (entry && i >= 2 && i < 8) {
        panel(trim, u, 3.79, 1.05, w, .09, .06, aluminum);
        panel(trim, u + (i % 2 ? -.47 : .47), 3.75, 1.09, .045, .53, .07, aluminum);
      }
    }
    for (let i = 0; i <= bays; i++) panel(trim, left + i * w, 3.82, (low + 3.17) / 2, .065, 3.17 - low, .12, dark);
    for (const y of [low, 2.43, 3.17]) panel(trim, center, 3.81, y, bays * w + .11, .09, .15, dark);
  }
  // Return the sign to the outer fascia of the existing drop-off canopy.
  panel(trim, 140.45, -4.63, 3.09, 11.28, .94, .28, dark);
  const group = new THREE.Group();
  group.name = 'Hynes Convention Center Boylston arcade';
  for (const acc of [trim, windows]) {
    const mesh = new THREE.Mesh(acc.geometry(), new THREE.MeshStandardMaterial({
      vertexColors: true, metalness: .32, roughness: acc === trim ? .58 : .19,
    }));
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(11.2, .88), new THREE.MeshBasicMaterial({
    map: textTexture('HYNES CONVENTION CENTER', {
      w: 1152, h: 96, font: '600 64px Arial, sans-serif', color: '#fffbe9', bg: '#213347',
    }),
  }));
  const [x, z] = at(140.45, -4.78);
  sign.position.set(x, 3.09, z);
  sign.rotation.y = heading + Math.PI;
  group.add(sign);
  world.group.add(group);
}

export function prepareBostonEastPaths(data) {
  hynesArcade(data.B);
  // Turn around the southwest corner at Fairfield and Beacon. Move the
  // shared stair landings together so every sidewalk stays connected.
  const landings = new Map([
    // The south corner of the Back Bay block is closest to the walk.
    ['57.9,1273.3', [57.04,1273.3]],
    ['709.1,771.4', [708.5, 772.6]], ['710,771.1', [708.8, 773.45]],
    ['710.6,772.6', [709.38, 775.05]], ['724.6,768', [725.25, 770.25]],
    ['724.9,768.7', [725.5, 770.96]],
  ]);
  for (const r of data.R) {
    const p = r.p;
    // Join the Esplanade stairs on their axis, then bend toward the abutment.
    if (r.k === 'path' && p[0] === 159.9 && p[1] === 837.7 && p[2] === 159) {
      p.splice(2, 4, 158.31, 833.35, 158.69, 831.58);
    }
    if (r.k !== 'footway' && r.k !== 'steps') continue;
    if (p[0] === 346.7 && p[1] === 1277.4 && p[2] === 376.8) {
      // Newbury Street bends around the station headhouse at Mass Ave.
      p.splice(2, 0, 351.1, 1273.55, 351.95, 1272.85, 355.7, 1271.53, 358, 1271.15, 365, 1270.8);
    }
    if (p[0] === 786.5 && p[1] === 1222.8 && p[2] === 788.9) {
      // The Prudential doors sit between the outer canopy and the rear wall.
      p.splice(2, 2, 787.27, 1225.52);
    }
    if (p[1] > 1190 || (p[0] >= 708 && p[0] < 726 && p[1] >= 768 && p[1] < 773)) {
      for (let i = 0; i < p.length; i += 2) {
        const node = landings.get(p[i] + ',' + p[i + 1]);
        if (node) [p[i], p[i + 1]] = node;
      }
    }
  }
}
