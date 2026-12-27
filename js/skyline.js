// Distant Boston skyline beyond the mapped area, placed at real coordinates.
import * as THREE from 'three';
import { Acc, addWalls, addFlatPoly, addBox, hash1 } from './world.js';
import { textTexture } from './textures.js';
import { skylineSuites, skylineLateUniform } from './skyline-night.mjs';

const LAT0 = 42.35962, LON0 = -71.09218, KX = Math.cos(LAT0 * Math.PI / 180) * 111320, KZ = 110540;
const P = (lat, lon) => [(lon - LON0) * KX, -(lat - LAT0) * KZ];

// [name, lat, lon, height m, width, depth, rotation deg, style, crown]
const TOWERS = [
  ['Prudential', 42.3471, -71.0825, 228, 50, 50, 30, 'modern', 'pru'],
  ['200 Clarendon', 42.3495, -71.0753, 241, 90, 32, 30, 'glass', 'slab'],
  ['111 Huntington', 42.3459, -71.0814, 168, 36, 36, 30, 'glass', 'crown'],
  ['One Dalton', 42.3468, -71.0847, 226, 34, 34, 10, 'glass', 'flat'],
  ['500 Boylston', 42.3505, -71.0729, 100, 60, 40, 30, 'modern', 'flat'],
  ['Copley Place', 42.3478, -71.0770, 110, 40, 40, 30, 'brick', 'flat'],
  ['Back Bay Hotel', 42.3487, -71.0801, 95, 34, 50, 30, 'concrete', 'flat'],
  ['Millennium Tower', 42.3557, -71.0598, 209, 34, 34, 12, 'glass', 'flat'],
  ['One Boston Place', 42.3576, -71.0590, 183, 40, 40, 0, 'concrete', 'flat'],
  ['Federal Reserve', 42.3529, -71.0555, 186, 50, 22, 20, 'modern', 'flat'],
  ['One Financial', 42.3536, -71.0573, 180, 44, 44, 40, 'glass', 'flat'],
  ['Winthrop Center', 42.3566, -71.0571, 211, 40, 40, 25, 'glass', 'flat'],
  ['State Street', 42.3519, -71.0569, 147, 40, 40, 0, 'glass', 'flat'],
  ['Custom House', 42.3594, -71.0534, 152, 18, 18, 0, 'limestone', 'clock'],
  ['Exchange Place', 42.3584, -71.0574, 155, 36, 36, 10, 'glass', 'flat'],
  ['One Lincoln', 42.3540, -71.0582, 155, 38, 38, 15, 'glass', 'flat'],
  ['Two International', 42.3554, -71.0535, 165, 42, 34, 30, 'concrete', 'flat'],
  ['100 Federal', 42.3550, -71.0569, 180, 34, 34, 0, 'modern', 'flat'],
  ['Russia Wharf', 42.3540, -71.0500, 120, 40, 30, 20, 'brick', 'flat'],
  ['Hub Tower', 42.3657, -71.0610, 152, 34, 30, 0, 'glass', 'flat'],
  ['Leverett Towers', 42.3672, -71.0670, 110, 30, 30, 30, 'brick', 'flat'],
  ['Charles River Plaza', 42.3618, -71.0690, 90, 50, 30, 30, 'concrete', 'flat'],
  ['West End tower', 42.3655, -71.0645, 120, 30, 30, 10, 'glass', 'flat'],
];

// Four-floor facade tiles produce conspicuous zigzags when a whole high-rise
// is only a few dozen pixels wide. Give the skyline one mipmapped light map
// spanning 64 floors. Adjacent offices share a switch and a lamp temperature.
function towerWindows() {
  const makeCanvas = () => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 512;
    const g = canvas.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512);
    return [canvas, g];
  };
  const [evening, g] = makeCanvas(), [late, l] = makeCanvas();
  const tones = ['#ffcc93', '#ead6bd', '#ffdfae', '#d4e1ff', '#cedbde'];
  for (const suite of skylineSuites(hash1)) {
    for (const ctx of suite.late ? [g,l] : [g]) {
      ctx.fillStyle = tones[suite.tone];
      for (const pane of suite.panes) {
        ctx.globalAlpha = pane.alpha;
        ctx.fillRect(pane.bay * 8 + 1, suite.floor * 8 + 2, 6, 4);
      }
    }
  }
  function texture(canvas) {
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.repeat.set(4 / 64, 4 / 64);
    return t;
  }
  return [texture(evening), texture(late)];
}

