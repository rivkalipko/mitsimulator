// Procedural textures: building facades (albedo, relief normals, roughness/metalness, night lights),
// ground surfaces, foliage and small decals. Everything is drawn on canvases at load time.
import { HOCKFIELD_TILE_METRES, HOCKFIELD_COLORS } from './hockfield-pavers.mjs';
import * as THREE from 'three';

let seed = 1337;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const rr = (a, b) => a + rnd() * (b - a);
function cv(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; }
const shade = (hex, k) => { const c = new THREE.Color(hex); c.multiplyScalar(k); return '#' + c.getHexString(); };
const jitter = (hex, amt) => { const c = new THREE.Color(hex); const k = 1 + (rnd() - 0.5) * amt; c.r = Math.min(1, c.r * k); c.g = Math.min(1, c.g * k); c.b = Math.min(1, c.b * k); return '#' + c.getHexString(); };

function speckle(g, w, h, n, colors, size = [1, 2], alpha = 0.25) {
  g.save(); g.globalAlpha = alpha;
  for (let i = 0; i < n; i++) { g.fillStyle = colors[(rnd() * colors.length) | 0]; const s = rr(size[0], size[1]); g.fillRect(rnd() * w, rnd() * h, s, s); }
  g.restore();
}
function blotches(g, w, h, n, color, r = [10, 60], alpha = 0.05) {
  g.save();
  for (let i = 0; i < n; i++) {
    const x = rnd() * w, y = rnd() * h, rad = rr(r[0], r[1]);
    const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = alpha * rr(0.4, 1); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  g.restore();
}

export function heightToNormal(src, size, strength = 2.5) {
  const [c, g] = cv(size); g.drawImage(src, 0, 0, size, size);
  const d = g.getImageData(0, 0, size, size).data; const h = new Float32Array(size * size);
  for (let i = 0; i < size * size; i++) h[i] = d[i * 4] / 255;
  const out = g.createImageData(size, size); const o = out.data;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const xl = (x - 1 + size) % size, xr = (x + 1) % size, yu = (y - 1 + size) % size, yd = (y + 1) % size;
    const dx = (h[y * size + xr] - h[y * size + xl]) * strength, dy = (h[yd * size + x] - h[yu * size + x]) * strength;
    let nx = -dx, ny = dy, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const k = (y * size + x) * 4; o[k] = (nx * 0.5 + 0.5) * 255; o[k + 1] = (ny * 0.5 + 0.5) * 255; o[k + 2] = (nz * 0.5 + 0.5) * 255; o[k + 3] = 255;
  }
  g.putImageData(out, 0, 0);
  return c;
}

