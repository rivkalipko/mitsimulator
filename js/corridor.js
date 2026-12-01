// The Infinite Corridor: an interior level from Lobby 7 (Mass Ave) through Lobby 10 to Building 8.
// Local coordinates: x runs east along the corridor (0 = Lobby 7 end), +z is south (Killian Court side).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildPerson, animatePerson, randomLook } from './actors.js';
import { hash1 } from './world.js';

export const CORRIDOR_LEN = 251;
const W = 3.7, H = 3.9;
// walkable rectangles [x0, x1, z0, z1]
const RECTS = [[0, CORRIDOR_LEN, -W / 2, W / 2], [-12, 22, -11, 11], [98, 124, -6, 14], [CORRIDOR_LEN - 6, CORRIDOR_LEN + 4, -5, 5]];
const SEGMENTS = [[0, 22, '7'], [22, 58, '7'], [58, 98, '3'], [98, 124, '10'], [124, 185, '4'], [185, CORRIDOR_LEN + 4, '8']];

function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, rep = [1, 1], srgb = true) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
let s0 = 99; const rnd = () => { s0 = (s0 * 16807) % 2147483647; return s0 / 2147483647; };

function terrazzo() {
  const [c, g] = cv(1024, 1024);
  g.fillStyle = '#d8d0bf'; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 26000; i++) { g.fillStyle = ['#b8ad97', '#efe8da', '#9d907a', '#c9bfab', '#e3dccd', '#8a8070'][(rnd() * 6) | 0]; const s = 1 + rnd() * 4; g.globalAlpha = 0.6; g.fillRect(rnd() * 1024, rnd() * 1024, s, s); }
  g.globalAlpha = 1;
  g.fillStyle = 'rgba(80,70,55,0.35)'; for (let x = 0; x < 1024; x += 256) g.fillRect(x, 0, 3, 1024); for (let y = 0; y < 1024; y += 256) g.fillRect(0, y, 1024, 3);
  return c;
}
function wallTex() {
  const [c, g] = cv(512, 512);
  g.fillStyle = '#ebe5d6'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(0,0,0,${rnd() * 0.03})`; g.fillRect(rnd() * 512, rnd() * 512, 3, 3); }
  // wainscot: lower 1.1 m of a 3.9 m tall tile
  const wy = 512 * (1 - 1.1 / 3.9);
  g.fillStyle = '#b9ae96'; g.fillRect(0, wy, 512, 512 - wy);
  g.fillStyle = '#8f846d'; g.fillRect(0, wy - 6, 512, 6); g.fillRect(0, 500, 512, 12);
  return c;
}
function ashlarTex() {
  const [c, g] = cv(512, 512);
  g.fillStyle = '#e3dcc9'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},${rnd() * 0.05})`; g.fillRect(rnd() * 512, rnd() * 512, 3, 3); }
  g.fillStyle = 'rgba(120,105,80,0.35)';
  for (let r = 0; r < 8; r++) { g.fillRect(0, r * 64, 512, 2); for (let x = (r % 2) * 64; x < 512; x += 128) g.fillRect(x, r * 64, 2, 64); }
  return c;
}
function ceilingTex() {
  const [c, g] = cv(256, 256);
  g.fillStyle = '#f1efe8'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4000; i++) { g.fillStyle = 'rgba(0,0,0,0.05)'; g.fillRect(rnd() * 256, rnd() * 256, 1, 1); }
  g.fillStyle = '#cfcbc0'; g.fillRect(0, 0, 256, 3); g.fillRect(0, 0, 3, 256); g.fillRect(0, 127, 256, 3);
  return c;
}
const POSTERS = ['UROP FAIR', 'HACKATHON', 'IAP CLASSES', 'FREE PIZZA 6PM', 'TUTORING', 'A CAPPELLA', 'OFFICE HOURS', 'ROBOTICS TALK', 'CAREER FAIR', 'BAKE SALE', 'DANCE SHOW', 'SOLAR CAR', 'RUSH', 'CHESS CLUB', 'ROCKET TEAM', 'BLOOD DRIVE', 'LECTURE 26-100', 'STUDY BREAK', 'THEATER', 'ORCHESTRA'];
function boardTex(seed) {
  s0 = 300 + seed * 17;
  const [c, g] = cv(1024, 512);
  g.fillStyle = '#9a7650'; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 6000; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '60,40,20' : '200,170,120'},0.25)`; g.fillRect(rnd() * 1024, rnd() * 512, 2, 2); }
  g.strokeStyle = '#5a4630'; g.lineWidth = 14; g.strokeRect(7, 7, 1010, 498);
  const cols = ['#a31f34', '#f2c94c', '#2d9cdb', '#27ae60', '#f2994a', '#9b51e0', '#ffffff', '#eb5757', '#56ccf2', '#1d1d1f'];
  for (let i = 0; i < 16; i++) {
    const w = 110 + rnd() * 110, h = w * (1.2 + rnd() * 0.3), x = 20 + rnd() * (1024 - w - 40), y = 20 + rnd() * (512 - h - 40);
    g.save(); g.translate(x + w / 2, y + h / 2); g.rotate((rnd() - 0.5) * 0.12);
    const bg = cols[(rnd() * cols.length) | 0]; g.fillStyle = bg; g.fillRect(-w / 2, -h / 2, w, h);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(-w / 2 + 4, h / 2, w, 5);
    const fg = bg === '#ffffff' || bg === '#f2c94c' || bg === '#56ccf2' ? '#1d1d1f' : '#ffffff';
    g.fillStyle = fg; g.font = `700 ${Math.round(w / 7)}px "Barlow Condensed", Arial Narrow, sans-serif`; g.textAlign = 'center';
    const title = POSTERS[(rnd() * POSTERS.length) | 0]; const words = title.split(' ');
    words.forEach((wd, k) => g.fillText(wd, 0, -h / 2 + w / 5 + k * w / 6.5));
    g.globalAlpha = 0.7; for (let k = 0; k < 5; k++) g.fillRect(-w / 2 + 12, -h / 2 + h * 0.55 + k * 10, (w - 24) * (0.5 + rnd() * 0.5), 4);
    g.globalAlpha = 1; g.fillStyle = '#c0392b'; g.beginPath(); g.arc(0, -h / 2 + 6, 5, 0, Math.PI * 2); g.fill();
    g.restore();
  }
  return c;
}
function doorTex(num) {
  const [c, g] = cv(256, 512);
  g.fillStyle = '#7a5a3c'; g.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(40,25,10,${0.05 + rnd() * 0.1})`; g.fillRect(0, rnd() * 512, 256, 1 + rnd() * 2); }
  g.strokeStyle = '#4a3320'; g.lineWidth = 10; g.strokeRect(5, 5, 246, 502);
  g.fillStyle = '#26303a'; g.fillRect(70, 60, 116, 150); g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillRect(74, 64, 50, 142);
  g.fillStyle = '#c9b47a'; g.fillRect(200, 260, 22, 10);
  g.fillStyle = '#1f2326'; g.fillRect(60, 230, 136, 44);
  g.fillStyle = '#f2efe6'; g.font = '700 34px "IBM Plex Mono", monospace'; g.textAlign = 'center'; g.fillText(num, 128, 263);
  return c;
}