export function buildSkyline(scene, world) {
  const F = world.facades, mats = world.facadeMats;
  const accs = {}; const trim = new Acc();
  const lights = new Acc(), sign = new Acc(true);
  const C = (h) => new THREE.Color(h);
  for (const [name, lat, lon, h, w, d, rot, style, crown] of TOWERS) {
    const [x, z] = P(lat, lon);
    const a = rot * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    const corners = name === '200 Clarendon'
      ? [[-w / 2 - 6, -d / 2], [w / 2 - 6, -d / 2], [w / 2 + 6, d / 2], [-w / 2 + 6, d / 2]]
      : [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
    const ring = []; for (const [u, v] of corners) ring.push(x + u * c + v * s, z - u * s + v * c);
    const f = F[style]; const acc = accs[style] || (accs[style] = new Acc(true));
    const tint = style === 'glass' ? C(name === '200 Clarendon' ? '#9fc3e8' : '#d6e2ea') : C('#ffffff');
    const body = crown === 'pru' ? h * 0.82 : crown === 'clock' ? h * 0.55 : h;
    const offset = Math.floor(hash1(x) * 64) * f.bayW;
    const phase = Math.floor(hash1(z) * 16);
    const facade = (points, lo, hi) => addWalls(acc, points, lo, hi, tint, 1, offset, f.bays * f.bayW,
      f.floors * f.floorH, null, y => phase + y / (f.floors * f.floorH));
    facade(ring, 0, crown === 'pru' ? body + 10 : body);
    addFlatPoly(trim, ring, null, crown === 'pru' ? body + 20 : body, C('#6d6f72'));
    if (crown === 'pru') {
      // View Boston's glass observation floors, illuminated lettering and
      // recessed neck. One texture repeat per face, reading left to right.
      addWalls(lights, ring, body + 10, body + 12, C('#af9675'), 1);
      addWalls(sign, ring, body + 12, body + 20, tint, 1, 0, -w, 8, null, y => (y - body - 12) / 8);
      const neck = ring.map((p, i) => THREE.MathUtils.lerp(p, i % 2 ? z : x, 0.21));
      addWalls(lights, neck, body + 20, h - 8, C('#466295'), 1);
      addBox(trim, x, h - 4, z, w * 0.92, 8, d * 0.92, a, C('#8c939d'));
      addBox(trim, x, h + 35, z, 1.2, 70, 1.2, 0, C('#d23b2b'));
      // The warm cores cover roughly two pixels from the Cambridge bank.
      for (const y of [h + 35, h + 70]) addBox(lights, x, y, z, 3.4, 3.2, 3.4, a, C('#ff7254').multiplyScalar(3.3));
    } else if (crown === 'clock') {
      const ring2 = []; for (const [u, v] of corners) ring2.push(x + u * 0.8 * c + v * 0.8 * s, z - u * 0.8 * s + v * 0.8 * c);
      facade(ring2, body, h * 0.86);
      const tip = new THREE.ConeGeometry(d * 0.55, h * 0.16, 4).toNonIndexed(); tip.rotateY(Math.PI / 4 + a); tip.translate(x, h * 0.94, z);
      const pa = tip.attributes.position.array; for (let i = 0; i < pa.length; i += 9) trim.tri(pa[i], pa[i + 1], pa[i + 2], pa[i + 3], pa[i + 4], pa[i + 5], pa[i + 6], pa[i + 7], pa[i + 8], C('#5d7f71'));
    } else if (crown === 'crown') {
      // Open, illuminated ribs of 111 Huntington's crown.
      const silver = C('#8d9eb1');
      for (let k = 0; k < 12; k++) {
        const t = (k / 12) * Math.PI * 2;
        const point = (r, y, offset) => [x + Math.cos(t) * r - Math.sin(t) * offset, body + y, z + Math.sin(t) * r + Math.cos(t) * offset];
        for (const [r0, y0, r1, y1] of [[w * .44, 0, w * .44, 7], [w * .44, 7, w * .37, 13], [w * .37, 13, w * .22, 16]]) {
          lights.quad(point(r0, y0, .8), point(r0, y0, -.8), point(r1, y1, -.8), point(r1, y1, .8), silver);
        }
      }
    } else addBox(trim, x, body + 3, z, w * 0.4, 6, d * 0.4, a, C('#8b8e92'));
  }
  // Longfellow Bridge ("salt and pepper" towers) across the Charles
  const [l0x, l0z] = P(42.3627, -71.0779), [l1x, l1z] = P(42.3600, -71.0717);
  const L = Math.hypot(l1x - l0x, l1z - l0z), ux = (l1x - l0x) / L, uz = (l1z - l0z) / L, ang = Math.atan2(ux, uz);
  const stone = C('#9c9586');
  addBox(trim, (l0x + l1x) / 2, -0.2, (l0z + l1z) / 2, 30, 2.4, L, ang, stone);
  for (let k = 1; k < 11; k++) { const t = k / 11; addBox(trim, l0x + ux * L * t, -3, l0z + uz * L * t, 30, 4.5, 6, ang, C('#857f72')); }
  for (const t of [0.42, 0.58]) for (const sd of [-1, 1]) {
    const bx = l0x + ux * L * t - uz * sd * 13, bz = l0z + uz * L * t + ux * sd * 13;
    const tower = new THREE.CylinderGeometry(2.4, 3.0, 17, 12).toNonIndexed(); tower.translate(bx, 8.5, bz);
    const pa = tower.attributes.position.array; for (let i = 0; i < pa.length; i += 9) trim.tri(pa[i], pa[i + 1], pa[i + 2], pa[i + 3], pa[i + 4], pa[i + 5], pa[i + 6], pa[i + 7], pa[i + 8], C('#b3ab99'));
    const cap = new THREE.ConeGeometry(3.0, 5, 12).toNonIndexed(); cap.translate(bx, 19.5, bz);
    const pc = cap.attributes.position.array; for (let i = 0; i < pc.length; i += 9) trim.tri(pc[i], pc[i + 1], pc[i + 2], pc[i + 3], pc[i + 4], pc[i + 5], pc[i + 6], pc[i + 7], pc[i + 8], C('#6f6a60'));
  }
  const group = new THREE.Group();
  const [windows, lateWindows] = towerWindows();
  for (const [style, acc] of Object.entries(accs)) {
    const mat = mats[style].clone();
    mat.emissiveMap = windows;
    mat.customProgramCacheKey = () => 'skyline-evening-v1';
    mat.onBeforeCompile = sh => {
      sh.uniforms.uLateSkyline = { value: lateWindows };
      sh.uniforms.uLateSkylineMix = skylineLateUniform;
      sh.fragmentShader = 'uniform sampler2D uLateSkyline; uniform float uLateSkylineMix;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `
        #ifdef USE_EMISSIVEMAP
          vec3 evening = texture2D(emissiveMap, vEmissiveMapUv).rgb;
          if (uLateSkylineMix > 0.0) {
            evening = mix(evening, texture2D(uLateSkyline, vEmissiveMapUv).rgb, uLateSkylineMix);
          }
          totalEmissiveRadiance *= evening;
        #endif
      `);
    };
    const tower = new THREE.Mesh(acc.geometry(), mat);
    tower.onBeforeRender = () => { mat.emissiveIntensity = mats[style].emissiveIntensity * 0.55; };
    group.add(tower);
  }
  const tm = new THREE.Mesh(trim.geometry(), world.trimMat); group.add(tm);
  // Share the facade lighting schedule. These surfaces are also visible in
  // the river mirror and the normal scene fog still attenuates them in snow.
  const lettering = textTexture('PRUDENTIAL', { h: 82, font: '700 68px Arial, sans-serif', color: '#ffffff', bg: '#19212b' });
  lettering.wrapS = THREE.RepeatWrapping;
  const crowns = new THREE.Mesh(lights.geometry(), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  const letters = new THREE.Mesh(sign.geometry(), new THREE.MeshBasicMaterial({ map: lettering }));
  crowns.onBeforeRender = () => crowns.material.color.setScalar(0.43 + 0.36 * mats.modern.emissiveIntensity);
  letters.onBeforeRender = () => letters.material.color.setScalar(0.7 + 0.72 * mats.modern.emissiveIntensity);
  group.add(crowns, letters);
  scene.add(group);
  return group;
}