function heightToNormalRect(c, strength) {
  const w = c.width, hh = c.height; const g = c.getContext('2d', { willReadFrequently: true });
  const d = g.getImageData(0, 0, w, hh).data; const h = new Float32Array(w * hh);
  for (let i = 0; i < w * hh; i++) h[i] = d[i * 4] / 255;
  const out = g.createImageData(w, hh); const o = out.data;
  for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) {
    const xl = (x - 1 + w) % w, xr = (x + 1) % w, yu = Math.max(0, y - 1), yd = Math.min(hh - 1, y + 1);
    const dx = (h[y * w + xr] - h[y * w + xl]) * strength, dy = (h[yd * w + x] - h[yu * w + x]) * strength;
    let nx = -dx, ny = dy, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const k = (y * w + x) * 4; o[k] = (nx * 0.5 + 0.5) * 255; o[k + 1] = (ny * 0.5 + 0.5) * 255; o[k + 2] = (nz * 0.5 + 0.5) * 255; o[k + 3] = 255;
  }
  g.putImageData(out, 0, 0); return c;
}
function tex(c, { srgb = true, repeat = true, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

// ------------------------------------------------------------------ facades
// A style draws one tile of `bays` x `floors`. Layers: A albedo, H height (128 = wall plane),
// R roughness/metal (G = roughness, B = metalness), E night lights.
class Layers {
  constructor(S, SH = S) {
    [this.Ac, this.A] = cv(S, SH); [this.Hc, this.H] = cv(S, SH); [this.Rc, this.R] = cv(S, SH); [this.Ec, this.E] = cv(S, SH);
    this.S = S; this.SH = SH;
    this.H.fillStyle = 'rgb(128,128,128)'; this.H.fillRect(0, 0, S, SH);
    this.E.fillStyle = '#000'; this.E.fillRect(0, 0, S, SH);
  }
  wallRough(r, m = 0) { this.R.fillStyle = `rgb(0,${r * 255 | 0},${m * 255 | 0})`; this.R.fillRect(0, 0, this.S, this.SH); }
  rect(x, y, w, h, { a, hgt, rough, metal = 0 } = {}) {
    if (a) { this.A.fillStyle = a; this.A.fillRect(x, y, w, h); }
    if (hgt !== undefined) { this.H.fillStyle = `rgb(${hgt},${hgt},${hgt})`; this.H.fillRect(x, y, w, h); }
    if (rough !== undefined) { this.R.fillStyle = `rgb(0,${rough * 255 | 0},${metal * 255 | 0})`; this.R.fillRect(x, y, w, h); }
  }
  // glass pane block with interior variety and night lighting
  glass(x, y, w, h, { tint = ['#55687a', '#2c3846'], frame = '#2b3034', cols = 2, rows = 2, mull = 2, lit = 0.42, kind } = {}) {
    const A = this.A;
    const r = rnd();
    const gr = A.createLinearGradient(x, y, x + w * 0.4, y + h);
    gr.addColorStop(0, tint[0]); gr.addColorStop(1, tint[1]);
    A.fillStyle = gr; A.fillRect(x, y, w, h);
    if (r < 0.22) { // blinds
      A.fillStyle = 'rgba(214,206,190,0.75)'; A.fillRect(x, y, w, h * rr(0.3, 0.9));
      A.fillStyle = 'rgba(0,0,0,0.12)'; for (let yy = y; yy < y + h; yy += 3) A.fillRect(x, yy, w, 1);
    } else if (r < 0.34) { // curtains
      A.fillStyle = jitter(['#b9a27f', '#8d6e63', '#a7b1b8', '#c8bfa8'][(rnd() * 4) | 0], 0.15); A.globalAlpha = 0.8;
      A.fillRect(x, y, w * 0.28, h); A.fillRect(x + w * 0.72, y, w * 0.28, h); A.globalAlpha = 1;
    }
    // sky reflection streak
    A.fillStyle = 'rgba(255,255,255,0.07)'; A.beginPath(); A.moveTo(x, y + h * 0.55); A.lineTo(x + w * 0.55, y); A.lineTo(x + w * 0.8, y); A.lineTo(x, y + h * 0.85); A.closePath(); A.fill();
    this.rect(x, y, w, h, { hgt: 60, rough: 0.06, metal: 0.55 });
    // mullions
    A.fillStyle = frame; this.H.fillStyle = 'rgb(120,120,120)';
    for (let i = 1; i < cols; i++) { const xx = x + (w * i) / cols - mull / 2; A.fillRect(xx, y, mull, h); this.H.fillRect(xx, y, mull, h); this.R.fillStyle = 'rgb(0,140,40)'; this.R.fillRect(xx, y, mull, h); }
    for (let j = 1; j < rows; j++) { const yy = y + (h * j) / rows - mull / 2; A.fillRect(x, yy, w, mull); this.H.fillRect(x, yy, w, mull); this.R.fillStyle = 'rgb(0,140,40)'; this.R.fillRect(x, yy, w, mull); }
    // night lights
    if (rnd() < lit) {
      const E = this.E; const warm = rnd() < 0.7;
      const base = warm ? [255, 190 + rnd() * 45, 115 + rnd() * 55] : [190, 215, 255];
      const k = rr(0.45, 1);
      const eg = E.createLinearGradient(x, y, x, y + h);
      eg.addColorStop(0, `rgb(${base[0] * k * 0.75 | 0},${base[1] * k * 0.75 | 0},${base[2] * k * 0.75 | 0})`);
      eg.addColorStop(1, `rgb(${base[0] * k | 0},${base[1] * k | 0},${base[2] * k | 0})`);
      E.fillStyle = eg; E.fillRect(x, y, w, h);
      if (r < 0.22) { E.fillStyle = 'rgba(0,0,0,0.45)'; for (let yy = y; yy < y + h; yy += 3) E.fillRect(x, yy, w, 1); }
      E.fillStyle = 'rgba(0,0,0,0.85)'; for (let i = 1; i < cols; i++) E.fillRect(x + (w * i) / cols - mull / 2, y, mull, h);
      for (let j = 1; j < rows; j++) E.fillRect(x, y + (h * j) / rows - mull / 2, w, mull);
    }
  }
  build(strength = 3, nSize = 512) {
    if (this.SH !== this.S) {
      const [nc0, ng] = cv(this.S / 2, this.SH / 2); ng.drawImage(this.Hc, 0, 0, this.S / 2, this.SH / 2);
      const nC = heightToNormalRect(nc0, strength);
      return { map: tex(this.Ac), normalMap: tex(nC, { srgb: false }), rmMap: tex(this.Rc, { srgb: false, aniso: 4 }), emissiveMap: tex(this.Ec, { aniso: 4 }) };
    }
    const nC = heightToNormal(this.Hc, nSize, strength);
    return {
      map: tex(this.Ac), normalMap: tex(nC, { srgb: false }), rmMap: tex(this.Rc, { srgb: false, aniso: 4 }), emissiveMap: tex(this.Ec, { aniso: 4 }),
    };
  }
}

const STYLE_DEFS = {
  // MIT main group: limestone, pilasters, tall multi-pane windows
  limestone: { bays: 4, floors: 4, bayW: 4.2, floorH: 4.4, trim: '#d8d0bd', cornice: 0.7, draw(L, S) {
    const bw = S / 4, fh = S / 4;
    L.rect(0, 0, S, S, { a: '#c4baa5' }); L.wallRough(0.82);
    speckle(L.A, S, S, 9000, ['#d6cfbf', '#b3a993', '#bfb5a0'], [1, 3], 0.3);
    blotches(L.A, S, S, 40, 'rgba(90,80,60,1)', [20, 90], 0.05);
    // ashlar joints
    for (let y = 0; y < S; y += fh / 6) { L.A.fillStyle = 'rgba(120,110,95,0.35)'; L.A.fillRect(0, y, S, 1.5); L.H.fillStyle = 'rgb(100,100,100)'; L.H.fillRect(0, y, S, 2); }
    for (let row = 0, y = 0; y < S; y += fh / 6, row++) for (let x = (row % 2) * bw / 6; x < S; x += bw / 3) { L.A.fillStyle = 'rgba(120,110,95,0.3)'; L.A.fillRect(x, y, 1.5, fh / 6); L.H.fillStyle = 'rgb(100,100,100)'; L.H.fillRect(x, y, 2, fh / 6); }
    for (let b = 0; b < 4; b++) {
      const x0 = b * bw;
      // pilaster
      L.rect(x0, 0, bw * 0.15, S, { a: '#cbc2ae', hgt: 185 });
      L.A.fillStyle = 'rgba(0,0,0,0.06)'; L.A.fillRect(x0 + bw * 0.15 - 3, 0, 3, S);
      for (let f = 0; f < 4; f++) {
        const y0 = f * fh;
        // spandrel panel
        L.rect(x0 + bw * 0.27, y0 + fh * 0.84, bw * 0.6, fh * 0.12, { a: '#b9af99', hgt: 110 });
        // lintel + sill
        L.rect(x0 + bw * 0.24, y0 + fh * 0.07, bw * 0.66, fh * 0.07, { a: '#d3cbb9', hgt: 190 });
        L.rect(x0 + bw * 0.25, y0 + fh * 0.79, bw * 0.64, fh * 0.035, { a: '#d6cfbe', hgt: 200 });
        L.glass(x0 + bw * 0.28, y0 + fh * 0.16, bw * 0.58, fh * 0.63, { cols: 3, rows: 4, mull: 3, frame: '#2d3330', tint: ['#5c6d7c', '#28323c'] });
      }
    }
  } },
  // Dorms and older Cambridge buildings: red brick with stone lintels
  brick: { bays: 4, floors: 4, bayW: 3.4, floorH: 3.2, trim: '#cfc5b2', cornice: 0.35, draw(L, S) {
    const bw = S / 4, fh = S / 4;
    L.rect(0, 0, S, S, { a: '#b6ada1' }); L.wallRough(0.9);
    const bh = S / 4 / 3.2 * 0.075, blen = S / 4 / 3.4 * 0.215;
    for (let row = 0, y = 0; y < S; y += bh, row++) {
      for (let x = -((row % 2) * blen / 2); x < S; x += blen) {
        L.A.fillStyle = jitter(['#9b4632', '#a14e38', '#8a3c2b', '#ad5a41', '#7f3828'][(rnd() * 5) | 0], 0.18);
        L.A.fillRect(x + 0.6, y + 0.6, blen - 1.2, bh - 1.2);
        L.H.fillStyle = 'rgb(150,150,150)'; L.H.fillRect(x + 0.6, y + 0.6, blen - 1.2, bh - 1.2);
      }
    }
    blotches(L.A, S, S, 30, 'rgba(40,20,10,1)', [30, 120], 0.06);
    for (let b = 0; b < 4; b++) for (let f = 0; f < 4; f++) {
      const x0 = b * bw, y0 = f * fh;
      L.rect(x0 + bw * 0.27, y0 + fh * 0.16, bw * 0.48, fh * 0.08, { a: '#d3cab8', hgt: 185 });
      L.rect(x0 + bw * 0.28, y0 + fh * 0.82, bw * 0.46, fh * 0.04, { a: '#d8cfbd', hgt: 200 });
      L.rect(x0 + bw * 0.3, y0 + fh * 0.24, bw * 0.42, fh * 0.58, { a: '#ece8de', hgt: 150, rough: 0.5 });
      L.glass(x0 + bw * 0.32, y0 + fh * 0.26, bw * 0.38, fh * 0.54, { cols: 2, rows: 2, mull: 4, frame: '#efebe2', tint: ['#5d6e7c', '#26303a'] });
    }
  } },
  // Brutalist concrete (Green Building, 18, 66...)
  concrete: { bays: 4, floors: 4, bayW: 3.1, floorH: 3.7, trim: '#b4b0a7', cornice: 0.0, draw(L, S) {
    const bw = S / 4, fh = S / 4;
    L.rect(0, 0, S, S, { a: '#a6a299' }); L.wallRough(0.92);
    for (let x = 0; x < S; x += 4) { L.A.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},${rr(0.02, 0.06)})`; L.A.fillRect(x, 0, rr(1, 4), S); }
    speckle(L.A, S, S, 6000, ['#8e8b84', '#cfcbc3'], [1, 2], 0.35);
    blotches(L.A, S, S, 60, 'rgba(60,55,45,1)', [10, 70], 0.07);
    for (let b = 0; b < 4; b++) {
      const x0 = b * bw;
      L.rect(x0, 0, bw * 0.12, S, { a: '#c2beb5', hgt: 200 });
      for (let f = 0; f < 4; f++) {
        const y0 = f * fh;
        L.rect(x0, y0 + fh * 0.8, bw, fh * 0.2, { a: '#bdb9b0', hgt: 175 });
        L.rect(x0 + bw * 0.12, y0, bw * 0.88, fh * 0.8, { a: '#6f6c67', hgt: 80 });
        L.glass(x0 + bw * 0.18, y0 + fh * 0.06, bw * 0.76, fh * 0.7, { cols: 2, rows: 1, mull: 4, frame: '#45484b', tint: ['#4f5f6c', '#222a33'] });
      }
    }
  } },
  // Glass curtain wall (Koch, Media Lab, Kendall labs)
  glass: { bays: 8, floors: 4, bayW: 1.6, floorH: 3.9, trim: '#9aa3aa', cornice: 0.0, draw(L, S) {
    const bw = S / 8, fh = S / 4;
    L.rect(0, 0, S, S, { a: '#9aa3aa' }); L.wallRough(0.35, 0.6);
    for (let f = 0; f < 4; f++) {
      const y0 = f * fh;
      L.rect(0, y0 + fh * 0.78, S, fh * 0.22, { a: '#4b545c', hgt: 128, rough: 0.25, metal: 0.4 });
      for (let b = 0; b < 8; b++) {
        L.glass(b * bw + 2, y0 + 2, bw - 4, fh * 0.78 - 4, { cols: 1, rows: 1, mull: 3, frame: '#c4cad0', lit: 0.5, tint: ['#7f98a8', '#3c5160'] });
      }
      L.rect(0, y0 + fh * 0.78 - 2, S, 4, { a: '#c9cfd4', hgt: 160, rough: 0.3, metal: 0.8 });
    }
    for (let b = 0; b <= 8; b++) L.rect(b * bw - 2, 0, 4, S, { a: '#c9cfd4', hgt: 175, rough: 0.3, metal: 0.8 });
  } },
  // Modern panels with ribbon windows (labs, offices)
  modern: { bays: 4, floors: 4, bayW: 3.6, floorH: 4.0, trim: '#cbc8c0', cornice: 0.0, draw(L, S) {
    const bw = S / 4, fh = S / 4;
    L.rect(0, 0, S, S, { a: '#c0bdb5' }); L.wallRough(0.7, 0.05);
    for (let y = 0; y < S; y += fh / 2) { L.A.fillStyle = 'rgba(0,0,0,0.12)'; L.A.fillRect(0, y, S, 1.5); L.H.fillStyle = 'rgb(105,105,105)'; L.H.fillRect(0, y, S, 2); }
    for (let x = 0; x < S; x += bw / 2) { L.A.fillStyle = 'rgba(0,0,0,0.1)'; L.A.fillRect(x, 0, 1.5, S); L.H.fillStyle = 'rgb(105,105,105)'; L.H.fillRect(x, 0, 2, S); }
    blotches(L.A, S, S, 25, 'rgba(70,70,70,1)', [20, 80], 0.05);
    for (let f = 0; f < 4; f++) {
      const y0 = f * fh;
      L.rect(0, y0 + fh * 0.26, S, fh * 0.52, { a: '#3e4852', hgt: 90 });
      for (let b = 0; b < 8; b++) L.glass(b * bw / 2 + 3, y0 + fh * 0.28, bw / 2 - 6, fh * 0.48, { cols: 1, rows: 1, mull: 3, frame: '#aeb4b9', lit: 0.45, tint: ['#6a7e8c', '#2e3b47'] });
    }
  } },
  // Back Bay brownstones
  brownstone: { bays: 3, floors: 4, bayW: 2.7, floorH: 3.5, trim: '#8d6c58', cornice: 0.45, draw(L, S) {
    const bw = S / 3, fh = S / 4;
    L.rect(0, 0, S, S, { a: '#7d5c49' }); L.wallRough(0.88);
    speckle(L.A, S, S, 8000, ['#6a4c3b', '#8f6b55', '#5d4234'], [1, 3], 0.35);
    for (let y = 0; y < S; y += fh / 5) { L.A.fillStyle = 'rgba(40,25,15,0.35)'; L.A.fillRect(0, y, S, 1.5); L.H.fillStyle = 'rgb(105,105,105)'; L.H.fillRect(0, y, S, 2); }
    for (let b = 0; b < 3; b++) for (let f = 0; f < 4; f++) {
      const x0 = b * bw, y0 = f * fh;
      L.rect(x0 + bw * 0.22, y0 + fh * 0.1, bw * 0.56, fh * 0.1, { a: '#94725d', hgt: 200 });
      L.rect(x0 + bw * 0.24, y0 + fh * 0.86, bw * 0.52, fh * 0.04, { a: '#98765f', hgt: 200 });
      L.rect(x0 + bw * 0.27, y0 + fh * 0.2, bw * 0.46, fh * 0.66, { a: '#e5e1d6', hgt: 150 });
      L.glass(x0 + bw * 0.3, y0 + fh * 0.22, bw * 0.4, fh * 0.62, { cols: 2, rows: 2, mull: 4, frame: '#ece8df', tint: ['#5b6a77', '#242c35'] });
    }
  } },
  // Cambridge wood houses (siding tinted per house)
  clapboard: { bays: 3, floors: 4, bayW: 3.0, floorH: 3.0, trim: '#ece8df', cornice: 0.25, draw(L, S) {
    const bw = S / 3, fh = S / 4;
    L.rect(0, 0, S, S, { a: '#e9e6df' }); L.wallRough(0.75);
    const sh = fh / 3 / 2.2 * 0.48;
    for (let y = 0; y < S; y += sh) { const g = L.A.createLinearGradient(0, y, 0, y + sh); g.addColorStop(0, 'rgba(0,0,0,0.16)'); g.addColorStop(0.25, 'rgba(0,0,0,0)'); L.A.fillStyle = g; L.A.fillRect(0, y, S, sh); const hg = L.H.createLinearGradient(0, y, 0, y + sh); hg.addColorStop(0, 'rgb(90,90,90)'); hg.addColorStop(1, 'rgb(170,170,170)'); L.H.fillStyle = hg; L.H.fillRect(0, y, S, sh); }
    for (let b = 0; b < 3; b++) for (let f = 0; f < 4; f++) {
      const x0 = b * bw, y0 = f * fh;
      L.rect(x0 + bw * 0.2, y0 + fh * 0.22, bw * 0.1, fh * 0.58, { a: '#2f3b36', hgt: 160 });
      L.rect(x0 + bw * 0.7, y0 + fh * 0.22, bw * 0.1, fh * 0.58, { a: '#2f3b36', hgt: 160 });
      L.rect(x0 + bw * 0.3, y0 + fh * 0.2, bw * 0.4, fh * 0.62, { a: '#f4f2ec', hgt: 175 });
      L.glass(x0 + bw * 0.33, y0 + fh * 0.23, bw * 0.34, fh * 0.56, { cols: 2, rows: 2, mull: 4, frame: '#f4f2ec', tint: ['#5e6f7d', '#27313b'] });
    }
  } },
  // Simmons Hall: aluminum skin with a dense grid of small windows and colored reveals
  grid: { bays: 8, floors: 8, bayW: 1.0, floorH: 1.05, trim: '#b9bec4', cornice: 0.0, draw(L, S) {
    const c = S / 8;
    L.rect(0, 0, S, S, { a: '#bcc1c7' }); L.wallRough(0.4, 0.7);
    for (let y = 0; y < S; y += c * 2) { L.A.fillStyle = 'rgba(0,0,0,0.12)'; L.A.fillRect(0, y, S, 2); }
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
      const x = i * c, y = j * c;
      if (rnd() < 0.12) L.rect(x + c * 0.18, y + c * 0.18, c * 0.64, c * 0.64, { a: ['#d9493b', '#f0b43c', '#3e7cc9', '#4aa35b'][(rnd() * 4) | 0], hgt: 70 });
      else L.rect(x + c * 0.18, y + c * 0.18, c * 0.64, c * 0.64, { a: '#8f969d', hgt: 70 });
      L.glass(x + c * 0.25, y + c * 0.25, c * 0.5, c * 0.5, { cols: 1, rows: 1, lit: 0.45 });
    }
  } },
  // Stata: metal cladding panels, tinted per part
  metal: { bays: 3, floors: 3, bayW: 4.2, floorH: 4.2, trim: '#c7cbd0', cornice: 0.0, draw(L, S) {
    const bw = S / 3, fh = S / 3;
    L.rect(0, 0, S, S, { a: '#e4e5e6' }); L.wallRough(0.32, 0.75);
    for (let y = 0; y < S; y += 2) { L.A.fillStyle = `rgba(0,0,0,${rr(0, 0.05)})`; L.A.fillRect(0, y, S, 1); }
    for (let y = 0; y < S; y += fh / 3) { L.A.fillStyle = 'rgba(0,0,0,0.25)'; L.A.fillRect(0, y, S, 2); L.H.fillStyle = 'rgb(90,90,90)'; L.H.fillRect(0, y, S, 3); }
    for (let x = 0; x < S; x += bw / 2) { L.A.fillStyle = 'rgba(0,0,0,0.2)'; L.A.fillRect(x, 0, 2, S); L.H.fillStyle = 'rgb(90,90,90)'; L.H.fillRect(x, 0, 3, S); }
    for (let b = 0; b < 3; b++) for (let f = 0; f < 3; f++) {
      if (rnd() < 0.3) continue;
      const w = bw * rr(0.25, 0.6), h = fh * rr(0.3, 0.6);
      L.glass(b * bw + rr(8, bw - w - 8), f * fh + rr(8, fh - h - 8), w, h, { cols: 2, rows: 1, mull: 3, frame: '#6a7076' });
    }
  } },
};

// ------------------------------------------------------------------ ground floors (one atlas row per style)
export const GF_ROWS = ['limestone', 'brick', 'concrete', 'glass', 'modern', 'brownstone', 'clapboard', 'grid', 'metal', 'shops'];
const ROWS = 10;
function door(L, x, y, w, h, { frame = '#2b2f2c', leaf = '#3b2a1f', glassTop = true, lit = 0.8 } = {}) {
  L.rect(x - 4, y - 4, w + 8, h + 4, { a: frame, hgt: 175 });
  L.rect(x, y, w, h, { a: leaf, hgt: 70, rough: 0.6 });
  L.A.fillStyle = 'rgba(255,255,255,0.08)'; L.A.fillRect(x + w / 2 - 1, y, 2, h);
  if (glassTop) L.glass(x + 3, y + 3, w - 6, h * 0.32, { cols: 2, rows: 1, mull: 3, lit });
  L.rect(x + w * 0.42, y + h * 0.55, 4, 10, { a: '#c9b47a', hgt: 200, rough: 0.2, metal: 1 });
  L.rect(x + w * 0.58 - 4, y + h * 0.55, 4, 10, { a: '#c9b47a', hgt: 200, rough: 0.2, metal: 1 });
}
const GF_DRAW = {
  limestone(L, y0, rh, S, def) {
    const bw = S / def.bays;
    L.rect(0, y0, S, rh, { a: '#bdb39d' });
    for (let y = y0; y < y0 + rh; y += rh / 7) { L.rect(0, y, S, 3, { a: 'rgba(80,70,55,0.55)', hgt: 60 }); }
    for (let b = 0; b < def.bays; b++) {
      const x0 = b * bw;
      L.rect(x0, y0, bw * 0.15, rh, { a: '#c7bda8', hgt: 190 });
      if (b === 1) { door(L, x0 + bw * 0.3, y0 + rh * 0.18, bw * 0.52, rh * 0.82, { leaf: '#4a3020' }); continue; }
      const wx = x0 + bw * 0.3, ww = bw * 0.5, wy = y0 + rh * 0.22, wh = rh * 0.6;
      L.A.fillStyle = '#d0c7b3'; L.A.beginPath(); L.A.arc(wx + ww / 2, wy + ww / 2, ww / 2 + 8, Math.PI, 0); L.A.fill();
      L.glass(wx, wy + ww / 2, ww, wh - ww / 2, { cols: 3, rows: 3, mull: 3 });
      L.A.fillStyle = '#27313b'; L.A.beginPath(); L.A.arc(wx + ww / 2, wy + ww / 2, ww / 2, Math.PI, 0); L.A.fill();
      L.H.fillStyle = 'rgb(60,60,60)'; L.H.beginPath(); L.H.arc(wx + ww / 2, wy + ww / 2, ww / 2, Math.PI, 0); L.H.fill();
      L.rect(wx - 6, wy + wh, ww + 12, 8, { a: '#d6cfbe', hgt: 200 });
    }
  },
  brick(L, y0, rh, S, def) {
    const bw = S / def.bays; const bh = rh / 14, blen = bw / 6;
    L.rect(0, y0, S, rh, { a: '#b0a89c' });
    for (let row = 0, y = y0; y < y0 + rh; y += bh, row++) for (let x = -((row % 2) * blen / 2); x < S; x += blen) { L.A.fillStyle = jitter(['#9b4632', '#a14e38', '#8a3c2b', '#ad5a41'][(rnd() * 4) | 0], 0.18); L.A.fillRect(x + 1, y + 1, blen - 2, bh - 2); L.H.fillStyle = 'rgb(150,150,150)'; L.H.fillRect(x + 1, y + 1, blen - 2, bh - 2); }
    L.rect(0, y0 + rh * 0.86, S, rh * 0.14, { a: '#8f8a80', hgt: 190 });
    for (let b = 0; b < def.bays; b++) {
      const x0 = b * bw;
      if (b === 2) { door(L, x0 + bw * 0.28, y0 + rh * 0.12, bw * 0.44, rh * 0.74, { leaf: '#24402f', frame: '#e8e3d8' }); L.rect(x0 + bw * 0.22, y0 + rh * 0.06, bw * 0.56, rh * 0.06, { a: '#d3cab8', hgt: 200 }); continue; }
      L.rect(x0 + bw * 0.27, y0 + rh * 0.12, bw * 0.48, rh * 0.07, { a: '#d3cab8', hgt: 190 });
      L.rect(x0 + bw * 0.3, y0 + rh * 0.19, bw * 0.42, rh * 0.55, { a: '#ece8de', hgt: 150 });
      L.glass(x0 + bw * 0.32, y0 + rh * 0.21, bw * 0.38, rh * 0.51, { cols: 2, rows: 2, mull: 4, frame: '#efebe2' });
    }
  },
  concrete(L, y0, rh, S, def) {
    const bw = S / def.bays;
    L.rect(0, y0, S, rh, { a: '#38404a', hgt: 50 });
    L.glass(0, y0 + rh * 0.08, S, rh * 0.92, { cols: def.bays * 2, rows: 1, mull: 4, frame: '#59606a', lit: 0.7 });
    for (let b = 0; b <= def.bays; b++) L.rect(b * bw - bw * 0.08, y0, bw * 0.16, rh, { a: '#aaa69d', hgt: 210 });
    L.rect(0, y0, S, rh * 0.08, { a: '#b3afa6', hgt: 200 });
    door(L, bw * 1.25, y0 + rh * 0.3, bw * 0.5, rh * 0.7, { leaf: '#3c4652', frame: '#7c838b', glassTop: true });
  },
  glass(L, y0, rh, S, def) {
    const bw = S / def.bays;
    L.rect(0, y0, S, rh, { a: '#9aa3aa' });
    for (let b = 0; b < def.bays; b++) L.glass(b * bw + 2, y0 + rh * 0.06, bw - 4, rh * 0.94, { cols: 1, rows: 1, mull: 3, frame: '#c4cad0', lit: 0.85, tint: ['#8aa2b2', '#45596a'] });
    L.rect(0, y0, S, rh * 0.06, { a: '#c9cfd4', hgt: 190, rough: 0.3, metal: 0.8 });
    door(L, bw * 3.1, y0 + rh * 0.3, bw * 1.8, rh * 0.7, { leaf: '#5c7282', frame: '#c4cad0' });
  },
  modern(L, y0, rh, S, def) {
    const bw = S / def.bays;
    L.rect(0, y0, S, rh, { a: '#b4b1a9' });
    for (let b = 0; b < def.bays; b++) {
      const x0 = b * bw;
      L.rect(x0, y0, bw * 0.1, rh, { a: '#c6c3bb', hgt: 200 });
      if (b === 1) { door(L, x0 + bw * 0.2, y0 + rh * 0.28, bw * 0.7, rh * 0.72, { leaf: '#56697a', frame: '#9aa1a8' }); continue; }
      L.glass(x0 + bw * 0.14, y0 + rh * 0.12, bw * 0.8, rh * 0.88, { cols: 3, rows: 1, mull: 4, frame: '#8c949b', lit: 0.75, tint: ['#7d8f9c', '#34424e'] });
    }
    L.rect(0, y0, S, rh * 0.1, { a: '#c6c3bb', hgt: 190 });
  },
  shops(L, y0, rh, S, def) {
    const bw = S / def.bays;
    L.rect(0, y0, S, rh, { a: '#bdbab2' });
    const signs = ['#a31f34', '#2d5f8a', '#2f6b4f', '#c9822b', '#3a3a3a', '#7b4a8a'];
    for (let b = 0; b < def.bays; b++) {
      const x0 = b * bw;
      const sc = signs[(rnd() * signs.length) | 0];
      L.rect(x0 + bw * 0.05, y0 + rh * 0.06, bw * 0.9, rh * 0.14, { a: sc, hgt: 170, rough: 0.5 });
      L.A.fillStyle = 'rgba(255,255,255,0.85)'; for (let k = 0; k < 5; k++) L.A.fillRect(x0 + bw * (0.2 + k * 0.12), y0 + rh * 0.1, bw * 0.08, rh * 0.06);
      L.E.fillStyle = sc; L.E.fillRect(x0 + bw * 0.05, y0 + rh * 0.06, bw * 0.9, rh * 0.14);
      // awning
      if (rnd() < 0.5) { const ag = L.A.createLinearGradient(0, y0 + rh * 0.2, 0, y0 + rh * 0.3); ag.addColorStop(0, sc); ag.addColorStop(1, shade(sc, 0.6)); L.A.fillStyle = ag; L.A.fillRect(x0 + bw * 0.06, y0 + rh * 0.2, bw * 0.88, rh * 0.1); L.H.fillStyle = 'rgb(215,215,215)'; L.H.fillRect(x0 + bw * 0.06, y0 + rh * 0.2, bw * 0.88, rh * 0.1); }
      L.glass(x0 + bw * 0.08, y0 + rh * 0.3, bw * 0.84, rh * 0.7, { cols: 2, rows: 1, mull: 4, frame: '#3b3f44', lit: 0.9, tint: ['#7d8c96', '#36424c'] });
    }
  },
  brownstone(L, y0, rh, S, def) {
    const bw = S / def.bays;
    L.rect(0, y0, S, rh, { a: '#6f503f' });
    speckle(L.A, S, rh, 3000, ['#5d4234', '#86634f'], [1, 3], 0.35);
    for (let b = 0; b < def.bays; b++) {
      const x0 = b * bw;
      if (b === 0) { door(L, x0 + bw * 0.3, y0 + rh * 0.12, bw * 0.4, rh * 0.62, { leaf: '#1e1b18', frame: '#8a6a55' }); L.rect(x0 + bw * 0.2, y0 + rh * 0.74, bw * 0.6, rh * 0.26, { a: '#7f6352', hgt: 210 }); continue; }
      L.rect(x0 + bw * 0.27, y0 + rh * 0.14, bw * 0.46, rh * 0.6, { a: '#e5e1d6', hgt: 150 });
      L.glass(x0 + bw * 0.3, y0 + rh * 0.16, bw * 0.4, rh * 0.56, { cols: 2, rows: 2, mull: 4, frame: '#ece8df' });
    }
  },
  clapboard(L, y0, rh, S, def) {
    const bw = S / def.bays;
    L.rect(0, y0, S, rh, { a: '#e9e6df' });
    for (let y = y0; y < y0 + rh; y += rh / 14) { L.A.fillStyle = 'rgba(0,0,0,0.14)'; L.A.fillRect(0, y, S, 2); L.H.fillStyle = 'rgb(95,95,95)'; L.H.fillRect(0, y, S, 2); }
    for (let b = 0; b < def.bays; b++) {
      const x0 = b * bw;
      if (b === 1) { door(L, x0 + bw * 0.32, y0 + rh * 0.14, bw * 0.36, rh * 0.86, { leaf: ['#7a1f24', '#24402f', '#1f2f45'][(rnd() * 3) | 0], frame: '#f4f2ec' }); continue; }
      L.rect(x0 + bw * 0.3, y0 + rh * 0.18, bw * 0.4, rh * 0.6, { a: '#f4f2ec', hgt: 175 });
      L.glass(x0 + bw * 0.33, y0 + rh * 0.21, bw * 0.34, rh * 0.54, { cols: 2, rows: 2, mull: 4, frame: '#f4f2ec' });
    }
  },
  grid(L, y0, rh, S, def) { GF_DRAW.glass(L, y0, rh, S, { bays: 8 }); },
  metal(L, y0, rh, S, def) {
    L.rect(0, y0, S, rh, { a: '#d9dadb' });
    L.glass(S * 0.05, y0 + rh * 0.08, S * 0.6, rh * 0.92, { cols: 6, rows: 2, mull: 4, frame: '#6a7076', lit: 0.8 });
    door(L, S * 0.72, y0 + rh * 0.3, S * 0.16, rh * 0.7, { leaf: '#5c7282', frame: '#6a7076' });
  },
};
export function makeGroundFloors(quality, facades) {
  const S = quality === 'high' ? 1024 : 512, SH = S * 2;
  seed = 777;
  const L = new Layers(S, SH);
  const rh = SH / ROWS;
  GF_ROWS.forEach((name, r) => {
    const def = STYLE_DEFS[name === 'shops' ? 'modern' : name];
    L.A.save(); L.H.save(); L.R.save(); L.E.save();
    for (const g of [L.A, L.H, L.R, L.E]) { g.beginPath(); g.rect(0, r * rh, S, rh); g.clip(); }
    L.R.fillStyle = 'rgb(0,220,0)'; L.R.fillRect(0, r * rh, S, rh);
    GF_DRAW[name](L, r * rh + 2, rh - 4, S, def);
    L.A.restore(); L.H.restore(); L.R.restore(); L.E.restore();
  });
  const t = L.build(3, S / 2);
  t.rows = ROWS; t.index = Object.fromEntries(GF_ROWS.map((n, i) => [n, i]));
  return t;
}

export function makeFacades(quality) {
  const S = quality === 'high' ? 1024 : 512;
  const out = {};
  for (const [name, def] of Object.entries(STYLE_DEFS)) {
    seed = 1000 + name.length * 77;
    const L = new Layers(S);
    def.draw(L, S);
    const t = L.build(name === 'brick' || name === 'brownstone' ? 2.2 : 3.2, S / 2);
    out[name] = { ...t, bays: def.bays, floors: def.floors, bayW: def.bayW, floorH: def.floorH, trim: new THREE.Color(def.trim), cornice: def.cornice };
  }
  return out;
}

// ------------------------------------------------------------------ ground surfaces (tile size in meters noted)
// Paint a detail on a repeating tile, including the portion crossing any edge.
// Keep all coordinates authored in metres/reference pixels and scale the context
// once. Low and high quality then describe identical added details.
function tilePaint(x, y, r, size, paint) {
  const minX = x - r < 0 ? -1 : 0, maxX = x + r >= size ? 1 : 0;
  const minY = y - r < 0 ? -1 : 0, maxY = y + r >= size ? 1 : 0;
  for (let i = minX; i <= maxX; ++i) for (let j = minY; j <= maxY; ++j)
    paint(x - i * size, y - j * size);
}

function sidewalkDetails(g, h, size) {
  const scale = size / 1024, R = 1024, step = R / 4;
  g.save(); h.save(); g.scale(scale, scale); h.scale(scale, scale);
  // Fine control joints have a rounded lip, a recessed channel and accumulated dirt.
  for (const axis of [0, 1]) {
    for (let i = 0; i <= 4; i++) {
      const at = i * step;
      const rect = (ctx, offset, w) => axis === 0
        ? ctx.fillRect(at + offset, 0, w, R) : ctx.fillRect(0, at + offset, R, w);
      g.fillStyle = 'rgba(53,47,39,.27)'; rect(g, -2.7, 5.4);
      g.fillStyle = 'rgba(248,239,219,.24)'; rect(g, 1.15, 1.1);
      h.fillStyle = '#737373'; rect(h, -2.8, 5.6);
      h.fillStyle = '#505050'; rect(h, -.8, 1.6);
    }
  }
  // Weathering is strongest along the edges of slabs; small mineral flecks and
  // a few irregular hairline cracks stay low-contrast so repetition is unobtrusive.
  seed = 2121;
  for (let i = 0; i < 28; i++) {
    const axis = rnd() < .5, at = Math.floor(rnd() * 4) * step + rr(-5, 5);
    const along = rnd() * R, r = rr(18, 47);
    tilePaint(axis ? at : along, axis ? along : at, r, R, (x, y) => {
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(73,64,50,.13)'); gr.addColorStop(1, 'rgba(73,64,50,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
    });
  }
  for (let i = 0; i < 5; i++) {
    const x = rnd() * R, y = rnd() * R;
    const offsets = [[0,0]];
    for (let j = 1; j <= 6; j++) offsets.push([j * rr(10, 14), rr(-7, 7) + j * 2]);
    tilePaint(x, y, 100, R, (cx, cy) => {
      g.beginPath(); g.moveTo(cx, cy);
      for (const [dx, dy] of offsets.slice(1)) g.lineTo(cx + dx, cy + dy);
      g.strokeStyle = 'rgba(63,57,47,.24)'; g.lineWidth = 1.05; g.stroke();
    });
  }
  g.restore(); h.restore();
}

function asphaltDetails(g, h, size) {
  const scale = size / 1024, R = 1024;
  g.save(); h.save(); g.scale(scale, scale); h.scale(scale, scale);
  seed = 2222;
  // Weathered utility-cut surfaces: flat mended areas rather than large potholes.
  // Coarse aggregate shows near the ground; these broader changes remain visible
  // on bicycle/flight views without introducing raised road collision geometry.
  for (let i = 0; i < 4; i++) {
    const x = rr(0, R), y = rr(0, R), w = rr(46, 105), l = rr(95, 220);
    const angle = rnd() < .5 ? 0 : Math.PI / 2;
    const v = rr(.045, .085);
    const edges = Array.from({length: 12}, () => rr(-2.2, 2.2));
    tilePaint(x, y, Math.hypot(w, l) / 2 + 8, R, (cx, cy) => {
      g.save(); g.translate(cx, cy); g.rotate(angle);
      g.beginPath();
      const p = [[-w/2,-l/2],[0,-l/2],[w/2,-l/2],[w/2,0],
        [w/2,l/2],[0,l/2],[-w/2,l/2],[-w/2,0]];
      p.forEach(([px, py], j) => j
        ? g.lineTo(px + edges[j % 12], py + edges[(j+4) % 12])
        : g.moveTo(px + edges[j], py + edges[(j+4) % 12]));
      g.closePath(); g.fillStyle = `rgba(21,22,24,${v})`; g.fill();
      g.strokeStyle = 'rgba(19,18,17,.24)'; g.lineWidth = 2.5; g.stroke();
      g.restore();
    });
  }
  // Tar-sealed cracks are narrower, smoother and less black than freshly-cut holes.
  for (let i = 0; i < 8; i++) {
    const x = rnd() * R, y = rnd() * R, a = rnd() * Math.PI * 2;
    const offsets = [[0,0]]; let dx = 0, dy = 0;
    for (let j = 0; j < 6; j++) {
      dx += Math.cos(a + rr(-.22,.22)) * rr(11,22);
      dy += Math.sin(a + rr(-.22,.22)) * rr(11,22);
      offsets.push([dx,dy]);
    }
    tilePaint(x, y, 180, R, (cx, cy) => {
      g.beginPath(); g.moveTo(cx,cy);
      for (const [ox,oy] of offsets.slice(1)) g.lineTo(cx+ox,cy+oy);
      g.strokeStyle = 'rgba(29,27,24,.42)'; g.lineWidth = 2.15; g.stroke();
      g.strokeStyle = 'rgba(86,78,68,.20)'; g.lineWidth = .7; g.stroke();
    });
  }
  g.restore(); h.restore();
}

export function makeGround(quality) {
  const S = quality === 'high' ? 1024 : 512;
  const res = {};
  // concrete sidewalk slabs, 6 m tile
  {
    seed = 21; const [c, g] = cv(S); const [hc, h] = cv(S);
    g.fillStyle = '#b9b5ad'; g.fillRect(0, 0, S, S); h.fillStyle = '#808080'; h.fillRect(0, 0, S, S);
    speckle(g, S, S, 30000, ['#a19d95', '#cbc7bf', '#8f8b84'], [1, 2], 0.35);
    blotches(g, S, S, 50, 'rgba(70,65,60,1)', [10, 80], 0.08);
    // The unclassified land plane keeps the aggregate but not surveyed slab joints.
    const [fallback, fg] = cv(S / 2);
    fg.drawImage(c, 0, 0, S / 2, S / 2);
    res.concreteFallback = { map: tex(fallback), size: 6 };
    const n = 4, step = S / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '0,0,0'},${rr(0.0, 0.05)})`; g.fillRect(i * step, j * step, step, step); }
    sidewalkDetails(g, h, S);
    res.concrete = { map: tex(c), normalMap: tex(heightToNormal(hc, S / 2, 3), { srgb: false }), size: 6 };
  }
  // asphalt, 10 m tile
  {
    seed = 22; const [c, g] = cv(S); const [hc, h] = cv(S);
    g.fillStyle = '#58595c'; g.fillRect(0, 0, S, S); h.fillStyle = '#808080'; h.fillRect(0, 0, S, S);
    speckle(g, S, S, 60000, ['#47484b', '#6b6c6f', '#7c7b78', '#3b3c3f'], [1, 2.5], 0.45);
    speckle(h, S, S, 40000, ['#9a9a9a', '#606060'], [1, 2], 0.5);
    blotches(g, S, S, 40, 'rgba(20,20,22,1)', [30, 140], 0.12);
    blotches(g, S, S, 20, 'rgba(120,118,112,1)', [20, 90], 0.06);
    asphaltDetails(g, h, S);
    res.asphalt = { map: tex(c), normalMap: tex(heightToNormal(hc, S / 2, 1.2), { srgb: false }), size: 10 };
  }
  // Grass, 5 m repeat. Paint the identical periodic pattern at both
  // resolutions, wrapping every gradient and blade across the tile edge.
  // Broader color variation already comes from the lawn's world-space tint.
  {
    seed = 23; const [c, g] = cv(S);
    const R=1024, scale=S/R;
    g.fillStyle = '#869655'; g.fillRect(0, 0, S, S);
    g.save();g.scale(scale,scale);
    for(const [n,color,radii,alpha] of [[70,'rgba(60,80,30,1)',[30,120],.075],[50,'rgba(150,140,80,1)',[20,90],.05]]){
      for(let i=0;i<n;i++){
        const x=rnd()*R,y=rnd()*R,r=rr(...radii),opacity=alpha*rr(.4,1);
        tilePaint(x,y,r,R,(cx,cy)=>{
          const gr=g.createRadialGradient(cx,cy,0,cx,cy,r);
          gr.addColorStop(0,color);gr.addColorStop(1,'rgba(0,0,0,0)');
          g.globalAlpha=opacity;g.fillStyle=gr;g.fillRect(cx-r,cy-r,r*2,r*2);
        });
      }
    }
    for(let i=0;i<26000;i++){
      const x=rnd()*R,y=rnd()*R,l=rr(3,9);
      const color=['#5d7038','#7f9150','#4c5e2c','#8f9a5c','#6b7d40','#a09a62'][(rnd()*6)|0];
      const opacity=rr(.25,.6),dx=rr(-2,2),width=rr(.6,1.4);
      g.strokeStyle=color;g.globalAlpha=opacity;g.lineWidth=width;
      tilePaint(x,y,l+3,R,(cx,cy)=>{
        g.beginPath();g.moveTo(cx,cy);g.lineTo(cx+dx,cy-l);g.stroke();
      });
    }
    g.restore();
    res.grass = { map: tex(c), size: 5 };
    // Fine neutral grass detail: shorter, randomly directed strokes and
    // tiny soil flecks at a second physical wavelength. No vegetation
    // silhouette or cast shadow is invented; mip filtering handles distance.
    const D=512, [detail,dg]=cv(D);
    dg.fillStyle='#808080';dg.fillRect(0,0,D,D);
    seed=23173;
    for(let i=0;i<16000;i++){
      const x=rnd()*D,y=rnd()*D,angle=rnd()*Math.PI*2,len=rr(2.5,8.5);
      const shade=rr(38,217)|0,alpha=rr(.25,.68),width=rr(.55,1.35);
      dg.strokeStyle=`rgba(${shade},${shade},${shade},${alpha})`;dg.lineWidth=width;
      tilePaint(x,y,len+2,D,(cx,cy)=>{
        dg.beginPath();dg.moveTo(cx,cy);dg.lineTo(cx+Math.cos(angle)*len,cy+Math.sin(angle)*len);dg.stroke();
      });
    }
    // Small diffuse grass clumps (4–8cm radius) support an oblique
    // walking view where individual blades are below a pixel. Keep
    // contrast low and wrap boundaries: never return large tile blotches.
    for(let i=0;i<650;i++){
      const x=rnd()*D,y=rnd()*D,r=rr(12,23),shade=rr(75,181)|0;
      tilePaint(x,y,r,D,(cx,cy)=>{
        const spot=dg.createRadialGradient(cx,cy,0,cx,cy,r);
        spot.addColorStop(0,`rgba(${shade},${shade},${shade},.13)`);
        spot.addColorStop(1,`rgba(${shade},${shade},${shade},0)`);
        dg.fillStyle=spot;dg.fillRect(cx-r,cy-r,r*2,r*2);
      });
    }
    res.grass.detail=tex(detail,{srgb:false});
  }
  // brick pavers, 3 m tile
  {
    seed = 24; const [c, g] = cv(S); const [hc, h] = cv(S);
    g.fillStyle = '#7d6a5e'; g.fillRect(0, 0, S, S); h.fillStyle = '#505050'; h.fillRect(0, 0, S, S);
    const bw = S / 15, bh = bw / 2;
    for (let row = 0, y = 0; y < S; y += bh, row++) for (let x = -(row % 2) * bw / 2; x < S; x += bw) {
      g.fillStyle = jitter(['#9b5a46', '#a8624d', '#8c503f', '#b06e57'][(rnd() * 4) | 0], 0.2); g.fillRect(x + 1, y + 1, bw - 2, bh - 2);
      h.fillStyle = '#9a9a9a'; h.fillRect(x + 1.5, y + 1.5, bw - 3, bh - 3);
    }
    speckle(g, S, S, 15000, ['#5c4136', '#c08a75'], [1, 2], 0.25);
    blotches(g, S, S, 30, 'rgba(40,30,25,1)', [20, 90], 0.1);
    res.pavers = { map: tex(c), normalMap: tex(heightToNormal(hc, S / 2, 2.5), { srgb: false }), size: 3 };
  }
  // Hockfield Court: gray concrete unit pavers, in a 6x12 inch running
  // bond. Use a modest tile; the normal and albedo seams align exactly.
  {
    seed = 247; const s = S / 2, [c,g] = cv(s), [hc,h] = cv(s);
    const bw=s/10, bh=s/20, gap=s*.0027;
    g.fillStyle='#777770'; g.fillRect(0,0,s,s); h.fillStyle='#505050'; h.fillRect(0,0,s,s);
    for(let row=0;row<20;row++) for(let col=0;col<10;col++){
      const x=(col-(row%2)*.5)*bw,y=row*bh;
      const color=jitter(HOCKFIELD_COLORS[(rnd()*HOCKFIELD_COLORS.length)|0],.075);
      // Repeat wrapped half pavers with the very same color and normal.
      for(const xx of [x,x+s]){
        g.fillStyle=color; g.fillRect(xx+gap,y+gap,bw-2*gap,bh-2*gap);
        h.fillStyle='#999999'; h.fillRect(xx+gap,y+gap,bw-2*gap,bh-2*gap);
      }
    }
    speckle(g,s,s,5000,['#77746b','#bbb9af'],[1,1.6],.15);
    res.hockfieldPavers={map:tex(c),normalMap:tex(heightToNormal(hc,s/2,2.5),{srgb:false}),size:HOCKFIELD_TILE_METRES};
  }
  // flat roofing membrane with gravel, 8 m tile
  {
    seed = 25; const [c, g] = cv(S / 2);
    const s = S / 2; g.fillStyle = '#cdcdcb'; g.fillRect(0, 0, s, s);
    speckle(g, s, s, 30000, ['#86878a', '#b7b8ba', '#909193', '#c4c2bb'], [1, 2], 0.5);
    blotches(g, s, s, 30, 'rgba(30,30,30,1)', [10, 60], 0.12);
    g.strokeStyle = 'rgba(0,0,0,0.15)'; for (let x = 0; x < s; x += s / 6) { g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(x, 0, 2, s); }
    res.roof = { map: tex(c), size: 8 };
  }
  // sports turf with mowing stripes, 20 m tile
  {
    seed = 26; const [c, g] = cv(S / 2); const s = S / 2;
    g.fillStyle = '#597d48'; g.fillRect(0, 0, s, s);
    g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(0, 0, s / 2, s);
    speckle(g, s, s, 20000, ['#3f7535', '#5f9a52'], [1, 2], 0.4);
    res.turf = { map: tex(c), size: 20 };
  }
  return res;
}

// ------------------------------------------------------------------ foliage and misc
// Alpha-tested foliage loses its entire silhouette once the averaged alpha
// of a mip level drops below the cutoff. Filter in premultiplied space, then
// recover coverage independently at each level, including in the shadow pass.
function canopyMap(source, boost) {
  const t = new THREE.CanvasTexture(source);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.generateMipmaps = false;
  t.mipmaps = [source];
  let prev = source;
  for (let size = source.width / 2, level = 1; size >= 1; size /= 2, level++) {
    const [raw, g] = cv(size);
    g.drawImage(prev, 0, 0, size, size);
    prev = raw;
    const img = g.getImageData(0, 0, size, size);
    const gain = 1 + boost * THREE.MathUtils.smoothstep(level, 0, 6);
    for (let i = 3; i < img.data.length; i += 4) img.data[i] *= gain;
    const [map, out] = cv(size);
    out.putImageData(img, 0, 0);
    t.mipmaps.push(map);
  }
  return t;
}

export function makeTwigTexture() {
  const [canvas, g] = cv(256);
  seed = 489;
  g.lineCap = 'round';
  function fork(x, y, length, direction, depth) {
    const tx = x + length * Math.sin(direction), ty = y - length * Math.cos(direction);
    g.lineWidth = 0.55 + length * 0.055;
    g.strokeStyle = depth > 3 ? '#65594c' : '#594b40';
    g.beginPath(); g.moveTo(x,y); g.lineTo(tx,ty); g.stroke();
    if (depth === 0) return;
    fork(tx, ty, length * rr(.62, .76), direction * .82 + rr(-.21, .21), depth - 1);
    for (const side of [-1, 1]) {
      const f = rr(.48, .94);
      fork(x + (tx - x) * f, y + (ty - y) * f, length * rr(.48, .73),
        direction * .76 + side * rr(.34, .86), depth - 1);
    }
  }
  for (const a of [-.67, 0, .65]) fork(128, 256, a ? 51 : 72, a, 5);
  return canopyMap(canvas, .20);
}

export function makeLeafTexture() {
  const S = 256; const [c, g] = cv(S);
  seed = 31;
  g.clearRect(0, 0, S, S);
  for (let i = 0; i < 355; i++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * S * 0.46;
    const x = S / 2 + Math.cos(a) * r, y = S / 2 + Math.sin(a) * r;
    const l = rr(9, 18), w = l * 0.5, rot = rnd() * Math.PI * 2;
    const v = rr(0.68, 1.0);
    g.save(); g.translate(x, y); g.rotate(rot);
    g.fillStyle = `rgb(${v * 230 | 0},${v * 235 | 0},${v * 220 | 0})`;
    g.beginPath(); g.ellipse(0, 0, l / 2, w / 2, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(-l / 2, -0.4, l, 0.8);
    g.restore();
  }
  return canopyMap(c, 1.02);
}
export function makeBarkTexture() {
  const [c, g] = cv(128, 256); seed = 41;
  g.fillStyle = '#5b4a3c'; g.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 400; i++) { g.fillStyle = ['#3e3229', '#6d5a49', '#4a3d32'][(rnd() * 3) | 0]; g.globalAlpha = 0.5; g.fillRect(rnd() * 128, rnd() * 256, rr(1, 3), rr(10, 50)); }
  g.globalAlpha = 1;
  return tex(c, { aniso: 2 });
}
export function makeRadial(inner = 'rgba(255,214,150,0.9)', outer = 'rgba(255,214,150,0)') {
  const [c, g] = cv(128); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, inner); gr.addColorStop(0.35, inner.replace(/[\d.]+\)$/, '0.45)')); gr.addColorStop(1, outer);
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function textTexture(text, { w = 512, h = 128, font = '700 72px "Barlow Condensed", Arial Narrow, sans-serif', color = '#f6f1e3', jitter: j = 0, bg = null } = {}) {
  const [c, g] = cv(w, h);
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
  g.translate(w / 2, h / 2); g.rotate(j);
  g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = color; g.globalAlpha = 0.93; g.fillText(text, 0, 4);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
export function makeWaterNormal() {
  const S = 512; const h = new Float32Array(S * S); const TAU = Math.PI * 2;
  seed = 51;
  const waves = [];
  for (let i = 0; i < 28; i++) waves.push([((rnd() * 17) | 0) - 8, ((rnd() * 17) | 0) - 8 || 1, rnd() * TAU, rr(0.2, 1)]);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let v = 0; for (const [kx, ky, ph, a] of waves) v += a * Math.sin(TAU * (kx * x + ky * y) / S + ph) / Math.hypot(kx, ky);
    h[y * S + x] = v;
  }
  const [c, g] = cv(S); const img = g.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = h[y * S + (x + 1) % S] - h[y * S + (x - 1 + S) % S];
    const dy = h[((y + 1) % S) * S + x] - h[((y - 1 + S) % S) * S + x];
    let nx = -dx * 1.4, ny = -dy * 1.4, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const k = (y * S + x) * 4;
    img.data[k] = (nx * 0.5 + 0.5) * 255; img.data[k + 1] = (ny * 0.5 + 0.5) * 255; img.data[k + 2] = (nz * 0.5 + 0.5) * 255; img.data[k + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