export class Corridor {
  constructor(renderer) {
    const scene = new THREE.Scene(); this.scene = scene;
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.background = new THREE.Color('#d9d3c4');
    scene.fog = new THREE.Fog('#e6dfcf', 60, 260);
    this.hemi = new THREE.HemisphereLight(0xfff8ec, 0x8a7e66, 1.35); scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffa456, 0); this.sun.position.set(-60, 9, 0); this.sun.target.position.set(200, 0, 0);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 1024);
    Object.assign(this.sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 320 }); this.sun.shadow.camera.updateProjectionMatrix();
    scene.add(this.sun, this.sun.target);
    const floorM = new THREE.MeshStandardMaterial({ map: tex(terrazzo(), [1, 1]), roughness: 0.28, metalness: 0.0, envMapIntensity: 0.9 });
    const wallT = tex(wallTex()); const wallM = new THREE.MeshStandardMaterial({ map: wallT, roughness: 0.85 });
    const ceilM = new THREE.MeshStandardMaterial({ map: tex(ceilingTex()), roughness: 0.9 });
    const ashlarM = new THREE.MeshStandardMaterial({ map: tex(ashlarTex()), roughness: 0.75 });
    const stone = new THREE.MeshStandardMaterial({ color: 0xe2dccb, roughness: 0.6 });
    this.lightM = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff6e0, emissiveIntensity: 2.4 });
    this.windowM = new THREE.MeshBasicMaterial({ color: 0xcfe0ee });
    const add = (geo, mat, x, y, z, ry = 0, rx = 0, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); m.receiveShadow = true; m.castShadow = shadow; scene.add(m); return m; };
    const floor = (x0, x1, z0, z1, y = 0) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / 4, uv.getY(i) * (z1 - z0) / 4); add(g, floorM, (x0 + x1) / 2, y, (z0 + z1) / 2, 0, 0, false); };
    const ceil = (x0, x1, z0, z1, y) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(Math.PI / 2); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / 1.2, uv.getY(i) * (z1 - z0) / 1.2); add(g, ceilM, (x0 + x1) / 2, y, (z0 + z1) / 2, 0, 0, false); };
    // wall segment along x at z, facing +z (dir=1) or -z (dir=-1)
    const wallX = (x0, x1, z, dir, h = H, mat = h > H + 0.1 ? ashlarM : wallM) => { if (x1 - x0 < 0.05) return; const g = new THREE.PlaneGeometry(x1 - x0, h); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / 3.9, uv.getY(i) * h / 3.9); add(g, mat, (x0 + x1) / 2, h / 2, z, dir > 0 ? 0 : Math.PI, 0, false); };
    const wallZ = (z0, z1, x, dir, h = H, mat = h > H + 0.1 ? ashlarM : wallM) => { if (z1 - z0 < 0.05) return; const g = new THREE.PlaneGeometry(z1 - z0, h); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (z1 - z0) / 3.9, uv.getY(i) * h / 3.9); add(g, mat, x, h / 2, (z0 + z1) / 2, dir > 0 ? Math.PI / 2 : -Math.PI / 2, 0, false); };
    // corridor shell, with openings at the lobbies
    floor(0, CORRIDOR_LEN, -W / 2, W / 2); ceil(0, CORRIDOR_LEN, -W / 2, W / 2, H);
    const gaps = [[22, 98], [124, CORRIDOR_LEN - 6]];
    for (const [a, b] of gaps) { wallX(a, b, -W / 2, 1); wallX(a, b, W / 2, -1); }
    // lights every 3.6 m
    const lg = new THREE.BoxGeometry(2.2, 0.06, 0.45);
    for (let x = 1.8; x < CORRIDOR_LEN; x += 3.6) add(lg, this.lightM, x, H - 0.04, 0, 0, 0, false);
    // doors, boards, fountains
    const doorG = new THREE.PlaneGeometry(1.05, 2.15);
    const boards = [0, 1, 2, 3].map((k) => new THREE.MeshStandardMaterial({ map: tex(boardTex(k)), roughness: 0.8 }));
    const boardG = new THREE.PlaneGeometry(3.0, 1.5);
    let doorN = 0;
    for (const [a, b] of gaps) {
      for (let x = a + 3; x < b - 2; x += 7.5) {
        const seg = SEGMENTS.find(([s0x, s1x]) => x >= s0x && x < s1x)[2];
        for (const side of [-1, 1]) {
          const z = side * (W / 2 - 0.01);
          if (hash1(x * 1.7 + side) < 0.62) {
            const num = `${seg}-${(side > 0 ? 100 : 101) + ((x * 2) | 0) % 98}`;
            const m = new THREE.MeshStandardMaterial({ map: tex(doorTex(num)), roughness: 0.55 });
            add(doorG, m, x, 1.075, z, side > 0 ? Math.PI : 0, 0, false); doorN++;
            const frame = new THREE.BoxGeometry(1.25, 2.3, 0.08); add(frame, stone, x, 1.15, z + (side > 0 ? 0.03 : -0.03), 0, 0, false).material = new THREE.MeshStandardMaterial({ color: 0x6c5a44, roughness: 0.6 });
          } else if (hash1(x * 3.1 + side) < 0.6) {
            add(boardG, boards[(doorN + (x | 0)) % 4], x + 1.5, 1.75, z, side > 0 ? Math.PI : 0, 0, false);
          } else {
            const f = new THREE.BoxGeometry(0.5, 0.9, 0.35); add(f, new THREE.MeshStandardMaterial({ color: 0xbfc4c7, metalness: 0.6, roughness: 0.3 }), x, 0.45, z - side * 0.18);
          }
        }
      }
    }
    // Lobby 7: tall atrium with columns and a skylight; big window and doors onto Mass Ave at the west end
    const L7 = { x0: -12, x1: 22, z0: -11, z1: 11, h: 21 };
    floor(L7.x0, L7.x1, L7.z0, L7.z1); ceil(L7.x0, L7.x1, L7.z0, L7.z1, L7.h);
    wallX(L7.x0, L7.x1, L7.z0, 1, L7.h); wallX(L7.x0, L7.x1, L7.z1, -1, L7.h);
    wallZ(L7.z0, -W / 2, L7.x1, -1, L7.h); wallZ(W / 2, L7.z1, L7.x1, -1, L7.h);
    { const g = new THREE.PlaneGeometry(W, L7.h - H); add(g, ashlarM, L7.x1, H + (L7.h - H) / 2, 0, -Math.PI / 2, 0, false); }
    wallZ(L7.z0, -5, L7.x0, 1, L7.h); wallZ(5, L7.z1, L7.x0, 1, L7.h);
    this.westWin = add(new THREE.PlaneGeometry(10, L7.h - 5), this.windowM, L7.x0 + 0.02, 5 + (L7.h - 5) / 2, 0, Math.PI / 2, 0, false);
    add(new THREE.PlaneGeometry(10, 5), new THREE.MeshStandardMaterial({ color: 0x3d4a52, roughness: 0.2, metalness: 0.4 }), L7.x0 + 0.03, 2.5, 0, Math.PI / 2, 0, false);
    this.doorGlow = add(new THREE.PlaneGeometry(9.4, 4.4), this.windowM, L7.x0 + 0.04, 2.3, 0, Math.PI / 2, 0, false);
    this.skylight = add(new THREE.CircleGeometry(5, 32), this.windowM, (L7.x0 + L7.x1) / 2, L7.h - 0.05, 0, 0, Math.PI / 2, false);
    const colG = new THREE.CylinderGeometry(0.55, 0.62, L7.h - 2, 24);
    for (const [cx, cz] of [[-6, -6], [-6, 6], [4, -6], [4, 6], [14, -6], [14, 6]]) add(colG, stone, cx, (L7.h - 2) / 2, cz);
    const balc = new THREE.BoxGeometry(L7.x1 - L7.x0, 0.6, 1.4);
    for (const z of [L7.z0 + 0.7, L7.z1 - 0.7]) for (const y of [7, 12.5]) add(balc, stone, (L7.x0 + L7.x1) / 2, y, z);
    // Lobby 10: windows onto Killian Court (south), columns
    const L10 = { x0: 98, x1: 124, z0: -6, z1: 14, h: 15 };
    floor(L10.x0, L10.x1, L10.z0, L10.z1); ceil(L10.x0, L10.x1, L10.z0, L10.z1, L10.h);
    wallX(L10.x0, L10.x1, L10.z0, 1, L10.h);
    wallZ(L10.z0, -W / 2, L10.x0, 1, L10.h); wallZ(W / 2, L10.z1, L10.x0, 1, L10.h); wallZ(L10.z0, -W / 2, L10.x1, -1, L10.h); wallZ(W / 2, L10.z1, L10.x1, -1, L10.h);
    for (const x of [L10.x0, L10.x1]) { const g = new THREE.PlaneGeometry(W, L10.h - H); add(g, ashlarM, x, H + (L10.h - H) / 2, 0, x === L10.x0 ? Math.PI / 2 : -Math.PI / 2, 0, false); }
    wallX(L10.x0, L10.x1, L10.z1, -1, L10.h);
    this.southWins = [];
    for (let k = 0; k < 4; k++) this.southWins.push(add(new THREE.PlaneGeometry(4.2, 9), this.windowM, L10.x0 + 4 + k * 6, 6.5, L10.z1 - 0.03, Math.PI, 0, false));
    for (const cx of [L10.x0 + 3, L10.x1 - 3]) for (const cz of [L10.z0 + 2.5, L10.z1 - 3]) add(new THREE.CylinderGeometry(0.5, 0.55, L10.h - 1, 24), stone, cx, (L10.h - 1) / 2, cz);
    // pilasters on the north wall, hanging banners, benches and a display case
    for (let k = 0; k < 5; k++) add(new THREE.BoxGeometry(1.0, L10.h, 0.35), stone, L10.x0 + 3 + k * 5, L10.h / 2, L10.z0 + 0.18);
    const bannerC = ['#a31f34', '#8a8b8c', '#a31f34'];
    bannerC.forEach((c, k) => { const m = add(new THREE.PlaneGeometry(1.6, 6), new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, side: THREE.DoubleSide }), L10.x0 + 7 + k * 6, L10.h - 4, 4.5, 0, 0, false); m.castShadow = true; });
    const wood = new THREE.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 0.6 });
    for (const bx of [L10.x0 + 6, L10.x1 - 6]) { add(new THREE.BoxGeometry(3, 0.12, 0.6), wood, bx, 0.48, 10); for (const s of [-1.2, 1.2]) add(new THREE.BoxGeometry(0.12, 0.48, 0.5), stone, bx + s, 0.24, 10); }
    add(new THREE.BoxGeometry(4, 1.0, 1.2), wood, (L10.x0 + L10.x1) / 2, 0.5, L10.z0 + 2.2);
    add(new THREE.BoxGeometry(3.8, 0.9, 1.0), new THREE.MeshStandardMaterial({ color: 0xcfe0ea, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.35 }), (L10.x0 + L10.x1) / 2, 1.45, L10.z0 + 2.2, 0, 0, false);
    // east end doors
    const E = CORRIDOR_LEN;
    floor(E - 6, E + 4, -5, 5); ceil(E - 6, E + 4, -5, 5, 6);
    wallX(E - 6, E + 4, -5, 1, 6); wallX(E - 6, E + 4, 5, -1, 6); wallZ(-5, 5, E + 4, -1, 6);
    wallZ(-5, -W / 2, E - 6, 1, 6); wallZ(W / 2, 5, E - 6, 1, 6);
    this.eastWin = add(new THREE.PlaneGeometry(8, 4.6), this.windowM, E + 3.97, 2.4, 0, -Math.PI / 2, 0, false);
    // the sun itself, seen through the Lobby 7 doors during MIThenge
    this.sunDiscM = new THREE.MeshBasicMaterial({ color: 0xffb060, transparent: true, opacity: 0, depthWrite: false });
    this.sunDisc = add(new THREE.CircleGeometry(1.7, 40), this.sunDiscM, L7.x0 + 0.06, 1.9, 0, Math.PI / 2, 0, false);
    const haloC = document.createElement('canvas'); haloC.width = haloC.height = 256; { const hg = haloC.getContext('2d'); const rg = hg.createRadialGradient(128, 128, 0, 128, 128, 128); rg.addColorStop(0, 'rgba(255,200,120,1)'); rg.addColorStop(0.25, 'rgba(255,150,70,0.55)'); rg.addColorStop(1, 'rgba(255,120,50,0)'); hg.fillStyle = rg; hg.fillRect(0, 0, 256, 256); }
    this.haloM = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(haloC), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    this.halo = add(new THREE.PlaneGeometry(14, 14), this.haloM, L7.x0 + 0.5, 2.2, 0, Math.PI / 2, 0, false);
    // sun shafts for MIThenge
    const shaftC = document.createElement('canvas'); shaftC.width = 64; shaftC.height = 4; const sg = shaftC.getContext('2d'); const gr = sg.createLinearGradient(0, 0, 64, 0); gr.addColorStop(0, 'rgba(255,190,110,0.5)'); gr.addColorStop(1, 'rgba(255,190,110,0)'); sg.fillStyle = gr; sg.fillRect(0, 0, 64, 4);
    this.shaftM = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shaftC), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    for (const y of [0.6, 1.5, 2.6]) add(new THREE.PlaneGeometry(CORRIDOR_LEN + 20, 2.4), this.shaftM, CORRIDOR_LEN / 2 - 10, y, 0, 0, Math.PI / 2, false);
    for (const z of [-0.9, 0.9]) add(new THREE.PlaneGeometry(CORRIDOR_LEN + 20, 3.2), this.shaftM, CORRIDOR_LEN / 2 - 10, 1.8, z, 0, 0, false);
    this.fogBase = new THREE.Color('#e6dfcf');
    // students walking the corridor
    this.npcs = [];
    for (let i = 0; i < 26; i++) {
      const p = buildPerson(randomLook(500 + i)); scene.add(p.root);
      this.npcs.push({ p, x: hash1(i * 3.3) * CORRIDOR_LEN, z: (hash1(i * 7.1) - 0.5) * 2.2, dir: hash1(i) < 0.5 ? 1 : -1, v: 1.2 + hash1(i * 2.2) * 0.6, name: ['Maya', 'Arjun', 'Sofia', 'Wei', 'Jordan', 'Priya', 'Mateo', 'Hana', 'Kofi', 'Elena', 'Sam', 'Yuki', 'Omar'][i % 13], course: ['6-3', '18', '2', '8', '20', '15', '10', '6-4'][i % 8] });
    }
    this.mithenge = 0; this.doors = doorN;
  }
  inside(x, z, pad = 0) { return RECTS.some(([x0, x1, z0, z1]) => x >= x0 + pad && x <= x1 - pad && z >= z0 + pad && z <= z1 - pad); }
  // physics interface shared with World
  groundAt() { return 0; }
  typeAt() { return 0; }
  isWater() { return false; }
  solidAt(x, y, z) { if (y < 0) return true; if (!this.inside(x, z, 0.15)) return true; const roomH = x < 22 && x > -12 && Math.abs(z) > W / 2 ? 21 : x >= 98 && x <= 124 ? 15 : x < 22 ? 21 : H; return y > roomH - 0.2 ? true : null; }
  collide(p, y, r, height, prev) {
    if (this.inside(p.x, p.z, r)) return null;
    const px = prev ? prev.x : p.x, pz = prev ? prev.z : p.z;
    // slide along walls: try moving in x only, then z only
    if (this.inside(p.x, pz, r)) { const nz = Math.sign(pz - p.z) || 1; p.z = pz; return { nx: 0, nz, top: 99 }; }
    if (this.inside(px, p.z, r)) { const nx = Math.sign(px - p.x) || 1; p.x = px; return { nx, nz: 0, top: 99 }; }
    p.x = px; p.z = pz; return { nx: 1, nz: 0, top: 99 };
  }
  where(x) { const s = SEGMENTS.find(([a, b]) => x >= a && x < b); return s ? s[2] : '7'; }
  update(dt, t, player, sun) {
    // MIThenge: the setting sun lines up with the corridor axis (WSW, about 245 degrees)
    const sd = sun.dir; const hl = Math.hypot(sd.x, sd.z) || 1;
    const align = (sd.x / hl) * -0.898 + (sd.z / hl) * 0.44;
    const k = Math.max(0, (align - 0.985) / 0.015) * (sun.elev > -0.8 && sun.elev < 7 ? 1 : 0);
    this.mithenge = k;
    this.sun.intensity = k * 7;
    this.shaftM.opacity = k * 0.55;
    this.sunDiscM.opacity = k; this.sunDiscM.color.setRGB(9, 5.2, 2.2);
    this.haloM.opacity = k;
    this.scene.fog.color.copy(this.fogBase).lerp(new THREE.Color('#e7965a'), k);
    this.scene.fog.near = 60 - k * 45; this.scene.fog.far = 260 - k * 120;
    this.hemi.color.set('#fff8ec').lerp(new THREE.Color('#ffc58c'), k * 0.7);
    this.lightM.emissiveIntensity = 2.4 - k * 1.2;
    const day = Math.max(0, Math.min(1, (sun.elev + 4) / 12));
    const sky = new THREE.Color('#1b2236').lerp(new THREE.Color('#dfe9f2'), day);
    if (k > 0) sky.lerp(new THREE.Color('#ffb874'), k);
    this.windowM.color.copy(sky).multiplyScalar(1.4 + k * 2.5);
    this.hemi.intensity = 1.0 + day * 0.4;
    for (const n of this.npcs) {
      if (n.talkT > 0) n.talkT -= dt;
      n.x += n.v * n.dir * dt;
      if (n.x > CORRIDOR_LEN - 1 || n.x < 1) n.dir *= -1;
      const dp = Math.hypot(n.x - player.x, n.z - player.z);
      if (dp < 0.9) n.z += (n.z > player.z ? 1 : -1) * dt * 1.5;
      n.z = Math.max(-1.4, Math.min(1.4, n.z));
      n.p.root.position.set(n.x, 0, n.z); n.p.root.rotation.y = n.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      animatePerson(n.p, dt, { speed: n.v, mode: 'walk' });
    }
  }
}
