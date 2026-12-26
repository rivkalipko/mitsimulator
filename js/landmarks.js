// Hand-built landmark details layered on the OpenStreetMap buildings.
import * as THREE from 'three';
import { Acc, addBox, addWalls, addFlatPoly, offsetRing, ringArea, pip, hash1 } from './world.js';
import { FacadeAcc, T as FT, MAT as FMAT } from './facade.js';
import { textTexture } from './textures.js';
import { haydenWestEnd } from './specs.js';
import { STRATTON_SCULPTURE_PAVING } from './kresge-oval.js';

export const LANDMARK_REFS = ['W16', 'E53', 'E51-E40'];
const C = (h) => new THREE.Color(h);
const STONE = C('#ddd6c5'), STONE_D = C('#c9c1ae'), STONE_L = C('#e8e2d4');

const TAU = Math.PI * 2;
// frame for a facade: f runs along the wall, u points out of the building
function frameAt(cx, cz, ux, uz) {
  const fx = -uz, fz = ux;
  return { cx, cz, ux, uz, fx, fz, ry: Math.atan2(-fz, fx), at: (t, d) => [cx + fx * t + ux * d, cz + fz * t + uz * d] };
}
// box positioned in facade coordinates: t along the wall, d outward, y up; w along the wall, dd outward
function fbox(acc, F, t, d, y, w, h, dd, col) { const [x, z] = F.at(t, d); addBox(acc, x, y, z, w, h, dd, F.ry, col); }
function fpoint(F, t, d, y) { const [x, z] = F.at(t, d); return [x, y, z]; }
function wallPanel(acc, F, t0, t1, d, y0, y1, col) {
  acc.quad(fpoint(F, t0, d, y0), fpoint(F, t0, d, y1), fpoint(F, t1, d, y1), fpoint(F, t1, d, y0), col);
}
function eveningGlow(group, out, geometry, strength) {
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, toneMapped: false });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.visible = false;
  mesh.layers.set(1);
  group.add(mesh);
  const update = out.update;
  out.update = (dt, t, night) => {
    update(dt, t, night);
    mesh.visible = night > 0.04;
    material.opacity = night * strength;
  };
}
// A square steel member between two three-dimensional points.
function beamBetween(acc, a, b, halfWidth, col) {
  const direction = new THREE.Vector3().fromArray(b).sub(new THREE.Vector3().fromArray(a)).normalize();
  const vertical = Math.abs(direction.y) < 0.98 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const side = new THREE.Vector3().crossVectors(direction, vertical).normalize().multiplyScalar(halfWidth);
  const up = new THREE.Vector3().crossVectors(side, direction);
  const section = (p) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, u]) =>
    [p[0] + s * side.x + u * up.x, p[1] + s * side.y + u * up.y, p[2] + s * side.z + u * up.z]);
  const A = section(a), B = section(b);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; acc.quad(A[i], B[i], B[j], A[j], col); }
  acc.quad(A[0], A[1], A[2], A[3], col);
  acc.quad(B[3], B[2], B[1], B[0], col);
}
function cylAlong(acc, x, y, z, r, len, ax, az, col, seg = 16) {
  const sx = az, sz = -ax; // horizontal side vector
  const pt = (k, e) => { const t = (k / seg) * TAU; return [x + ax * e + sx * Math.sin(t) * r, y + Math.cos(t) * r, z + az * e + sz * Math.sin(t) * r]; };
  for (let k = 0; k < seg; k++) {
    const a0 = pt(k, -len / 2), a1 = pt(k + 1, -len / 2), b0 = pt(k, len / 2), b1 = pt(k + 1, len / 2);
    acc.tri(...a0, ...b0, ...b1, col); acc.tri(...a0, ...b1, ...a1, col);
    acc.tri(x - ax * len / 2, y, z - az * len / 2, ...a1, ...a0, col); acc.tri(x + ax * len / 2, y, z + az * len / 2, ...b0, ...b1, col);
  }
}
// fluted Ionic column with entasis, Attic base, volute capital and abacus
function ionicColumn(acc, world, F, t, d, y0, h, r) {
  const [x, z] = F.at(t, d);
  const seg = 48;
  const ring = (yy, rad, flute) => { const a = []; for (let i = 0; i < seg; i++) { const q = (i / seg) * TAU; const rr = rad * (flute && i % 2 ? 0.93 : 1); a.push([x + Math.cos(q) * rr, yy, z + Math.sin(q) * rr]); } return a; };
  const band = (y1, r1, y2, r2, col, flute = false) => { const A = ring(y1, r1, flute), B = ring(y2, r2, flute); for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; acc.tri(...A[i], ...B[j], ...A[j], col); acc.tri(...A[i], ...B[i], ...B[j], col); } };
  const baseH = 0.75, capH = 1.05, shaftH = h - baseH - capH;
  solidFacadeBox(acc, world, F, t, d, y0 + 0.17, r * 2.7, 0.34, r * 2.7, STONE_D);
  band(y0 + 0.34, r * 1.28, y0 + 0.5, r * 1.24, STONE); band(y0 + 0.5, r * 1.24, y0 + 0.56, r * 1.12, STONE_D);
  band(y0 + 0.56, r * 1.12, y0 + 0.66, r * 1.16, STONE); band(y0 + 0.66, r * 1.16, y0 + baseH, r * 1.02, STONE);
  const N = 10;
  for (let k = 0; k < N; k++) {
    const a = k / N, b = (k + 1) / N;
    const ra = r * (1 - 0.13 * Math.pow(a, 1.4)), rb = r * (1 - 0.13 * Math.pow(b, 1.4));
    band(y0 + baseH + shaftH * a, ra, y0 + baseH + shaftH * b, rb, STONE, true);
  }
  const top = y0 + baseH + shaftH, rt = r * 0.87;
  const solidCylinder = (base, top, radius) => {
    const footprint = ring(0, radius, false).flatMap(([x, , z]) => [x, z]);
    synthetic(world, { ring: footprint, base, top });
  };
  solidCylinder(y0 + 0.34, y0 + baseH, r * 1.16);
  solidCylinder(y0 + baseH, top + 0.36, r * 0.94);
  band(top, rt, top + 0.12, rt * 1.06, STONE_L); band(top + 0.12, rt * 1.06, top + 0.36, rt * 1.18, STONE_L);
  // volutes seen from the front as spirals: two horizontal cylinders along the depth axis
  for (const side of [-1, 1]) {
    const [vx, vz] = F.at(t + side * r * 1.08, d);
    cylAlong(acc, vx, top + 0.5, vz, 0.34 * (r / 0.8), r * 1.9, -F.ux, -F.uz, STONE_L);
    cylAlong(acc, vx + F.fx * side * 0.02, top + 0.5, vz + F.fz * side * 0.02, 0.16 * (r / 0.8), r * 1.95, -F.ux, -F.uz, STONE_D, 10);
  }
  solidFacadeBox(acc, world, F, t, d, top + 0.72, r * 2.0, 0.22, r * 1.8, STONE);
  solidFacadeBox(acc, world, F, t, d, top + capH - 0.12, r * 2.55, 0.24, r * 2.55, STONE_L);
}
// plain Tuscan column: square plinth, torus base, smooth tapering shaft, echinus and square abacus
function tuscanColumn(acc, F, t, d, y0, h, r, col = STONE, colD = STONE_D, colL = STONE_L) {
  const [x, z] = F.at(t, d); const seg = 32;
  const ring = (yy, rad) => { const a = []; for (let i = 0; i < seg; i++) { const q = (i / seg) * TAU; a.push([x + Math.cos(q) * rad, yy, z + Math.sin(q) * rad]); } return a; };
  const band = (y1, r1, y2, r2, c) => { const A = ring(y1, r1), B = ring(y2, r2); for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; acc.tri(...A[i], ...B[j], ...A[j], c); acc.tri(...A[i], ...B[i], ...B[j], c); } };
  addBox(acc, x, y0 + 0.16, z, r * 2.5, 0.32, r * 2.5, F.ry, colD);
  band(y0 + 0.32, r * 1.18, y0 + 0.44, r * 1.2, col); band(y0 + 0.44, r * 1.2, y0 + 0.55, r * 1.04, col);
  const sh = h - 1.25; for (let k = 0; k < 8; k++) { const a = k / 8, b = (k + 1) / 8; band(y0 + 0.55 + sh * a, r * (1 - 0.12 * a ** 1.5), y0 + 0.55 + sh * b, r * (1 - 0.12 * b ** 1.5), col); }
  const top = y0 + 0.55 + sh, rt = r * 0.88;
  band(top, rt, top + 0.1, rt * 1.05, colL); band(top + 0.1, rt * 1.05, top + 0.22, rt * 1.02, colD); band(top + 0.22, rt * 1.02, top + 0.45, rt * 1.3, colL);
  addBox(acc, x, top + 0.57, z, r * 2.6, 0.24, r * 2.6, F.ry, colL);
}
// carved inscription: dark letters on a transparent plane, placed just in front of a stone face
function inscription(group, text, F, t, d, y, w, h, opts = {}) {
  const c = document.createElement('canvas'); const W = 2048, H = Math.round(2048 * h / w); c.width = W; c.height = Math.max(64, H);
  const g = c.getContext('2d'); g.clearRect(0, 0, W, c.height);
  let size = c.height * 0.72; g.font = `600 ${size}px Cinzel, "Times New Roman", serif`;
  const sp = opts.spacing ?? 0.18; const measure = () => [...text].reduce((s, ch) => s + g.measureText(ch).width, 0) + sp * size * (text.length - 1);
  while (measure() > W * 0.98 && size > 8) { size *= 0.95; g.font = `600 ${size}px Cinzel, "Times New Roman", serif`; }
  let x = (W - measure()) / 2; const yb = c.height / 2 + size * 0.36;
  for (const ch of text) {
    g.fillStyle = 'rgba(255,250,240,0.35)'; g.fillText(ch, x + size * 0.03, yb + size * 0.04);
    g.fillStyle = opts.color || 'rgba(78,70,58,0.92)'; g.fillText(ch, x, yb);
    x += g.measureText(ch).width + sp * size;
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  const [px, pz] = F.at(t, d); m.position.set(px, y, pz); m.rotation.y = Math.atan2(F.ux, F.uz); m.receiveShadow = true;
  group.add(m); return m;
}
function doorLeaves(acc, F, t, y0, w, h, col) {
  fbox(acc, F, t, 0.05, y0 + h / 2 + 0.15, w + 0.5, h + 0.3, 0.12, C('#3a3328'));
  fbox(acc, F, t - w / 4, 0.1, y0 + h / 2, w / 2 - 0.04, h, 0.1, col); fbox(acc, F, t + w / 4, 0.1, y0 + h / 2, w / 2 - 0.04, h, 0.1, col);
  for (const s of [-1, 1]) for (const k of [0.3, 0.7]) fbox(acc, F, t + s * w / 4, 0.16, y0 + h * k, w / 2 - 0.35, h * 0.32, 0.03, col.clone().multiplyScalar(0.8));
}

// Draw the bronze tracery into both maps so only glass transmits light.
// A falloff at the sides models the deep stone reveals around the three bays.
function lobby7Grille(backlit) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 768;
  const g = c.getContext('2d');
  if (backlit) {
    const wash = g.createRadialGradient(130, 485, 24, 130, 485, 475);
    wash.addColorStop(0, '#fff1dc'); wash.addColorStop(0.5, '#c8b29f'); wash.addColorStop(1, '#615045');
    g.fillStyle = wash;
  } else g.fillStyle = '#1b2026';
  g.fillRect(0, 0, c.width, c.height);
  if (backlit) {
    const shade = g.createLinearGradient(0, 0, c.width, 0);
    shade.addColorStop(0, '#0009'); shade.addColorStop(0.18, '#0000');
    shade.addColorStop(0.82, '#0000'); shade.addColorStop(1, '#0009');
    g.fillStyle = shade; g.fillRect(0, 0, c.width, c.height);
  }
  g.strokeStyle = backlit ? '#000' : '#6b5a3e';
  g.lineWidth = 5;
  g.beginPath();
  for (let x = 0; x <= 256; x += 32) { g.moveTo(x, 0); g.lineTo(x, 768); }
  for (let y = 0; y <= 768; y += 48) { g.moveTo(0, y); g.lineTo(256, y); }
  g.stroke();
  g.lineWidth = 3;
  for (let y = 0; y < 768; y += 96) for (let x = 0; x < 256; x += 64) {
    g.beginPath(); g.arc(x + 32, y + 48, 18, 0, TAU); g.stroke();
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function openLobby7Doors(acc, glazing, group, door, view, bay) {
  const { x, z, ux, uz, width, height, floor } = door;
  const face = frameAt(x, z, ux, uz);
  const bronze = C('#504337'), trim = C('#857359'), kick = C('#675741');
  const stile = 0.08, leafWidth = width / 2 - 0.025;
  for (const side of [-1, 1]) {
    fbox(acc, face, side * (width + stile) / 2, 0, floor + height / 2, stile, height, 0.18, bronze);
    const [hx, hz] = face.at(side * width / 2, 0.07);
    const swing = THREE.MathUtils.degToRad(85);
    const tx = Math.sin(swing) * ux - side * Math.cos(swing) * face.fx;
    const tz = Math.sin(swing) * uz - side * Math.cos(swing) * face.fz;
    const leaf = frameAt(hx, hz, tz, -tx);
    for (const t of [stile / 2, leafWidth - stile / 2]) {
      fbox(acc, leaf, t, 0, floor + height / 2, stile, height, 0.065, bronze);
    }
    for (const [y, h, color] of [[height - 0.06, 0.12, bronze], [2.45, 0.055, trim], [1.02, 0.095, bronze], [0.21, 0.4, kick]]) {
      fbox(acc, leaf, leafWidth / 2, 0, floor + y, leafWidth - stile, h, 0.055, color);
    }
    wallPanel(glazing, leaf, stile, leafWidth - stile, 0, floor + 0.40, floor + height - 0.12, C('#a8bcc0'));
    // Pull on the street side and panic bar on the lobby side of the open leaf.
    fbox(acc, leaf, leafWidth - 0.17, side * 0.09, floor + 1.17, 0.035, 0.36, 0.045, trim);
    for (const y of [1.02, 1.32]) fbox(acc, leaf, leafWidth - 0.17, side * 0.048, floor + y, 0.035, 0.035, 0.09, trim);
    fbox(acc, leaf, leafWidth / 2, -side * 0.09, floor + 1.04, leafWidth - 0.18, 0.045, 0.08, trim);
    for (const t of [0.12, leafWidth - 0.12]) fbox(acc, leaf, t, -side * 0.055, floor + 1.04, 0.05, 0.065, 0.11, trim);
  }
  fbox(acc, face, 0, 0, floor + height + 0.06, width + 2 * stile, 0.12, 0.18, bronze);
  fbox(acc, face, 0, 0.095, floor + 0.012, width, 0.024, 0.22, trim);

  // Each bay looks into the same simulated rotunda from its own sill.
  // Project along the viewer's ray so the far wall stays put when walking past.
  const mat = new THREE.MeshBasicMaterial({ map: view, color: '#c5bfb5' });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.bay = { value: bay };
    shader.uniforms.entryNormal = { value: new THREE.Vector3(ux, 0, uz) };
    shader.uniforms.entryEye = { value: new THREE.Vector3(x, floor + 1.67, z) };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 entryPosition;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nentryPosition = (modelMatrix * vec4(position, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 entryPosition;
      uniform vec3 entryNormal, entryEye;
      uniform float bay;`).replace('#include <map_fragment>', `
      vec3 ray = entryPosition - cameraPosition;
      vec3 right = vec3(entryNormal.z, 0., -entryNormal.x);
      vec2 slope = vec2(dot(ray, right), ray.y) / max(-dot(ray, entryNormal), 0.001);
      vec2 aperture = vec2(dot(entryPosition - entryEye, right), entryPosition.y - entryEye.y);
      float depth = 28.;
      if (slope.y < -0.001) depth = clamp(-(aperture.y + 1.67) / slope.y, 0.03, depth);
      // The three 4:3 photographs use a 102-degree vertical field of view.
      vec2 uv = 0.5 + (slope + aperture / depth) * vec2(0.75, 1.0) / 2.4698;
      uv = clamp(uv, vec2(0.002), vec2(0.998));
      diffuseColor *= texture2D(map, vec2((bay + uv.x) / 3.0, uv.y));`);
  };
  const opening = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
  opening.position.set(x, floor + height / 2, z);
  opening.rotation.y = Math.atan2(ux, uz);
  opening.name = 'Lobby 7 open doorway';
  group.add(opening);
}

// centre line of a long thin footprint: grid it, take the longest shortest path (double BFS), simplify
function stripCenterline(b, s = 0.6) {
  const W = Math.ceil((b.maxx - b.minx) / s) + 1, H = Math.ceil((b.maxz - b.minz) / s) + 1;
  const ins = new Uint8Array(W * H); let first = -1;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (pip(b.minx + (i + 0.5) * s, b.minz + (j + 0.5) * s, b.ring)) { ins[i + j * W] = 1; if (first < 0) first = i + j * W; }
  if (first < 0) return null;
  const N8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  const bfs = (st) => {
    const d = new Int32Array(W * H).fill(-1), prev = new Int32Array(W * H).fill(-1); const q = [st]; d[st] = 0; let last = st;
    for (let h = 0; h < q.length; h++) { const c = q[h]; last = c; const ci = c % W, cj = (c - ci) / W;
      for (const [di, dj] of N8) { const ni = ci + di, nj = cj + dj; if (ni < 0 || nj < 0 || ni >= W || nj >= H) continue; const n = ni + nj * W; if (!ins[n] || d[n] >= 0) continue; d[n] = d[c] + 1; prev[n] = c; q.push(n); } }
    return { prev, last };
  };
  const a = bfs(first).last, r = bfs(a);
  const pts = []; for (let c = r.last; c >= 0; c = r.prev[c]) { const ci = c % W, cj = (c - ci) / W; pts.push([b.minx + (ci + 0.5) * s, b.minz + (cj + 0.5) * s]); if (c === a) break; }
  const dp = (p, eps) => { if (p.length < 3) return p; const [x1, z1] = p[0], [x2, z2] = p[p.length - 1]; const L = Math.hypot(x2 - x1, z2 - z1) || 1; let bi = 0, bd = 0;
    for (let i = 1; i < p.length - 1; i++) { const d = Math.abs((x2 - x1) * (z1 - p[i][1]) - (x1 - p[i][0]) * (z2 - z1)) / L; if (d > bd) { bd = d; bi = i; } }
    return bd > eps ? [...dp(p.slice(0, bi + 1), eps).slice(0, -1), ...dp(p.slice(bi), eps)] : [p[0], p[p.length - 1]]; };
  const line = dp(pts, 0.9); let len = 0; for (let i = 1; i < line.length; i++) len += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
  return { line, len, width: Math.max(1.6, Math.min(4.5, b.area / Math.max(len, 1))) };
}

// open faces of a building's ground pieces: long edges with nothing built right in front of them
function openFaces(world, refs, minLen = 10, maxBase = 1) {
  const out = [];
  for (const ref of refs) for (const p of world.byRef.get(ref)?.parts || []) {
    if (p.i < 0 || p.base > maxBase) continue;
    const r = p.ring, n = r.length / 2; let ar = 0; for (let k = 0; k < r.length; k += 2) { const j = (k + 2) % r.length; ar += r[k] * r[j + 1] - r[j] * r[k + 1]; }
    const sg = ar > 0 ? 1 : -1;
    for (let k = 0; k < n; k++) {
      const i = k * 2, j = ((k + 1) % n) * 2; const L = Math.hypot(r[j] - r[i], r[j + 1] - r[i + 1]); if (L < minLen) continue;
      const ux = sg * (r[j + 1] - r[i + 1]) / L, uz = -sg * (r[j] - r[i]) / L, mx = (r[i] + r[j]) / 2, mz = (r[i + 1] + r[j + 1]) / 2;
      if (world.solidAt(mx + ux * 2.5, p.base + 2, mz + uz * 2.5)) continue;
      out.push({ part: p, L, ux, uz, mx, mz, top: p.wallTop, base: p.base });
    }
  }
  return out;
}
// distance along a face's outward normal to the nearest street with the given name (Infinity if none within 45 m)
function streetAhead(world, f, name) {
  for (let d = 3; d < 45; d += 2) { const s = world.streetAt(f.mx + f.ux * d, f.mz + f.uz * d); if (s && s.n && s.n.includes(name)) return d; }
  return Infinity;
}

// march from (x,z) along (ux,uz) until leaving every building part with the given ref (and height > minH)
function exitPoint(world, ref, x, z, ux, uz, minH = 15) {
  const parts = world.byRef.get(ref)?.parts || [];
  for (let t = 0; t < 200; t += 0.5) {
    const px = x + ux * t, pz = z + uz * t;
    if (!parts.some((b) => b.top > minH && b.base < 1 && world.inside(b, px, pz))) return { x: px, z: pz, t };
  }
  return { x: x + ux * 40, z: z + uz * 40, t: 40 };
}

function synthetic(world, rec) {
  const ring = Float64Array.from(rec.ring);
  let minx = Infinity, minz = Infinity, maxx = -Infinity, maxz = -Infinity, sx = 0, sz = 0;
  for (let k = 0; k < ring.length; k += 2) { minx = Math.min(minx, ring[k]); maxx = Math.max(maxx, ring[k]); minz = Math.min(minz, ring[k + 1]); maxz = Math.max(maxz, ring[k + 1]); sx += ring[k]; sz += ring[k + 1]; }
  const n = ring.length / 2;
  const b = Object.assign({ i: -1, holes: [], base: 0, roof: 'flat', rh: 0, name: '', ref: '', kind: '', R: 1, Rmax: 1 }, rec, { ring, minx, minz, maxx, maxz, cx: rec.cx ?? sx / n, cz: rec.cz ?? sz / n, area: Math.abs(ringArea(ring)) });
  if (b.wallTop === undefined) b.wallTop = b.top - b.rh;
  world.addBuilding(b);
  return b;
}

// Slice the rendered geodesic panels at player height. Opposite hemispheres are symmetric about the equator.
function radomeCollision(dome) {
  const { x, y, z } = dome.position, positions = dome.geometry.attributes.position;
  const edges = [], upperPlanes = [], levels = new Set(), seen = new Set();
  for (let i = 0; i < positions.count; i += 3) {
    const tri = [0, 1, 2].map(j => new THREE.Vector3().fromBufferAttribute(positions, i + j));
    const plane = new THREE.Plane().setFromCoplanarPoints(...tri);
    if (plane.normal.y > 1e-5) upperPlanes.push(plane);
    for (let j = 0; j < 3; j++) {
      let a = tri[j], b = tri[(j + 1) % 3];
      if (a.y > b.y) [a, b] = [b, a];
      if (b.y - a.y < 1e-5) continue;
      const key = [a.x,a.y,a.z,b.x,b.y,b.z].map(t => Math.round(t * 1e4)).join(',');
      if (seen.has(key)) continue;
      seen.add(key); levels.add(a.y); levels.add(b.y);
      edges.push({ a, b });
    }
  }
  const elevations = [...levels].sort((a, b) => a - b);
  const bands = [];
  for (let i = 1; i < elevations.length; i++) {
    const low = elevations[i - 1], high = elevations[i];
    if (high - low < 1e-5) continue;
    const middle = (low + high) / 2;
    const crossings = edges.filter(({ a, b }) => a.y < middle && b.y > middle).map(({ a, b }) => {
      const dx = (b.x - a.x) / (b.y - a.y), dz = (b.z - a.z) / (b.y - a.y);
      const mx = a.x + dx * (middle - a.y), mz = a.z + dz * (middle - a.y);
      return { a, dx, dz, angle: Math.atan2(mz, mx) };
    }).sort((a, b) => a.angle - b.angle);
    bands.push({ high, crossings, ring: new Float64Array(crossings.length * 2) });
  }
  const contactRing = (feet, head) => {
    const h = THREE.MathUtils.clamp(y, feet, head) - y;
    const band = bands.find(b => b.high >= h) || bands[bands.length - 1];
    for (let i = 0; i < band.crossings.length; i++) {
      const { a, dx, dz } = band.crossings[i];
      band.ring[i * 2] = x + a.x + dx * (h - a.y);
      band.ring[i * 2 + 1] = z + a.z + dz * (h - a.y);
    }
    return band.ring;
  };
  function roofHeight(px, pz) {
    let height = Infinity;
    for (const { normal, constant } of upperPlanes) {
      height = Math.min(height, (-constant - normal.x * (px - x) - normal.z * (pz - z)) / normal.y);
    }
    return y + height;
  }
  return { ring: contactRing(y, y).slice(), base: y + elevations[0], top: y + elevations.at(-1), contactRing, roofHeight };
}

function solidFacadeBox(acc, world, F, t, d, y, width, height, depth, color, walkable = false) {
  fbox(acc, F, t, d, y, width, height, depth, color);
  const ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([side, end]) =>
    F.at(t + side * width / 2, d + end * depth / 2));
  synthetic(world, { ring, base: y - height / 2, top: y + height / 2 });
  if (walkable) world.addWalkSurface(ring, y + height / 2);
}

export function buildLandmarks(scene, world) {
  const group = new THREE.Group(); scene.add(group);
  const stone = new Acc(); const colliders = [];
  world.extraColliders = colliders;
  const out = { group, update() {} };
  const gd = world.greatDome;

  // ---------------- Killian Court axis, Building 10's colonnade, the drum and the Great Dome
  if (gd) {
    // Use the portico normal. Averaging lawn vertices displaces the view
    // toward Building 4 because the two edges have different point counts.
    const ux = .410, uz = .912;
    const strip = world.portico10;
    let F, W;
    if (strip) {
      const r = strip.ring; const pts = [[r[0], r[1]], [r[2], r[3]], [r[4], r[5]], [r[6], r[7]]];
      pts.sort((a, b) => Math.hypot(a[0] - gd.cx, a[1] - gd.cz) - Math.hypot(b[0] - gd.cx, b[1] - gd.cz));
      const [A, B] = pts; const om = [(pts[2][0] + pts[3][0]) / 2, (pts[2][1] + pts[3][1]) / 2];
      const cxm = (A[0] + B[0]) / 2, czm = (A[1] + B[1]) / 2;
      W = Math.hypot(B[0] - A[0], B[1] - A[1]);
      let nx = om[0] - cxm, nz = om[1] - czm; const nl = Math.hypot(nx, nz); nx /= nl; nz /= nl;
      F = frameAt(cxm, czm, nx, nz);
      world.removeBuildings((b) => b === strip);
    } else { const f = exitPoint(world, '10', gd.cx, gd.cz, ux, uz, 20); F = frameAt(f.x, f.z, ux, uz); W = 43.6; }
    const [courtX, courtZ] = F.at(0, 73);
    const court = out.court = { x: courtX, z: courtZ };
    out.axis = { x: F.ux, z: F.uz };
    const solid = (...shape) => solidFacadeBox(stone, world, F, ...shape);
    // three broad steps up to the stylobate
    for (let k = 0; k < 3; k++) { const dd = 7.4 - k * 0.8; solid(0, dd / 2, 0.15 + k * 0.3, W + 9 - k * 0.5, 0.3, dd, k % 2 ? STONE : STONE_D, true); }
    const y0 = 0.9, colD = 3.3, colH = 14.6;
    for (let i = 0; i < 10; i++) {
      const t = -W / 2 + 2.4 + i * (W - 4.8) / 9;
      ionicColumn(stone, world, F, t, colD, y0, colH, 0.79);
    }
    for (const s of [-1, 1]) solid(s * (W / 2 + 0.5), (colD + 0.9) / 2, y0 + colH / 2, 2.0, colH, colD + 0.9, STONE);
    // entablature: architrave, inscribed frieze, dentil cornice, blocking course
    const ey = y0 + colH, ed = colD + 1.3;
    solid(0, ed / 2, ey + 0.32, W + 5.2, 0.64, ed, STONE_D);
    solid(0, ed / 2 + 0.05, ey + 1.02, W + 5.3, 0.76, ed + 0.1, STONE);
    solid(0, ed / 2 + 0.1, ey + 2.4, W + 5.2, 2.0, ed + 0.2, STONE);
    solid(0, ed / 2 + 0.11, ey + 3.52, W + 5.2, 0.24, ed + 0.22, STONE_D);
    for (let t = -W / 2 - 2.4; t <= W / 2 + 2.4; t += 0.55) fbox(stone, F, t, ed + 0.32, ey + 3.52, 0.26, 0.26, 0.22, STONE_L);
    solid(0, (ed + 0.7) / 2, ey + 3.82, W + 6.2, 0.36, ed + 0.7, STONE_L);
    solid(0, (ed + 1.0) / 2, ey + 4.12, W + 6.6, 0.26, ed + 1.0, STONE);
    solid(0, (ed - 0.2) / 2, ey + 4.75, W + 4.8, 1.0, ed - 0.2, STONE_D);
    // coffered soffit between the facade and the colonnade
    const dark = C('#a39b88');
    for (let t = -W / 2 + 1.2; t < W / 2 - 1; t += 2.17) for (const d of [0.95, 2.35]) fbox(stone, F, t, d, ey - 0.03, 1.6, 0.04, 1.05, dark);
    inscription(group, 'MASSACHVSETTS INSTITVTE OF TECHNOLOGY', F, 0, ed + 0.22, ey + 2.4, W * 0.88, 1.15);
    // three red doors at the foot of the colonnade
    for (const t of [-(W - 4.8) / 18 * 2, 0, (W - 4.8) / 18 * 2]) doorLeaves(stone, F, t, y0, 2.6, 4.6, C('#8e2c25'));
    out.portico = { x: F.cx, z: F.cz };
    out.porticoTop = ey + 5.25;
    const [lx, lz] = F.at(0, 5.5); out.lobby10 = { x: lx, z: lz, ux: F.ux, uz: F.uz };
    // Framed date tablet on the court side of the limestone drum.
    const drum = world.byRef.get('10')?.parts.find(q => q.rotunda && q.top - q.base > 5);
    if (drum) {
      const { R, cx, cz, top } = drum;
      const TF = frameAt(cx + F.ux * R, cz + F.uz * R, F.ux, F.uz);
      fbox(stone, TF, 0, -.13, top - 4.35, 7.2, 2.3, .54, STONE_D);
      for (const sign of [-1, 1]) {
        fbox(stone, TF, sign * 3.52, .16, top - 4.35, .16, 2.3, .15, STONE_L);
        fbox(stone, TF, 0, .16, top - 4.35 + sign * 1.07, 7.2, .16, .15, STONE_L);
      }
      inscription(group, 'MCMXVI', TF, 0, .16, top - 4.35, 6.4, 1.7, { spacing: .18 });
    }
    out.courtFrame = new THREE.Vector4(F.cx, F.cz, F.ux, F.uz);
    out.courtWidth = W;
    // Killian Court friezes: the great names on the wings facing the court
    const NAMES = ['ARISTOTLE', 'NEWTON', 'FRANKLIN', 'PASTEUR', 'LAVOISIER', 'FARADAY', 'ARCHIMEDES', 'DA VINCI', 'DARWIN', 'COPERNICUS'];
    let ni = 0;
    for (const ref of ['3', '4', '1', '2']) {
      for (const p of world.byRef.get(ref)?.parts || []) {
        if (p.base > 0.5 || p.top < 20) continue;
        const r = p.ring, n = r.length; const s = ringArea(r) > 0 ? 1 : -1;
        for (let i = 0; i < n; i += 2) {
          const j = (i + 2) % n; const ax = r[i], az = r[i + 1], bx = r[j], bz = r[j + 1];
          const len = Math.hypot(bx - ax, bz - az); if (len < 18) continue;
          const nx = s * (bz - az) / len, nz = -s * (bx - ax) / len;
          const mx = (ax + bx) / 2, mz = (az + bz) / 2;
          const tc = [court.x - mx, court.z - mz]; const tl = Math.hypot(...tc);
          if (tl > 110 || (nx * tc[0] + nz * tc[1]) / tl < 0.8) continue;
          const EF = frameAt(mx, mz, nx, nz);
          const fy = p.wallTop - 4.4 - 1.0;
          const count = Math.max(1, Math.floor(len / 22));
          for (let k = 0; k < count; k++) {
            const t = -len / 2 + (k + 0.5) * len / count;
            inscription(group, NAMES[ni++ % NAMES.length], EF, t, 0.06, fy, Math.min(14, len / count * 0.8), 0.95);
          }
        }
      }
    }
  }

  // ---------------- Lobby 7: four Ionic columns in antis atop a broad flight of steps, facing Mass Ave
  const lob = world.byRef.get('7')?.parts.find((b) => b.roof === 'dome');
  const lobbyAttic = world.lobby7Attic;
  if (lob && lobbyAttic) {
    // Align the hand-built frontage to the mapped attic, including its angle.
    const [ax, az, fx0, fz0, fx1, fz1, bx, bz] = lobbyAttic.ring;
    const span = Math.hypot(fx1 - fx0, fz1 - fz0);
    const ux = (fz0 - fz1) / span, uz = (fx1 - fx0) / span;
    const F = frameAt((ax + bx) / 2, (az + bz) / 2, ux, uz);
    world.removeBuildings((b) => b === lobbyAttic);
    // The new landing is 2.2 m high and would hide these faces from openFaces' street probe.
    const lobbyFaces = openFaces(world, ['7'], 4);
    const solid = (...shape) => solidFacadeBox(stone, world, F, ...shape);
    const front = ((fx0 + fx1) / 2 - F.cx) * ux + ((fz0 + fz1) / 2 - F.cz) * uz;
    const stH = 2.2, nSteps = 10, stD = 0.42, styl = 3.8;
    solid(0, styl / 2, stH / 2, 25, stH, styl, STONE_D, true);
    for (let k = 0; k < nSteps; k++) { const h = stH - k * stH / nSteps; solid(0, styl + (k + 0.5) * stD, h / 2, 25 - k * 0.1, h, stD + 0.01, k % 2 ? STONE : STONE_D, true); }
    for (const s of [-1, 1]) solid(s * 13.1, (styl + nSteps * stD) / 2, 0.6, 0.9, 1.2, styl + nSteps * stD, STONE);
    const y0 = stH, colH = 12.4;
    for (const t of [-6.45, -2.15, 2.15, 6.45]) ionicColumn(stone, world, F, t, 2.0, y0, colH, 0.72);
    for (const s of [-1, 1]) solid(s * 10.55, 1.65, y0 + colH / 2, 3.0, colH, 3.5, STONE);
    const ey = y0 + colH, ed = 3.45;
    solid(0, ed / 2, ey + 0.6, 25.0, 1.2, ed, STONE_D);
    solid(0, ed / 2 + 0.05, ey + 1.95, 25.3, 1.5, ed + 0.1, STONE);
    solid(0, ed / 2 + 0.065, ey + 2.82, 25.3, 0.24, ed + 0.13, STONE_D);
    for (let t = -12.1; t <= 12.1; t += 0.55) fbox(stone, F, t, ed + 0.22, ey + 2.84, 0.24, 0.24, 0.2, STONE_L);
    solid(0, (ed + 0.6) / 2, ey + 3.12, 26.1, 0.36, ed + 0.6, STONE_L);
    const founder = inscription(group, 'WILLIAM BARTON ROGERS FOVNDER', F, 0, ed + 0.12, ey + 1.95, 21.4, 0.96);
    founder.name = 'Lobby 7 founder inscription';

    const atticBase = ey + 3.29, atticTop = lobbyAttic.top;
    const backing = -0.3, atticDepth = front - backing;
    solid(0, (front + backing) / 2, (atticBase + atticTop) / 2, span, atticTop - atticBase, atticDepth, STONE);
    solid(0, (front + backing) / 2, atticTop - 0.08, span + 0.16, 0.17, atticDepth + 0.15, STONE_L);

    const plaqueWidth = span - 2.15, plaqueY = atticTop - 1.72;
    for (const side of [-1, 1]) {
      fbox(stone, F, 0, front + 0.061, plaqueY + side * 0.76, plaqueWidth, 0.16, 0.13, STONE_L);
      fbox(stone, F, side * (plaqueWidth - 0.14) / 2, front + 0.061, plaqueY, 0.14, 1.38, 0.13, STONE_D);
    }
    const institute = inscription(group, 'MASSACHVSETTS · INSTITVTE · OF · TECHNOLOGY', F, 0, front + 0.022, plaqueY, plaqueWidth - 0.65, 1.04,
      { spacing: 0.085 });
    institute.name = 'Lobby 7 institute inscription';
    // tall windows with bronze tracery behind the columns, doors beneath
    const gm = new THREE.MeshStandardMaterial({
      map: lobby7Grille(false), emissiveMap: lobby7Grille(true), emissive: 0xffd6a0, emissiveIntensity: 0,
      roughness: 0.3, metalness: 0.4, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    out.update = (dt, t, night) => { gm.emissiveIntensity = 0.51 * night; };
    const wallFaces = lobbyFaces.filter((wall) =>
      wall.top >= y0 + 12.6 && wall.ux * F.ux + wall.uz * F.uz > 0.95 &&
      Math.abs((wall.mx - F.cx) * F.ux + (wall.mz - F.cz) * F.uz) < 3
    ).map((wall) => {
      const host = frameAt(wall.mx, wall.mz, wall.ux, wall.uz);
      const center = (wall.mx - F.cx) * F.fx + (wall.mz - F.cz) * F.fz;
      const span = host.fx * F.fx + host.fz * F.fz;
      return { host, center, span, lo: center - wall.L * span / 2, hi: center + wall.L * span / 2 };
    });
    const grilleCenters = [-4.3, 0, 4.3], low = y0 + 4.0, high = ey - 0.07;
    const entryView = new THREE.TextureLoader().load(new URL('../assets/lobby7-entry.jpg', import.meta.url).href);
    entryView.colorSpace = THREE.SRGBColorSpace;
    const doors = [], doorGlass = new Acc();
    for (const wall of wallFaces) {
      const jamb = (start, end, bottom, top) => {
        const lo = Math.max(wall.lo, start), hi = Math.min(wall.hi, end);
        if (hi - lo < 0.008) return;
        wallPanel(stone, wall.host, (lo - wall.center) / wall.span, (hi - wall.center) / wall.span, 0.016, bottom, top, STONE);
      };
      const lo = -8.8, hi = 8.8;
      jamb(lo, hi, y0, low);
      jamb(lo, hi, high, ey + 2.85);
      let left = lo;
      for (const center of grilleCenters) {
        jamb(left, center - 1.60, low, high);
        left = center + 1.60;
      }
      jamb(left, hi, low, high);
    }
    for (const [bay, t] of grilleCenters.entries()) {
      const outerLeft = t - 1.60, outerRight = t + 1.60;
      for (const wall of wallFaces) {
        const lo = Math.max(wall.lo, outerLeft), hi = Math.min(wall.hi, outerRight);
        if (hi - lo < 0.008) continue;
        const a = (lo - wall.center) / wall.span, b = (hi - wall.center) / wall.span;
        const [x0,z0] = wall.host.at(a,0), [x1,z1] = wall.host.at(b,0);
        const u0 = (lo - outerLeft) / 3.20, u1 = (hi - outerLeft) / 3.20;
        const panel = new THREE.BufferGeometry();
        panel.setAttribute('position', new THREE.Float32BufferAttribute([x0,low,z0,x0,high,z0,x1,high,z1,x1,low,z1],3));
        panel.setAttribute('uv', new THREE.Float32BufferAttribute([u0,0,u0,1,u1,1,u1,0],2));
        panel.setIndex([0,1,2,0,2,3]);
        panel.computeVertexNormals();
        const sash = new THREE.Mesh(panel,gm);
        sash.name = 'Lobby 7 bronze grille';
        group.add(sash);
      }
      const wall = wallFaces.find((candidate) => t >= candidate.lo && t <= candidate.hi);
      const host = wall ? wall.host : F;
      const offset = wall ? (t - wall.center) / wall.span : t;
      const [x, z] = host.at(offset, 0.12);
      const door = { x, z, ux: host.ux, uz: host.uz, width: 2.4, height: 3.6, floor: y0 };
      openLobby7Doors(stone, doorGlass, group, door, entryView, bay);
      doors.push(door);
    }
    const glazing = new THREE.Mesh(doorGlass.geometry(), new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.18, metalness: 0.16, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide,
    }));
    group.add(glazing);
    const [lx, lz] = F.at(0, styl + nSteps * stD + 1.5);
    out.massAveFrame = new THREE.Vector4(F.cx, F.cz, F.ux, F.uz);
    out.lobby7 = { x: lx, z: lz, ux, uz, doors };
  }

  // ---------------- Kresge Auditorium: one eighth of a sphere resting on three points
  const kParts = world.byRef.get('W16')?.parts || [];
  if (kParts.length) {
    const main = kParts.reduce((a, b) => (b.top > a.top ? b : a));
    // three corners = the vertices of the footprint that span the biggest triangle
    const r = main.ring, n = r.length / 2; let bestT = null, bestA = 0;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) {
      const a = Math.abs((r[j * 2] - r[i * 2]) * (r[k * 2 + 1] - r[i * 2 + 1]) - (r[k * 2] - r[i * 2]) * (r[j * 2 + 1] - r[i * 2 + 1])) / 2;
      if (a > bestA) { bestA = a; bestT = [i, j, k]; }
    }
    const P = bestT.map((i) => [r[i * 2], r[i * 2 + 1]]);
    // circumcenter
    const [ax, az] = P[0], [bx, bz] = P[1], [cx, cz] = P[2];
    const d = 2 * (ax * (bz - cz) + bx * (cz - az) + cx * (az - bz));
    const ox = ((ax * ax + az * az) * (bz - cz) + (bx * bx + bz * bz) * (cz - az) + (cx * cx + cz * cz) * (az - bz)) / d;
    const oz = ((ax * ax + az * az) * (cx - bx) + (bx * bx + bz * bz) * (ax - cx) + (cx * cx + cz * cz) * (bx - ax)) / d;
    const rc = Math.hypot(ax - ox, az - oz); const H = 16.5;
    const h0 = (rc * rc - H * H) / (2 * H), R = H + h0;
    const shellY = (x, z) => Math.max(0, Math.sqrt(Math.max(0, R * R - (x - ox) ** 2 - (z - oz) ** 2)) - h0);
    const shell = new Acc(true, 6), glass = new Acc(true);
    const N = 30, thickness = 0.18, determinant = (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
    const shellC = C('#d9d6cf'), soffitC = shellC.clone().multiplyScalar(0.75);
    const points = Array.from({ length: N + 1 }, (_, i) => Array.from({ length: N + 1 - i }, (_, j) => {
      const a = i / N, b = j / N;
      const x = ax + (bx - ax) * a + (cx - ax) * b, z = az + (bz - az) * a + (cz - az) * b;
      return [x, shellY(x, z) + 0.05, z];
    }));
    const pt = (i, j) => points[i][j];
    const underside = ([x, y, z]) => [x, y - thickness, z];
    const front = determinant < 0;
    const shellTriangle = (p, q, r) => {
      const [b, c] = front ? [q, r] : [r, q];
      shell.tri(...p, ...b, ...c, shellC);
      shell.tri(...underside(p), ...underside(c), ...underside(b), soffitC);
    };
    for (let i = 0; i < N; i++) for (let j = 0; j < N - i; j++) {
      const B = pt(i + 1, j), Cc = pt(i, j + 1);
      shellTriangle(pt(i, j), B, Cc);
      if (i + j < N - 1) shellTriangle(B, pt(i + 1, j + 1), Cc);
    }
    // smooth the shell normals: recompute as radial from the sphere center
    for (let k = 0; k < shell.pos.length; k += 3) {
      const x = shell.pos[k], y = shell.pos[k + 1], z = shell.pos[k + 2];
      const sgn = shell.nor[k + 1] >= 0 ? 1 : -1;
      const nx = x - ox, ny = y + h0 + (sgn < 0 ? thickness : 0), nz = z - oz;
      const l = Math.hypot(nx, ny, nz);
      shell.nor[k] = sgn * nx / l; shell.nor[k + 1] = sgn * ny / l; shell.nor[k + 2] = sgn * nz / l;
    }
    const edge = (a, b) => {
      if (front) shell.quad(b, a, underside(a), underside(b), soffitC);
      else shell.quad(a, b, underside(b), underside(a), soffitC);
    };
    for (let i = 0; i < N; i++) {
      edge(pt(i, 0), pt(i + 1, 0));
      edge(pt(N - i, i), pt(N - i - 1, i + 1));
      edge(pt(0, N - i), pt(0, N - i - 1));
    }
    // Interpolate on the same triangular grid used to draw the slab.
    const roofHeight = (x, z) => {
      const dx = x - ax, dz = z - az;
      const a = THREE.MathUtils.clamp(N * (dx * (cz - az) - dz * (cx - ax)) / determinant, 0, N);
      const b = THREE.MathUtils.clamp(N * ((bx - ax) * dz - (bz - az) * dx) / determinant, 0, N - a);
      const i = Math.min(N - 1, Math.floor(a)), j = Math.min(N - i - 1, Math.floor(b));
      const u = a - i, v = b - j;
      if (u + v <= 1 || i + j === N - 1) return (1 - u - v) * pt(i, j)[1] + u * pt(i + 1, j)[1] + v * pt(i, j + 1)[1];
      return (1 - v) * pt(i + 1, j)[1] + (u + v - 1) * pt(i + 1, j + 1)[1] + (1 - u) * pt(i, j + 1)[1];
    };
    // glass walls under each arch, set back from the edge
    const gx = (ax + bx + cx) / 3, gz = (az + bz + cz) / 3;
    const glassRing = [];
    for (let e = 0; e < 3; e++) {
      const [x1, z1] = P[e], [x2, z2] = P[(e + 1) % 3];
      const segs = 24; let dist = 0;
      for (let s = 0; s < segs; s++) {
        const t1 = s / segs, t2 = (s + 1) / segs;
        const inset = 1.8;
        const p1 = [x1 + (x2 - x1) * t1, z1 + (z2 - z1) * t1], p2 = [x1 + (x2 - x1) * t2, z1 + (z2 - z1) * t2];
        const q = (p) => { const dx = gx - p[0], dz = gz - p[1]; const l = Math.hypot(dx, dz); return [p[0] + dx / l * inset, p[1] + dz / l * inset]; };
        const a1 = q(p1), a2 = q(p2);
        glassRing.push(...a1);
        const h1 = roofHeight(...a1) - thickness * 0.55, h2 = roofHeight(...a2) - thickness * 0.55;
        if (h1 < 0.3 && h2 < 0.3) continue;
        const len = Math.hypot(a2[0] - a1[0], a2[1] - a1[1]);
        const nx = -(a2[1] - a1[1]) / len, nz = (a2[0] - a1[0]) / len;
        const sgn = (gx - a1[0]) * nx + (gz - a1[1]) * nz > 0 ? -1 : 1;
        const u0 = dist / 12.8, u1 = (dist + len) / 12.8; dist += len;
        const col = C('#ffffff');
        const V = [[a1[0], 0, a1[1], u0, 0], [a2[0], 0, a2[1], u1, 0], [a2[0], h2, a2[1], u1, h2 / 15.6], [a1[0], h1, a1[1], u0, h1 / 15.6]];
        const fwd = ((-(a2[1] - a1[1])) * nx * sgn + (a2[0] - a1[0]) * nz * sgn) > 0;
        const order = fwd ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
        for (const k of order) { const v = V[k]; glass.v(v[0], v[1], v[2], nx * sgn, 0, nz * sgn, col, v[3], v[4]); }
      }
    }
    const shellMat = new THREE.MeshStandardMaterial({ map: world.groundTex.concrete.map, vertexColors: true, roughness: 0.75 });
    const sm = new THREE.Mesh(shell.geometry(), shellMat); sm.name = 'Kresge concrete shell'; sm.castShadow = sm.receiveShadow = true; group.add(sm);
    const gm = new THREE.Mesh(glass.geometry(), world.facadeMats.glass); gm.name = 'Kresge inset glass walls'; gm.castShadow = gm.receiveShadow = true; group.add(gm);
    // The slab and enclosed volume leave the apron clear below the overhang.
    world.removeBuildings((b) => b.ref === 'W16');
    const identity = { name: 'W16 Kresge Auditorium', ref: 'W16', top: H + 0.05, roofHeight };
    synthetic(world, { ...identity, ring: P.flat(), base: 0.05 - thickness, roof: 'shell', baseHeight: (x, z) => roofHeight(x, z) - thickness });
    synthetic(world, { ...identity, ring: glassRing });
  }

  // ---------------- Green Building radome
  const g54 = world.byRef.get('54');
  if (g54) {
    const top = g54.top; const x = g54.cx, z = g54.cz;
    const dome = new THREE.Mesh(new THREE.IcosahedronGeometry(5.2, 2), new THREE.MeshStandardMaterial({ color: 0xf4f3ef, roughness: 0.5, flatShading: true }));
    dome.position.set(x, top + 4.6, z); dome.castShadow = true; group.add(dome);
    addBox(stone, x, top + 1.3, z, 6.5, 2.6, 6.5, 0, C('#b9b6ad'));
    for (let k = 0; k < 3; k++) addBox(stone, x + 9 + k * 1.2, top + 3, z - 6 + k * 3, 0.15, 6, 0.15, 0, C('#5a5d61'));
    const identity = { name: '54 Green Building', ref: '54' };
    synthetic(world, { ...identity, ...radomeCollision(dome) });
    synthetic(world, { ...identity, base: top, top: top + 2.6,
      ring: [x-3.25,z-3.25, x+3.25,z-3.25, x+3.25,z+3.25, x-3.25,z+3.25] });
  }

  // ---------------- MIT Chapel bell spire
  const ch = world.byRef.get('W15')?.parts.reduce((a, b) => (b.area > a.area ? b : a));
  if (ch) {
    const x = ch.cx, z = ch.cz, y = ch.top;
    const metal = C('#b9bcbf');
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4; addBox(stone, x + Math.cos(a) * 0.5, y + 4.5, z + Math.sin(a) * 0.5, 0.08, 9, 0.08, a, metal); }
    for (let k = 0; k < 5; k++) addBox(stone, x, y + 1.5 + k * 1.8, z, 1.1 - k * 0.15, 0.06, 0.06, k * 0.7, metal);
    addBox(stone, x, y + 9.5, z, 0.05, 1.5, 0.05, 0, metal);
    // the moat that reflects light up through the arches into the sanctuary
    const a1 = offsetRing(ch.ring, 2.6), a2 = offsetRing(ch.ring, -2.6);
    const outer = Math.abs(ringArea(a1)) > Math.abs(ringArea(a2)) ? a1 : a2;
    const moat = new Acc(); addFlatPoly(moat, outer, [ch.ring], 0.06, C('#203034'));
    const rim = new Acc(); addWalls(rim, outer, 0, 0.32, C('#9b958a'), 1); addFlatPoly(rim, offsetRing(outer, outer === a1 ? 0.3 : -0.3), [outer], 0.32, C('#b0aa9e'));
    const mm = new THREE.Mesh(moat.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.06, metalness: 0.4, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -4 }));
    mm.receiveShadow = true; group.add(mm);
    const rm = new THREE.Mesh(rim.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 })); rm.receiveShadow = true; group.add(rm);
  }

  // ---------------- Stata Center: Gehry's leaning, twisting towers of steel, brick, stucco and painted metal
  //                  rising from the four-storey podium, crowned by curling brushed-steel shells
  const st = world.byRef.get('32');
  if (st && !world.hideRefs.has('32')) {
    const podium = st.parts.filter((p) => p.area > 800).reduce((a, b) => (!a || b.area > a.area ? b : a), null);
    const base = podium ? podium.top : Math.max(...st.parts.map((p) => p.top));
    const fac = new FacadeAcc(), caps = new Acc();
    const win = { type: FT.IRREG, bayW: 3.2, floorH: 4.0, winW: 0.52, winH: 0.5, tint: 0, mcols: 2, mrows: 1, frame: C('#4a5056'), plinth: 0, attic: 0, plainAttic: false, ground: 0, pil: 0, top: 80 };
    const SKIN = {
      steel: { ...win, mat: FMAT.METAL, wall: C('#c4c8cc') }, brick: { ...win, mat: FMAT.BRICK, wall: C('#8f4c3c'), frame: C('#3b3330') },
      stucco: { ...win, mat: FMAT.SMOOTH, wall: C('#dedad1'), type: FT.PUNCHED, winW: 0.4, winH: 0.42 }, ochre: { ...win, mat: FMAT.METAL, wall: C('#cfa244') },
      blue: { ...win, mat: FMAT.METAL, wall: C('#7d97ae') }, grey: { ...win, mat: FMAT.METAL, wall: C('#9da3a9'), type: FT.RIBBON, winW: 0.96, winH: 0.4, mcols: 1 },
    };
    // a box whose top is shifted (lean), turned (twist) and shrunk relative to its base
    const prism = (o) => {
      const c = Math.cos(o.rot), s = Math.sin(o.rot), ct = Math.cos(o.rot + (o.twist || 0)), stw = Math.sin(o.rot + (o.twist || 0)), k = o.scale ?? 1;
      const loc = [[-o.w / 2, -o.d / 2], [o.w / 2, -o.d / 2], [o.w / 2, o.d / 2], [-o.w / 2, o.d / 2]];
      const bot = loc.map(([a, b]) => [o.x + a * c - b * s, o.y0, o.z + a * s + b * c]);
      const top = loc.map(([a, b]) => [o.x + (o.lean?.[0] || 0) + (a * ct - b * stw) * k, o.y0 + o.h, o.z + (o.lean?.[1] || 0) + (a * stw + b * ct) * k]);
      const mid = [o.x + (o.lean?.[0] || 0) / 2, o.y0 + o.h / 2, o.z + (o.lean?.[1] || 0) / 2];
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; fac.quad(bot[i], bot[j], top[j], top[i], { ...o.skin, seed: o.x * 0.37 + i }, mid); }
      const rc = C(o.roof || '#8f9296');
      caps.tri(...top[0], ...top[3], ...top[2], rc); caps.tri(...top[0], ...top[2], ...top[1], rc);
      const ring = []; for (const p of bot) ring.push(p[0], p[2]);
      if (o.y0 < base + 0.5) synthetic(world, { ring, base: o.y0, top: o.y0 + o.h, name: '32 Stata Center', ref: '32' });
      return { top: o.y0 + o.h, cx: mid[0] + (o.lean?.[0] || 0) / 2, cz: mid[2] + (o.lean?.[1] || 0) / 2 };
    };
    // place everything relative to the podium's centre so it stays on the footprint
    const cx = podium ? podium.cx : st.cx, cz = podium ? podium.cz : st.cz;
    const on = (x, z) => st.parts.some((p) => world.inside(p, x, z));
    const P = (dx, dz) => [cx + dx, cz + dz];
    const vols = [
      // Gates tower (west): brushed steel, with an ochre box and a brick block leaning off it
      { at: P(-28, -18), w: 19, d: 15, rot: -0.42, h: 25, lean: [-2.5, -1.5], twist: 0.1, scale: 0.92, skin: SKIN.steel },
      { at: P(-14, -10), w: 9, d: 8, rot: -0.1, h: 16, lean: [3.5, -2], twist: 0.28, skin: SKIN.ochre },
      { at: P(-40, -6), w: 11, d: 9, rot: -0.55, h: 12, lean: [-1.8, 1.2], twist: -0.12, skin: SKIN.brick },
      { at: P(-24, 2), w: 10, d: 7, rot: -0.3, h: 7, lean: [0.5, 1.5], twist: 0.05, skin: SKIN.stucco },
      // Dreyfoos tower (east): brick and white stucco, a blue box, a tall leaning steel shaft
      { at: P(22, -16), w: 17, d: 14, rot: -0.48, h: 22, lean: [2.5, -1.5], twist: -0.14, scale: 0.94, skin: SKIN.brick },
      { at: P(34, -4), w: 10, d: 10, rot: -0.2, h: 15, lean: [1.5, 2.2], twist: 0.18, skin: SKIN.stucco },
      { at: P(10, -2), w: 8, d: 7, rot: -0.6, h: 10, lean: [-1, 1.5], skin: SKIN.blue },
      { at: P(38, -26), w: 7, d: 7, rot: -0.3, h: 21, lean: [4, -2.5], twist: 0.35, scale: 0.85, skin: SKIN.steel },
      { at: P(2, -22), w: 12, d: 6, rot: -0.45, h: 6, lean: [0, -1], skin: SKIN.grey },
    ];
    const tops = [];
    for (const v of vols) {
      const [x, z] = v.at; if (!on(x, z)) continue;
      tops.push({ ...prism({ ...v, x, z, y0: base }), w: v.w, d: v.d, rot: v.rot, skin: v.skin });
    }
    // brushed-steel shells: squashed, lobed domes that curl over the tower tops like hoods
    const steel = new THREE.MeshStandardMaterial({ color: 0xd2d6da, metalness: 0.88, roughness: 0.26, side: THREE.DoubleSide });
    const shell = (x, y, z, rx, ry, rz, rot, tilt, seed) => {
      const g = new THREE.SphereGeometry(1, 72, 28, 0, TAU, 0, Math.PI * 0.6);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i); const th = Math.atan2(Z, X);
        const f = 1 + 0.17 * Math.sin(3 * th + seed) + 0.08 * Math.sin(5 * th + seed * 2.3) * (1 - Y);
        p.setXYZ(i, X * rx * f, Y * ry * (1 + 0.12 * Math.sin(2 * th + seed)), Z * rz * f);
      }
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, steel); m.position.set(x, y, z); m.rotation.set(tilt, rot, tilt * 0.5); m.castShadow = m.receiveShadow = true; group.add(m);
    };
    const big = [...tops].sort((a, b) => b.top - a.top);
    if (big[0]) shell(big[0].cx, big[0].top - 1.2, big[0].cz, big[0].w * 0.55, 6.5, big[0].d * 0.6, big[0].rot, 0.16, 1.3);
    if (big[1]) shell(big[1].cx, big[1].top - 1.0, big[1].cz, big[1].w * 0.5, 5, big[1].d * 0.55, big[1].rot + 0.6, -0.2, 4.1);
    { const [x, z] = P(-6, -30); if (on(x, z)) shell(x, base - 1, z, 9, 7.5, 6, -0.5, 0.22, 2.2); }
    { const [x, z] = P(46, -10); if (on(x, z)) shell(x, base - 0.5, z, 6, 5, 7, 0.4, -0.18, 5.5); }
    // the fourth-floor roof garden between the two towers
    { const [gx, gz] = P(-2, -6); const ring = []; let ok = true;
      for (let k = 0; k < 20; k++) { const a = (k / 20) * TAU; const x = gx + Math.cos(a) * 13 * (1 + 0.12 * Math.sin(3 * a)), z = gz + Math.sin(a) * 8; if (!on(x, z)) ok = false; ring.push(x, z); }
      if (ok) addFlatPoly(caps, ring, null, base + 0.08, C('#5f7d44')); }
    if (!fac.empty) { const m = new THREE.Mesh(fac.geometry(), world.facadeMat); m.castShadow = m.receiveShadow = true; group.add(m); }
    if (!caps.empty) { const m = new THREE.Mesh(caps.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 })); m.castShadow = m.receiveShadow = true; group.add(m); }
  }
  // ---------------- Walker Memorial (Bldg. 50): two-storey stone clubhouse facing the river, a portico of six Tuscan columns
  //                  in antis reached by a central flight of steps, three carved wooden portals behind
  const w50 = world.byRef.get('50');
  if (w50?.parts.length) {
    // the portico is on whichever open face of the building looks toward the river (the narrow river end, per OSM)
    let best = null, main = null;
    for (const part of w50.parts) { if (part.i < 0 || part.top < 10) continue;
    const r = part.ring, n = r.length / 2; let ar = 0; for (let k = 0; k < r.length; k += 2) { const j = (k + 2) % r.length; ar += r[k] * r[j + 1] - r[j] * r[k + 1]; }
    const sg = ar > 0 ? 1 : -1;
    for (let k = 0; k < n; k++) {
      const i = k * 2, j = ((k + 1) % n) * 2; const L = Math.hypot(r[j] - r[i], r[j + 1] - r[i + 1]); if (L < 14) continue;
      const ux = sg * (r[j + 1] - r[i + 1]) / L, uz = -sg * (r[j] - r[i]) / L; const mx = (r[i] + r[j]) / 2, mz = (r[i + 1] + r[j + 1]) / 2;
      if (world.solidAt(mx + ux * 3, 2, mz + uz * 3) || world.solidAt(mx + ux * 8, 2, mz + uz * 8)) continue; // face must be open, not against a wing
      let water = 0; for (let d = 10; d < 160; d += 5) if (world.isWater(mx + ux * d, mz + uz * d)) { water = 200 - d; break; }
      const sc = water + L * 0.2; if (!best || sc > best.sc) { best = { sc, mx, mz, ux, uz, L }; main = part; }
    } }
    if (best) {
      const F = frameAt(best.mx, best.mz, best.ux, best.uz); out.walker = { x: best.mx, z: best.mz, ux: best.ux, uz: best.uz, L: best.L, sc: best.sc };
      const pw = Math.min(best.L * 0.8, 22), stH = 1.5, nS = 6, stD = 0.42, porch = 4.2;
      const colH = Math.min(10.5, Math.max(6.5, (main.wallTop - stH) * 0.5)), rr = 0.55;
      // porch floor and steps down to the lawn
      fbox(stone, F, 0, porch / 2, stH / 2, pw + 2.4, stH, porch, STONE_D);
      for (let k = 0; k < nS; k++) { const h = stH - k * stH / nS; fbox(stone, F, 0, porch + (k + 0.5) * stD, h / 2, pw * 0.7 - k * 0.15, h, stD + 0.01, k % 2 ? STONE : STONE_D, true); }
      // antae closing the porch at each end
      for (const s of [-1, 1]) { fbox(stone, F, s * (pw / 2 + 0.6), porch / 2, stH + colH / 2, 1.2, colH, porch, STONE); const [x, z] = F.at(s * (pw / 2 + 0.6), porch / 2); colliders.push({ x, z, r: 1.2, base: 0, top: stH + colH }); }
      for (let k = 0; k < 6; k++) { const t = -pw / 2 + pw * (k + 0.5) / 6; tuscanColumn(stone, F, t, porch - 0.9, stH, colH, rr); const [x, z] = F.at(t, porch - 0.9); colliders.push({ x, z, r: 0.7, base: 0, top: stH + colH }); }
      // entablature and blocking course spanning the porch
      const ey = stH + colH;
      fbox(stone, F, 0, porch / 2, ey + 0.45, pw + 2.4, 0.9, porch, STONE_D);
      fbox(stone, F, 0, porch / 2 + 0.05, ey + 1.2, pw + 2.5, 0.6, porch + 0.1, STONE);
      fbox(stone, F, 0, (porch + 0.4) / 2, ey + 1.65, pw + 3.0, 0.3, porch + 0.4, STONE_L);
      // three carved wooden portals in the back wall of the porch
      for (const t of [-pw * 0.28, 0, pw * 0.28]) doorLeaves(stone, F, t, stH, 2.0, 3.8, C('#5b4330'));
      world.extraGround = world.extraGround || [];
      world.extraGround.push((x, z) => {
        const dx = x - F.cx, dz = z - F.cz; const t = dx * F.fx + dz * F.fz, d = dx * F.ux + dz * F.uz;
        if (d < 0) return null;
        if (d <= porch) return Math.abs(t) <= pw / 2 + 1.2 ? stH : null;
        if (Math.abs(t) > pw * 0.35) return null;
        const k = Math.floor((d - porch) / stD); return k < nS ? stH - k * stH / nS : null;
      });
    }
  }

  // ---------------- Dickson cogeneration plant (Bldgs. 41-43): the stack is a truncated cone rising from the centre
  if (world.cogenStack) {
    const b = world.cogenStack, radius = Math.sqrt(b.area / Math.PI);
    const bottomR = radius * 1.08, topR = radius * .62, lipR = radius * .7;
    const sides = 28, angle = 2 * Math.PI / sides;
    const g = new THREE.CylinderGeometry(topR, bottomR, b.top - b.base, sides);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xc9b996, roughness: 0.85 }));
    m.name = 'Dickson plant tapered chimney shaft';
    m.position.set(b.cx, (b.top + b.base) / 2, b.cz); m.castShadow = m.receiveShadow = true; group.add(m);
    const lip = new THREE.Mesh(new THREE.CylinderGeometry(lipR, lipR, .6, sides), new THREE.MeshStandardMaterial({ color: 0x3a3a3a, roughness: 0.6 }));
    lip.name = 'Dickson plant chimney rim'; lip.castShadow = lip.receiveShadow = true;
    lip.position.set(b.cx, b.top + 0.3, b.cz); group.add(lip);
    const ring = r => Array.from({length:sides}, (_,i) =>
      [b.cx + r * Math.sin(i * angle), b.cz + r * Math.cos(i * angle)]).flat();
    // Project onto the closest actual polygon facet to match the rendered taper.
    const roofHeight = (x,z) => {
      const dx = x - b.cx, dz = z - b.cz;
      const face = Math.floor(Math.atan2(dx,dz) / angle) + .5;
      const r = (dx * Math.sin(face * angle) + dz * Math.cos(face * angle)) / Math.cos(angle / 2);
      return THREE.MathUtils.lerp(b.base, b.top, THREE.MathUtils.clamp((bottomR-r)/(bottomR-topR), 0, 1));
    };
    world.removeBuildings(part => part === b);
    synthetic(world, {ref:b.ref,name:b.name,ring:ring(bottomR),base:b.base,top:b.top,roofHeight});
    synthetic(world, {ref:b.ref,name:b.name,ring:ring(lipR),base:b.top,top:b.top+.6});
  }

  // ---------------- Dickson cogeneration plant: the three-bay monumental glass front on Vassar Street, cut at the roofline by three circles
  {
    const faces = openFaces(world, ['42', '43', '41'], 15).map((f) => ({ ...f, d: streetAhead(world, f, 'Vassar') })).filter((f) => f.d < Infinity);
    faces.sort((a, b) => a.d - b.d || b.L - a.L);
    const f = faces[0];
    if (f) {
      const F = frameAt(f.mx, f.mz, f.ux, f.uz), W = Math.min(f.L * 0.8, 30), H = f.top, bw = W / 3;
      const fac = new FacadeAcc();
      const gs = { type: FT.CURTAIN, mat: FMAT.METAL, bayW: 1.25, floorH: 3.0, winW: 1, winH: 1, tint: 1, mcols: 1, mrows: 1, frame: C('#4b5157'), wall: C('#7d868d'), plinth: 0, attic: 0, plainAttic: false, ground: 0, pil: 0, top: H, seed: 4 };
      for (let k = 0; k < 3; k++) {
        const t0 = -W / 2 + k * bw + 0.35, t1 = -W / 2 + (k + 1) * bw - 0.35;
        const [ax, az] = F.at(t0, 0.25), [bx, bz] = F.at(t1, 0.25);
        fac.quad([ax, 0, az], [bx, 0, bz], [bx, H - 0.6, bz], [ax, H - 0.6, az], gs, [f.mx - f.ux * 3, H / 2, f.mz - f.uz * 3]);
        // concrete piers between the bays, and a circle cut through the parapet over each bay
        fbox(stone, F, -W / 2 + k * bw, 0.4, H / 2 + 0.6, 0.7, H + 1.2, 0.8, C('#c9c3b6'));
        const [cx, cz] = F.at((t0 + t1) / 2, 0.45);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(bw * 0.3, 0.32, 10, 40), new THREE.MeshStandardMaterial({ color: 0xcfc9bc, roughness: 0.8 }));
        ring.position.set(cx, H + 0.2, cz); ring.rotation.y = Math.atan2(f.ux, f.uz); ring.castShadow = true; group.add(ring);
        const disc = new THREE.Mesh(new THREE.CircleGeometry(bw * 0.3, 40), new THREE.MeshStandardMaterial({ color: 0x1e262c, roughness: 0.08, metalness: 0.6 }));
        disc.position.set(cx - f.ux * 0.05, H + 0.2, cz - f.uz * 0.05); disc.rotation.y = Math.atan2(f.ux, f.uz); group.add(disc);
      }
      fbox(stone, F, W / 2, 0.4, H / 2 + 0.6, 0.7, H + 1.2, 0.8, C('#c9c3b6'));
      fbox(stone, F, 0, 0.45, H + 1.35, W + 0.7, 0.5, 0.9, C('#d6d0c3'));
      const m = new THREE.Mesh(fac.geometry(), world.facadeMat); m.castShadow = m.receiveShadow = true; group.add(m);
      out.cogen = { x: f.mx, z: f.mz, ux: f.ux, uz: f.uz, h: H };
    }
  }

  // ---------------- Dreyfus (Bldg. 18, Pei 1967): two cantilevered diagonal beams define the south end
  {
    // the south end is the raised (cantilevered) block: take the southernmost open face
    const faces = openFaces(world, ['18'], 10, 5).filter((f) => f.uz > 0.6).sort((a, b) => (b.mx * b.ux + b.mz * b.uz) - (a.mx * a.ux + a.mz * a.uz));
    const f = faces[0];
    if (f) {
      const F = frameAt(f.mx, f.mz, f.ux, f.uz), H = f.top, W = f.L, B = f.base;
      const beam = (t0, y0, t1, y1) => {
        const [ax, az] = F.at(t0, 0.55), [bx, bz] = F.at(t1, 0.55); const len = Math.hypot(bx - ax, y1 - y0, bz - az);
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.9, len, 0.9), new THREE.MeshStandardMaterial({ color: 0xcdbfa9, roughness: 0.85 }));
        m.position.set((ax + bx) / 2, (y0 + y1) / 2, (az + bz) / 2);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(bx - ax, y1 - y0, bz - az).normalize());
        m.castShadow = m.receiveShadow = true; group.add(m);
      };
      beam(-W / 2 + 0.6, B, -W * 0.06, B + (H - B) * 0.62); beam(W / 2 - 0.6, B, W * 0.06, B + (H - B) * 0.62); out.dreyfus = { x: f.mx, z: f.mz, ux: f.ux, uz: f.uz, h: H };
      fbox(stone, F, 0, 0.55, B + (H - B) * 0.62 + 0.5, W * 0.3, 1.0, 1.0, C('#cdbfa9'));
    }
  }

  // ---------------- Tang and Chang: entrance canopies and the Wadsworth Street skybridge
  {
    const glass = new Acc(), metal = new Acc();
    const dark = C('#26343a'), steel = C('#737f80'), bronze = C('#aa7a46'), pane = C('#5c7c86');
    const point = (F, t, d, y) => { const [x, z] = F.at(t, d); return [x, y, z]; };
    const canopy = (F, radius, reach, height, surface, col, rim) => {
      // Tie the half ellipse into the wall. Both skins and the playable
      // surface share a single pitched plane, including at the perimeter.
      const rise = 0.16, thickness = 0.09;
      const center = point(F, 0, 0, height);
      const edge = (a) => point(F, Math.cos(a) * radius, Math.sin(a) * reach, height - rise * Math.sin(a));
      const under = ([x,y,z]) => [x,y-thickness,z];
      const ring = [];
      beamBetween(metal, edge(0), edge(Math.PI), 0.067, rim);
      for (let i = 0; i < 16; i++) {
        const a = edge(i * Math.PI / 16), b = edge((i + 1) * Math.PI / 16);
        surface.tri(...center, ...a, ...b, col);
        surface.tri(...under(center), ...under(b), ...under(a), col);
        metal.quad(a, under(a), under(b), b, rim);
        if (surface === glass && i % 2 === 0) beamBetween(metal, center, a, 0.035, rim);
        ring.push(a[0], a[2]);
        if (i === 15) ring.push(b[0], b[2]);
      }
      const roofHeight = (x,z) => height - rise * ((x - F.cx) * F.ux + (z - F.cz) * F.uz) / reach;
      synthetic(world, { ring, base: height - rise - thickness, top: height, roofHeight,
        baseHeight: (x,z) => roofHeight(x,z) - thickness });
    };

    // MIT's entrance study documents the revolving vestibule and the glass canopy at Amherst and Wadsworth.
    const e51 = openFaces(world, ['E51'], 20);
    const east = e51.filter((f) => f.ux > 0.8 && f.uz < 0).sort((a, b) => a.mz - b.mz)[0];
    if (east) {
      const F = frameAt(638.4, -145.25, east.ux, east.uz);
      solidFacadeBox(stone, world, F, 0, 0.12, 1.6, 7.0, 3.2, 0.24, dark);
      for (const t of [-3.5, -2.2, -1.19, 1.19, 2.2, 3.5]) fbox(metal, F, t, 0.3, 1.55, 0.10, 3.1, 0.14, steel);
      fbox(metal, F, 0, 0.29, 3.1, 7.1, 0.13, 0.16, steel);
      for (const t of [-2.78, 2.78]) fbox(metal, F, t, 0.35, 1.25, 0.36, 0.046, 0.16, steel);
      const top = 2.62, vestibule = [...F.at(1.18, 0.2)];
      const arc = (j, y) => { const a = j * Math.PI / 12; return point(F, 1.18 * Math.cos(a), 0.34 + 1.2 * Math.sin(a), y); };
      for (let i = 0; i < 12; i++) {
        const [x,,z] = arc(i, top);
        vestibule.push(x,z);
        glass.quad(arc(i, 0.08), arc(i + 1, 0.08), arc(i + 1, top), arc(i, top), pane);
        beamBetween(metal, arc(i, 0.055), arc(i + 1, 0.055), 0.055, steel);
        beamBetween(metal, arc(i, top), arc(i + 1, top), 0.065, steel);
        if (i % 3 === 0 || i === 11) beamBetween(metal, arc(i, 0.08), arc(i, top), 0.027, steel);
      }
      vestibule.push(...F.at(-1.18, 0.34), ...F.at(-1.18, 0.2));
      for (const t of [-1.18, 1.18]) fbox(metal, F, t, 0.27, top / 2, 0.07, top, 0.18, steel);
      addFlatPoly(metal, vestibule, null, top, steel);
      addFlatPoly(metal, vestibule, null, top - 0.05, dark, false);
      synthetic(world, { ring: vestibule, base: 0, top });
      canopy(F, 4.05, 3.1, 3.7, glass, C('#9cb4b6'), steel);
      out.e51 = { x: F.cx, z: F.cz, ux: F.ux, uz: F.uz, h: 5 };

      // The corner addition changes from painted brick to wide precast panels and a glazed roof lip.
      const north = e51.filter((f) => f.uz < -0.8 && Math.hypot(f.mx - 636.4, f.mz + 149.7) < 24)[0];
      const cladding = new FacadeAcc();
      for (const face of [east, north].filter(Boolean)) {
        const G = frameAt(face.mx, face.mz, face.ux, face.uz), half = face.L / 2;
        const concrete = C('#c6bcac'), aluminum = C('#5c6869');
        const faceBand = (y0, y1, type, floorH, winW, winH, mcols) => {
          const spec = { type, floorH, winW, winH, mcols, bayW: 5.1, mrows: 1, top: y1, tint: 1, frame: aluminum, wall: concrete,
            mat: FMAT.CONCRETE, ground: 0, attic: 0, plinth: 0, pil: 0, seed: 5 };
          cladding.quad(point(G, -half, 0.04, y0), point(G, half, 0.04, y0), point(G, half, 0.04, y1), point(G, -half, 0.04, y1), spec, point(G, 0, -2, y0));
        };
        faceBand(0.1, 5.03, FT.PUNCHED, 5.03, 0.78, 0.74, 4);
        faceBand(5.03, 7.66, FT.PLAIN, 3.0, 0, 0, 1);
        faceBand(7.66, 12.27, FT.PUNCHED, 4.09, 0.78, 0.69, 4);
        faceBand(12.27, face.top, FT.PUNCHED, 3.03, 0.68, 0.32, 3);
        const rim = face.top - 0.12;
        glass.quad(point(G, -half, 0, rim), point(G, half, 0, rim), point(G, half, 1.33, rim + 0.10), point(G, -half, 1.33, rim + 0.10), C('#90a4a4'));
        const lipHeight = (x, z) => rim + 0.10 * ((x - G.cx) * G.ux + (z - G.cz) * G.uz) / 1.33;
        synthetic(world, { ring: [...G.at(-half,0), ...G.at(half,0), ...G.at(half,1.33), ...G.at(-half,1.33)],
          base: rim - 0.036, top: rim + 0.10, roofHeight: lipHeight, baseHeight: (x,z) => lipHeight(x,z) - 0.036 });
        beamBetween(metal, point(G, -half, 1.34, rim + 0.1), point(G, half, 1.34, rim + 0.1), 0.075, dark);
        const frames = Math.ceil(face.L / 2.64);
        for (let k = 0; k <= frames; k++) {
          const t = -half + k * face.L / frames;
          beamBetween(metal, point(G, t, 0.05, rim - 0.035), point(G, t, 1.34, rim + 0.1), 0.036, steel);
        }
      }
      const skin = new THREE.Mesh(cladding.geometry(), world.facadeMat);
      skin.castShadow = skin.receiveShadow = true;
      group.add(skin);
    }
    const river = e51.filter((f) => f.uz > 0.8).sort((a, b) => b.L - a.L)[0];
    if (river) {
      const F = frameAt(river.mx, river.mz, river.ux, river.uz);
      solidFacadeBox(stone, world, F, 0, 0.18, 1.68, 9.7, 3.1, 0.39, dark);
      solidFacadeBox(stone, world, F, 0, 1.5, 3.35, 11.4, 0.21, 3, STONE_L);
      for (const t of [-4.65, -1.6, 1.6, 4.65]) solidFacadeBox(metal, world, F, t, 2.62, 1.63, 0.14, 3.26, 0.14, steel);
      for (const t of [-4.6, -2.3, 0, 2.3, 4.6]) fbox(metal, F, t, 0.42, 1.64, 0.055, 2.95, 0.13, steel);
    }

    const e52 = world.byRef.get('E52');
    if (e52) {
      // Project the stair axis onto the south wall, behind the outer riser.
      const F = frameAt(709.2442, -111.4234, 0.412023, 0.911173);
      const landing = 0.96, doorTop = landing + 2.9, transomTop = landing + 6.45;
      solidFacadeBox(stone, world, F, 0, 0.16, (landing + transomTop) / 2, 6.54, transomTop - landing, 0.34, dark);
      for (const t of [-3.46, 3.46]) solidFacadeBox(stone, world, F, t, 0.28, (landing + transomTop) / 2, 0.42, transomTop - landing + 0.25, 0.58, STONE_L);
      fbox(stone, F, 0, 0.31, transomTop, 7.34, 0.32, 0.56, STONE_L);
      for (let i = 0; i <= 6; i++) fbox(metal, F, (i - 3) * 1.05, 0.37, (landing + transomTop) / 2, i % 2 ? 0.055 : 0.11, transomTop - landing, 0.14, bronze);
      for (const y of [landing + 0.12, landing + 1.1, doorTop, doorTop + 1.45, transomTop - 0.12]) fbox(metal, F, 0, 0.38, y, 6.42, 0.09, 0.16, bronze);
      glass.quad(point(F, -3.12, 0.353, landing + 0.08), point(F, 3.12, 0.353, landing + 0.08), point(F, 3.12, 0.353, transomTop - 0.08), point(F, -3.12, 0.353, transomTop - 0.08), pane);
      canopy(F, 4.05, 2.42, doorTop + 0.14, stone, C('#a2a5a2'), bronze);
      out.e52 = { x: F.cx, z: F.cz, ux: F.ux, uz: F.uz, h: transomTop };
      const glow = new Acc(), candle = C('#d7a968');
      for (let i = -3; i < 3; i++) {
        const t0 = i * 1.05 + 0.055, t1 = (i + 1) * 1.05 - 0.055;
        wallPanel(glow, F, t0, t1, 0.365, landing + 0.11, doorTop - 0.07, candle);
        wallPanel(glow, F, t0, t1, 0.365, doorTop + 0.15, transomTop - 0.14, candle.clone().multiplyScalar(0.49));
      }

      // Samberg's south terrace occupies the setback between the limestone parapet and the glass salons.
      const terrace = e52.parts.find((p) => p.base < 1 && p.wallTop > 20);
      if (terrace) {
        const h = terrace.wallTop;
        // The river elevation has distinct lower, pilastered, and attic registers.
        const facade = new FacadeAcc(), start = -30.25, end = 31.02, bays = 13, bayWidth = (end - start) / bays;
        const wall = C('#c9c2b0'), darkBronze = C('#574c42');
        const register = (y0, y1, type, floorH, winW, winH, mcols) => {
          const spec = { type, floorH, winW, winH, mcols, bayW: bayWidth, mrows: 1, top: y1, tint: 0, frame: darkBronze, wall,
            mat: FMAT.STONE, ground: 0, attic: 0, plinth: 0, pil: 0, seed: 14 };
          facade.quad(point(F, start, 0.075, y0), point(F, end, 0.075, y0), point(F, end, 0.075, y1), point(F, start, 0.075, y1), spec, point(F, 0, -2, y0));
        };
        register(0.02, 8.35, FT.PUNCHED, 3.96, 0.65, 0.52, 3);
        register(8.35, 22.01, FT.PIERS, 4.41, 0.66, 1, 2);
        register(22.01, h, FT.PUNCHED, 4.45, 0.32, 0.41, 1);
        for (const y of [4.12, 8.36, 21.97]) {
          const height = y === 4.12 ? 0.16 : 0.29;
          fbox(stone, F, (start + end) / 2, 0.16, y, end - start + 0.05, height, 0.25, STONE_D);
          fbox(stone, F, (start + end) / 2, 0.23, y + height * 0.57, end - start + 0.14, 0.085, 0.37, STONE_L);
        }
        for (let k = 0; k < bays; k++) {
          const t = start + (k + 0.5) * bayWidth;
          if (Math.abs(t) > 4.6) fbox(stone, F, t, 0.15, 0.31, 1.82, 0.42, 0.13, C('#566163'));
          if (k) for (let groove = -2; groove <= 2; groove++) {
            fbox(stone, F, start + k * bayWidth + groove * 0.21, 0.10, 14.97, 0.072, 12.93, 0.08, STONE);
          }
        }
        const skin = new THREE.Mesh(facade.geometry(), world.facadeMat);
        skin.castShadow = skin.receiveShadow = true;
        group.add(skin);

        const left = -19.4, right = 19.4, setback = -0.65;
        const [ax, az] = F.at(left, setback), [bx, bz] = F.at(right, setback);
        world.addRail(ax, az, bx, bz, h, h + 1.18, 0.07);
        beamBetween(metal, point(F, left, setback, h + 1.18), point(F, right, setback, h + 1.18), 0.033, steel);
        for (let t = left; t <= right + 0.01; t += (right - left) / 20) {
          beamBetween(metal, point(F, t, setback, h), point(F, t, setback, h + 1.18), 0.026, steel);
        }
        // Slender sunshade lattice projects forward from the Samberg glass pavilion.
        const roofGlass = e52.parts.find((p) => p.base === h && p.spec?.type === FT.PAVILION);
        if (roofGlass) {
          const roofY = roofGlass.wallTop + 0.33, shadeL = -20.44, shadeR = 20.83;
          for (let k = 0; k <= 6; k++) {
            const d = -3.14 + k * 0.33;
            beamBetween(metal, point(F, shadeL, d, roofY - k * 0.024), point(F, shadeR, d, roofY - k * 0.024), 0.025, C('#9da7a8'));
          }
          for (let k = 0; k <= 26; k++) {
            const t = shadeL + (shadeR - shadeL) * k / 26;
            beamBetween(metal, point(F, t, -3.29, roofY + 0.02), point(F, t, -1.12, roofY - 0.14), 0.042, C('#a4adae'));
            if (k % 2 && world.inside(roofGlass, ...F.at(t, -3.14))) {
              beamBetween(metal, point(F, t, -3.14, roofGlass.wallTop), point(F, t, -3.14, roofY), 0.046, steel);
            }
          }
        }
        out.e52Roof = { x: F.cx, z: F.cz, ux: F.ux, uz: F.uz, h };
      }
      eveningGlow(group, out, glow.geometry(), 0.50);
    }

    const skywalk = (ax, az, bx, bz, deck, roof, W) => {
      const length = Math.hypot(bx - ax, bz - az), L = length / 2 + 0.32;
      const F = frameAt((ax + bx) / 2, (az + bz) / 2, (bz - az) / length, (ax - bx) / length);
      fbox(metal, F, 0, 0, deck + 0.16, L * 2, 0.32, W, steel);
      fbox(metal, F, 0, 0, roof - 0.14, L * 2, 0.28, W + 0.05, steel);
      // Seat the panes inside the sill and head channels at both bridges.
      for (const side of [-1, 1]) {
        const d = side * W / 2;
        const sill = deck + 0.32, head = roof - 0.28;
        for (const y of [sill, head]) fbox(metal, F, 0, d, y, 2 * L, 0.08, 0.085, steel);
        glass.quad(point(F, -L, d, sill), point(F, L, d, sill), point(F, L, d, head), point(F, -L, d, head), pane);
        for (let i = 0; i <= 8; i++) {
          const t = (i / 4 - 1) * L;
          beamBetween(metal, point(F, t, d, deck + 0.29), point(F, t, d, roof - 0.22), 0.037, steel);
          if (i === 8) continue;
          const ya = i % 2 ? roof - 0.29 : deck + 0.34, yb = i % 2 ? deck + 0.34 : roof - 0.29;
          beamBetween(metal, point(F, t, d * 0.97, ya), point(F, t + L / 4, d * 0.97, yb), 0.086, dark);
        }
      }
      return [F.at(-L, -W / 2), F.at(L, -W / 2), F.at(L, W / 2), F.at(-L, W / 2)].flat();
    };
    if (east && e52) {
      // Footprint and roof/underside heights from Cambridge's building and 3D surveys.
      const deck = 11.52, roof = 14.05;
      const ring = skywalk(659.04, -99.26, 677.16, -107.4, deck, roof, 2.72);
      synthetic(world, { ring, base: deck, top: roof, name: 'Tang–Chang skybridge', kind: 'walkway' });
    }
    const northLink = world.byRef.get('E51-E40')?.parts[0];
    if (northLink) {
      const { ref, name, kind, base, top } = northLink;
      const ring = skywalk(619.90, -142.35, 611.25, -160.5, base, top, 2.85);
      world.removeBuildings(b => b === northLink);
      synthetic(world, { ref, name, kind, ring, base, top });
    }
    if (!metal.empty) {
      const mesh = new THREE.Mesh(metal.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.48, roughness: 0.42 }));
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
    if (!glass.empty) {
      const mesh = new THREE.Mesh(glass.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.32, roughness: 0.17, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }));
      mesh.name = 'Tang and Chang entrance and skybridge glazing';
      mesh.receiveShadow = true;
      group.add(mesh);
    }
  }

  // ---------------- Hermann/Dewey (E53): two windowed stories flare out over a tapered concrete base.
  {
    const parts = world.byRef.get('E53')?.parts;
    const upper = parts?.find((p) => p.base > 8 && p.base < 12 && p.ring.length === 8);
    const plant = parts?.find((p) => p.base >= 20);
    if (upper && plant) {
      const concrete = new Acc(), glass = new Acc();
      const wall = C('#b1a58c'), trim = C('#c8bca1'), returns = C('#90836e'), pale = C('#c8b99c');
      const dark = C('#253331'), metal = C('#757d77');
      const r = upper.ring, winding = Math.sign(ringArea(r)), eave = upper.wallTop, flareTop = upper.base, flareBase = 6.15, inset = 2.55;
      const bottomRing = offsetRing(r, -inset), lobby = Array.from(bottomRing), faces = [];
      const lower = parts.find(p => p.base === 0), oldFlare = parts.find(p => p.base > 6 && p.top === flareTop);
      if (lower && oldFlare) {
        world.removeBuildings(p => p === oldFlare || p === lower);
        const section = new Float64Array(r.length);
        const contactRing = (feet, head) => {
          const amount = THREE.MathUtils.clamp((head - flareBase) / (flareTop - flareBase), 0, 1);
          for (let i = 0; i < r.length; i++) section[i] = bottomRing[i] + amount * (r[i] - bottomRing[i]);
          return section;
        };
        // The nearest edge of the upper storey determines the sloping
        // underside. A point under the overhang can be above the lobby.
        const baseHeight = (x,z) => {
          let inside = inset;
          for (const f of faces) inside = Math.min(inside, (f.cx-x)*f.ux + (f.cz-z)*f.uz);
          return flareTop - inside * (flareTop - flareBase) / inset;
        };
        synthetic(world, { name: upper.name, ref: 'E53', ring: r, base: flareBase, top: flareTop, baseHeight, contactRing });
      }
      const treads = 7, going = 0.36, landing = 0.75, run = landing + (treads - 1) * going;
      const recess = (F, mid, outer, y0, y1, variation) => {
        const inner = outer * 0.77, deep = -0.48;
        const front = [[-outer, y0], [-outer, y1], [outer, y1], [outer, y0]].map(([t, y]) => fpoint(F, mid + t, 0, y));
        const back = [[-inner, y0 + 0.17], [-inner, y1 - 0.16], [inner, y1 - 0.16], [inner, y0 + 0.17]].map(([t, y]) => fpoint(F, mid + t, deep, y));
        for (let i = 0; i < 4; i++) {
          const j = (i + 1) % 4;
          concrete.quad(front[i], front[j], back[j], back[i], i === 1 ? returns : trim);
        }
        wallPanel(glass, F, mid - inner, mid + inner, deep, y0 + 0.17, y1 - 0.16, C('#35454b').multiplyScalar(0.78 + variation * 0.46));
        if (variation > 0.19) {
          const shadeY = y0 + (y1 - y0) * (0.26 + 0.58 * hash1(variation * 48));
          wallPanel(concrete, F, mid - inner + 0.025, mid + inner - 0.025, deep + 0.018, shadeY, y1 - 0.18, pale.clone().multiplyScalar(0.74 + variation * 0.24));
        }
        fbox(concrete, F, mid, deep + 0.027, y0 + 0.17, inner * 2, 0.058, 0.05, metal);
      };
      for (let i = 0; i < r.length; i += 2) {
        const j = (i + 2) % r.length, dx = r[j] - r[i], dz = r[j + 1] - r[i + 1], width = Math.hypot(dx, dz);
        const F = frameAt((r[i] + r[j]) / 2, (r[i + 1] + r[j + 1]) / 2, winding * dz / width, -winding * dx / width);
        faces.push(F);
        const half = width / 2, baseHalf = half - inset;
        const west = F.ux < -0.8 && F.uz > 0;
        const grade = west ? Math.max(0, world.gradeAt(...F.at(0, run - inset))) : 0;
        const threshold = grade + 1.02;
        const bottom = 0.08, baseD = -inset;
        const taperD = (y) => baseD * (flareTop - y) / (flareTop - flareBase);
        // The surveyed corners aren't quite square. Use shared mitres on
        // the four folds instead of subtracting the inset from each width.
        const corner = k => [bottomRing[k], flareBase, bottomRing[k+1]];
        const a = corner(winding > 0 ? i : j), b = corner(winding > 0 ? j : i);
        concrete.quad(a, fpoint(F, -half, 0, flareTop), fpoint(F, half, 0, flareTop), b, wall);
        wallPanel(concrete, F, -baseHalf, baseHalf, baseD - 0.62, bottom, flareBase, returns);
        concrete.quad([a[0], 5.04, a[2]], a, b, [b[0], 5.04, b[2]], trim);
        wallPanel(concrete, F, -baseHalf, baseHalf, baseD, bottom, west ? grade + 0.11 : 1.1, wall);
        const lowerCount = west ? 7 : 6, column = 0.34, lowerW = (baseHalf * 2) / lowerCount, recessDepth = 0.45;
        for (let k = 0; k < lowerCount; k++) {
          const t = -baseHalf + (k + 0.5) * lowerW, centerDoor = west && k === 3;
          const y = centerDoor ? threshold : Math.max(1.5, grade + 0.40);
          const d = centerDoor ? baseD - recessDepth : baseD + 0.025;
          wallPanel(glass, F, t - lowerW / 2 + column, t + lowerW / 2 - column, d, y, 5.04, dark);
          solidFacadeBox(concrete, world, F, t - lowerW / 2, baseD + 0.12, (5.05 + bottom) / 2, column * 2, 5.05 - bottom, 0.38, wall);
          if (!centerDoor) fbox(concrete, F, t, baseD, (y + bottom) / 2, lowerW - column, y - bottom, 0.20, trim);
          for (let a = 1; a <= 2; a++) fbox(concrete, F, t + (a - 1.5) * lowerW / 3, d + 0.044, (y + 5.04) / 2, 0.043, 5.04 - y, 0.07, metal);
        }
        solidFacadeBox(concrete, world, F, baseHalf, baseD + 0.12, (5.05 + bottom) / 2, column * 2, 5.05 - bottom, 0.38, wall);

        const count = Math.round(width / 1.48), bay = width / count, outer = bay * 0.43;
        wallPanel(concrete, F, -half, half, -0.6, flareTop, eave, returns);
        for (const [y0, y1] of [[10.13, 14.08], [14.59, 18.53]]) {
          for (let k = 0; k < count; k++) {
            const t = -half + (k + 0.5) * bay;
            recess(F, t, outer, y0, y1, hash1(i * 37 + k * 1.37 + y0 * 19));
            wallPanel(concrete, F, t - bay / 2, t - outer, 0, y0, y1, wall);
            wallPanel(concrete, F, t + outer, t + bay / 2, 0, y0, y1, wall);
          }
        }
        for (const [y0, y1] of [[flareTop, 10.13], [14.08, 14.59], [18.53, eave]]) wallPanel(concrete, F, -half, half, 0, y0, y1, wall);
        fbox(concrete, F, 0, 0.045, eave - 0.14, width + 0.12, 0.24, 0.22, trim);

        if (west) {
          for (const t of [-half * 0.69, 0, half * 0.69]) {
            const a = 7.01, b = 8.48;
            glass.quad(fpoint(F, t - 0.28, taperD(a) + 0.02, a), fpoint(F, t - 0.28, taperD(b) + 0.02, b), fpoint(F, t + 0.28, taperD(b) + 0.02, b), fpoint(F, t + 0.28, taperD(a) + 0.02, a), dark);
          }
          // Return the jambs and soffit all the way to the recessed glass.
          // Cut the same notch into the lobby and carry the landing inside.
          const doorHalf = lowerW / 2 - column, doorD = baseD - recessDepth;
          const returnDepth = recessDepth - 0.07; // meet the back of the projecting pier
          lobby.splice(i+2, 0, ...F.at(-winding*doorHalf, baseD), ...F.at(-winding*doorHalf, doorD),
            ...F.at(winding*doorHalf, doorD), ...F.at(winding*doorHalf, baseD));
          fbox(concrete, F, 0, doorD + 0.04, (threshold + 5.04) / 2, 0.047, 5.04 - threshold, 0.07, metal);
          for (const s of [-1,1]) {
            fbox(concrete, F, s * (doorHalf + 0.04), doorD + returnDepth / 2,
              (threshold + 5.04) / 2, 0.08, 5.04 - threshold, returnDepth, returns);
            fbox(concrete, F, s * lowerW / 12, doorD + 0.03, threshold + 0.065, lowerW / 6 - 0.05, 0.13, 0.047, metal);
            fbox(concrete, F, s * 0.13, doorD + 0.045, threshold + 1.02, 0.035, 0.48, 0.095, trim);
          }
          const soffit = [...F.at(-doorHalf, doorD), ...F.at(doorHalf, doorD), ...F.at(doorHalf, baseD), ...F.at(-doorHalf, baseD)];
          addFlatPoly(concrete, soffit, null, 5.04, returns, false);
          synthetic(world, { ring: soffit, base: 5.04, top: flareBase });
          const rise = (threshold - grade) / treads;
          const stairWidth = lowerW - 0.22;
          solidFacadeBox(concrete, world, F, 0, doorD + (landing + recessDepth) / 2, threshold / 2, stairWidth, threshold, landing + recessDepth, trim, true);
          for (let k = 0; k < treads - 1; k++) {
            const h = threshold - (k + 1) * rise;
            solidFacadeBox(concrete, world, F, 0, baseD + landing + (k + 0.5) * going, h / 2, stairWidth, h, going, k % 2 ? pale : trim, true);
          }
          for (const t of [-stairWidth * 0.44, stairWidth * 0.44]) {
            const start = landing * 0.45;
            const rail = d => fpoint(F, t, baseD + d, THREE.MathUtils.lerp(threshold + 0.88, grade + 0.94, (d - start) / (run - start)));
            beamBetween(concrete, rail(start), rail(run), 0.036, metal);
            for (let k = 0; k < treads; k++) {
              const d = k === 0 ? start : landing + (k - 1) * going;
              const a = rail(d), b = rail(landing + k * going), tread = threshold - k * rise;
              if (k % 3 === 0) {
                const post = k === 0 ? start : d + going / 2;
                beamBetween(concrete, fpoint(F, t, baseD + post, tread), rail(post), 0.030, metal);
              }
              world.addRail(a[0], a[2], b[0], b[2], tread, a[1] + 0.036, 0.086);
            }
          }
          const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.63, 0.32), new THREE.MeshStandardMaterial({
            map: textTexture('30', { w: 128, h: 64, font: '500 42px Arial, sans-serif', color: '#eee8d9', bg: '#282a27' }), roughness: 0.89,
          }));
          sign.position.set(...fpoint(F, -lowerW * 0.37, baseD - 0.40, threshold + 1.42));
          sign.rotation.y = Math.atan2(F.ux, F.uz);
          group.add(sign);
          const [x, z] = F.at(0, baseD); out.e53 = { x, z, ux: F.ux, uz: F.uz, h: threshold };
        }
      }
      if (lower && oldFlare) synthetic(world, { ...lower, ring: lobby, top: flareBase, wallTop: flareBase });
      addFlatPoly(concrete, r, null, eave, C('#8e8879'));
      addWalls(concrete, plant.ring, plant.base, plant.top, wall, 1);
      addFlatPoly(concrete, plant.ring, null, plant.top, C('#aaa395'));
      const boardConcrete = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.87 });
      boardConcrete.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vHermannPos;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHermannPos = position;');
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vHermannPos;')
          .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
            vec2 hp = vHermannPos.xz;
            float streak = 0.5 + 0.5 * sin(dot(hp, vec2(5.0, 2.6)) + sin(dot(hp, vec2(0.8, 1.6))));
            float stain = smoothstep(0.72, 1.0, streak) * (0.35 + 0.65 * smoothstep(4.0, 18.0, vHermannPos.y));
            float pores = sin(dot(hp, vec2(33.0, 29.0))) * sin(vHermannPos.y * 49.0 + hp.x * 27.0);
            diffuseColor.rgb *= 0.985 - 0.125 * stain + 0.014 * pores;`);
      };
      const cast = new THREE.Mesh(concrete.geometry(), boardConcrete);
      const windows = new THREE.Mesh(glass.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0.44 }));
      cast.name = 'Hermann Building concrete walls and stairs';
      windows.name = 'Hermann Building glazing';
      cast.castShadow = cast.receiveShadow = true;
      windows.receiveShadow = true;
      group.add(cast, windows);
    }
  }

  // ---------------- Arthur D. Little (E60): cream brick, grouped sash and a rusticated Memorial Drive entrance.
  {
    const faces = openFaces(world, ['E60'], 9), front = faces.filter((f) => f.uz > 0.7 && f.L > 35).sort((a, b) => b.L - a.L)[0];
    if (front) {
      const glazed = new Acc(), masonry = new Acc();
      const foundation = C('#b6ad9b'), trim = C('#ddd7c8'), sill = C('#c7b9a3'), iron = C('#3c403b');
      const sash = C('#dfded0'), dark = C('#34484c'), brass = C('#857353'), door = C('#9e9d86');
      const window = (F, t, y0, y1, w, seed) => {
        const y = (y0 + y1) / 2, h = y1 - y0;
        wallPanel(glazed, F, t - w / 2, t + w / 2, 0.075, y0, y1, dark.clone().multiplyScalar(0.84 + hash1(seed) * 0.34));
        for (const side of [-1, 1]) fbox(masonry, F, t + side * w / 2, 0.125, y, 0.12, h + 0.2, 0.10, trim);
        fbox(masonry, F, t, 0.15, y1 + 0.03, w + 0.16, 0.10, 0.16, trim);
        fbox(masonry, F, t, 0.17, y0 - 0.055, w + 0.23, 0.13, 0.22, sill);
        for (const j of [-0.43, -0.32, -0.21, -0.105, 0, 0.105, 0.21, 0.32, 0.43]) {
          const thick = Math.abs(j) === 0.21 ? 0.085 : 0.035;
          fbox(masonry, F, t + j * w, 0.132, y, thick, h, 0.054, sash);
        }
        for (const ratio of [0.27, 0.51, 0.74]) fbox(masonry, F, t, 0.142, y0 + ratio * h, w, ratio === 0.51 ? 0.07 : 0.033, 0.056, sash);
      };
      // The long river elevation has nine bays; the two short returns have three.
      for (const f of faces) {
        if (f.part !== front.part || f.ux * front.ux + f.uz * front.uz < -0.55) continue;
        const F = frameAt(f.mx, f.mz, f.ux, f.uz), count = f === front ? 9 : 3;
        const usable = f.L - 1.04, bay = usable / count;
        fbox(masonry, F, 0, -0.033, 1.43, f.L + 0.05, 2.86, 0.19, foundation);
        for (const [y, h, d, col] of [[2.90, 0.18, 0.16, sill], [6.99, 0.15, 0.15, sill], [7.18, 0.12, 0.22, trim], [14.91, 0.22, 0.23, sill], [15.20, 0.17, 0.30, trim]]) {
          fbox(masonry, F, 0, d / 2, y, f.L + 0.08, h, d, col);
        }
        for (let k = 0; k < count; k++) {
          const t = (k + 0.5) * bay - usable / 2;
          const isEntry = f === front && k === 4;
          if (!isEntry) {
            window(F, t, 0.69, 1.94, bay * 0.51, k + 7);
            window(F, t, 3.78, 6.18, bay * 0.55, k + 12);
          }
          window(F, t, 7.79, 10.25, bay * 0.56, k + 18);
          window(F, t, 11.68, 14.08, bay * 0.56, k + 32);
          if (k) fbox(masonry, F, t - bay / 2, 0.090, 10.93, 0.057, 7.36, 0.074, sill);
        }
      }

      const F = frameAt(front.mx, front.mz, front.ux, front.uz);
      const grade = Math.max(0, world.gradeAt(...F.at(0, 3.4)));
      const landing = grade + 1.08, doorHeight = 2.58, lintel = landing + 3.28;
      fbox(masonry, F, 0, 0.24, landing + 1.57, 3.20, 3.13, 0.43, sill);
      fbox(masonry, F, 0, 0.48, landing + doorHeight / 2, 1.66, doorHeight, 0.14, door);
      for (const t of [-0.421, 0.421]) {
        wallPanel(glazed, F, t - 0.35, t + 0.35, 0.564, landing + 0.52, landing + 1.94, dark);
        for (let k = -2; k <= 2; k++) fbox(masonry, F, t + k * 0.094, 0.585, landing + 1.25, 0.018, 1.38, 0.025, iron);
      }
      wallPanel(glazed, F, -0.76, 0.76, 0.563, landing + 2.04, landing + doorHeight - 0.13, dark);
      for (const s of [-1, 1]) {
        for (let k = 0; k < 7; k++) fbox(masonry, F, s * (k % 2 ? 1.10 : 1.21), 0.45, landing + (k + 0.5) * 0.401, k % 2 ? 0.44 : 0.66, 0.384, 0.39, k % 2 ? trim : sill);
        fbox(masonry, F, s * 1.91, 0.30, landing + 1.61, 0.098, 0.68, 0.13, iron);
        fbox(masonry, F, s * 1.91, 0.42, landing + 1.91, 0.24, 0.27, 0.29, C('#a6a48c'));
        for (const y of [landing + 1.75, landing + 2.09]) fbox(masonry, F, s * 1.91, 0.42, y, 0.30, 0.07, 0.32, iron);
      }
      for (const [w, h, d, y] of [[3.27, 0.21, 0.59, lintel - 0.56], [3.48, 0.18, 0.74, lintel - 0.36], [3.46, 0.40, 0.45, lintel]]) fbox(masonry, F, 0, d / 2 + 0.13, y, w, h, d, trim);
      fbox(masonry, F, 0, 0.62, lintel - 0.64, 0.24, 0.29, 0.24, sill);
      const plaque = new THREE.Mesh(new THREE.PlaneGeometry(2.94, 0.28), new THREE.MeshStandardMaterial({
        map: textTexture('ARTHUR·D·LITTLE·INC.', { w: 512, h: 64, font: '35px Georgia, serif', color: '#4b4233' }),
        transparent: true, depthWrite: false, roughness: 0.92,
      }));
      plaque.position.set(...fpoint(F, 0, 0.583, lintel));
      plaque.rotation.y = Math.atan2(F.ux, F.uz);
      group.add(plaque);

      const stepWidth = 3.58, stepCount = 7, going = 0.34, slab = 0.89, frontDepth = 0.52;
      const run = slab + (stepCount - 1) * going, rise = (landing - grade) / stepCount;
      fbox(masonry, F, 0, frontDepth + slab / 2, landing / 2, stepWidth, landing, slab, sill);
      for (let k = 0; k < stepCount - 1; k++) {
        const h = landing - rise * (k + 1);
        fbox(masonry, F, 0, frontDepth + slab + (k + 0.5) * going, h / 2, stepWidth, h, going, k % 2 ? sill : foundation);
      }
      for (const t of [-stepWidth * 0.42, stepWidth * 0.42]) {
        const a = fpoint(F, t, frontDepth + slab * 0.44, landing + 0.89), b = fpoint(F, t, frontDepth + run, grade + 0.90);
        beamBetween(masonry, a, b, 0.033, brass);
        beamBetween(masonry, fpoint(F, t, frontDepth + slab * 0.44, landing), a, 0.026, brass);
        beamBetween(masonry, fpoint(F, t, frontDepth + run, grade), b, 0.026, brass);
        world.addRail(a[0], a[2], b[0], b[2], grade, landing + 0.89, 0.08);
      }
      (world.extraGround ??= []).push((x, z) => {
        const dx = x - F.cx, dz = z - F.cz, t = dx * F.fx + dz * F.fz, d = dx * F.ux + dz * F.uz - frontDepth;
        if (Math.abs(t) > stepWidth / 2 || d < 0 || d > run) return null;
        return d < slab ? landing : landing - (1 + Math.floor((d - slab) / going)) * rise;
      });
      const main = front.part, tray = offsetRing(main.ring, -0.86);
      addFlatPoly(masonry, tray, null, main.top + 0.014, C('#7d8261'));
      const trimMesh = new THREE.Mesh(masonry.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84 }));
      const windows = new THREE.Mesh(glazed.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.21, metalness: 0.33 }));
      trimMesh.castShadow = trimMesh.receiveShadow = windows.receiveShadow = true;
      group.add(trimMesh, windows);
      out.e60 = { x: F.cx, z: F.cz, ux: F.ux, uz: F.uz, h: lintel };
    }
  }

  // ---------------- Sloan E62: the dining wing's curved river-facing roof and projecting metal sunshades.
  for (const p of world.byRef.get('E62')?.parts || []) {
    if (p.i < 0 || p.base > 2 || p.wallTop > 15 || p.ring.length < 40) continue;
    const skin = new Acc(), glass = new Acc(), glow = new Acc(), r = p.ring;
    const sign = Math.sign(ringArea(r));
    const ribs = C('#667378'), coping = C('#bfc5c2'), underside = C('#8d8c81'), blue = C('#3c5961');
    const lip = offsetRing(r, 2.65), ledge = offsetRing(r, 0.48);
    const soffitWash = C('#b79760');
    const shade = (a, b, edge, y, thickness) => {
      skin.ftri(r[a], r[a + 1], edge[a], edge[a + 1], edge[b], edge[b + 1], y, coping);
      skin.ftri(r[a], r[a + 1], edge[b], edge[b + 1], r[b], r[b + 1], y, coping);
      skin.ftri(r[a], r[a + 1], edge[a], edge[a + 1], edge[b], edge[b + 1], y - thickness, underside, true);
      skin.ftri(r[a], r[a + 1], edge[b], edge[b + 1], r[b], r[b + 1], y - thickness, underside, true);
      const A = [edge[a], y - thickness, edge[a + 1]], B = [edge[b], y - thickness, edge[b + 1]];
      const T = [edge[a], y, edge[a + 1]], U = [edge[b], y, edge[b + 1]];
      if (sign > 0) skin.quad(A, B, U, T, coping);
      else skin.quad(B, A, T, U, coping);
    };
    for (let i = 0; i < r.length; i += 2) {
      const j = (i + 2) % r.length, dx = r[j] - r[i], dz = r[j + 1] - r[i + 1], len = Math.hypot(dx, dz);
      if (len < 0.2) continue;
      const ux = sign * dz / len, uz = -sign * dx / len;
      if (uz < 0.43) continue;
      const x = (r[i] + r[j]) / 2, z = (r[i + 1] + r[j + 1]) / 2;
      if (world.solidAt(x + ux * 0.8, p.wallTop - 1, z + uz * 0.8)) continue;
      const frame = frameAt(x, z, ux, uz);
      const mid = p.wallTop * 0.53;
      shade(i, j, lip, p.wallTop + 0.13, 0.39);
      shade(i, j, ledge, mid, 0.14);
      // The spandrel is glazed; leave a thin exposed beam between the two tall wall sections.
      wallPanel(glass, frame, -len / 2, len / 2, 0.048, mid - 0.51, mid + 1.25, blue.clone().multiplyScalar(0.89 + hash1(i) * 0.25));
      const count = Math.max(1, Math.round(len / 1.8));
      const bottom = p.base + 1.86;
      for (let k = 0; k < count; k++) {
        const t = len * ((k + 0.5) / count - 0.5), width = len / count, amount = hash1(i * 11.3 + k * 3.43);
        fbox(skin, frame, t, 0.085, (bottom + p.wallTop) / 2, 0.055, p.wallTop - bottom, 0.2, ribs);
        const tint = C(amount > 0.24 ? '#bb9364' : '#62574b');
        const left = t - width / 2 + 0.049, right = t + width / 2 - 0.049;
        if (right <= left) continue;
        wallPanel(glow, frame, left, right, 0.062, bottom + 0.09, mid - 0.14, tint);
        wallPanel(glow, frame, left, right, 0.062, mid + 0.11, p.wallTop - 0.52, tint.clone().multiplyScalar(0.74 + amount * 0.23));
      }
      const y = p.wallTop - 0.263;
      glow.ftri(r[i], r[i + 1], lip[i], lip[i + 1], lip[j], lip[j + 1], y, soffitWash, true);
      glow.ftri(r[i], r[i + 1], lip[j], lip[j + 1], r[j], r[j + 1], y, soffitWash, true);
    }
    if (!skin.empty) {
      const mesh = new THREE.Mesh(skin.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.36, roughness: 0.44 }));
      mesh.castShadow = mesh.receiveShadow = true;
      const glazing = new THREE.Mesh(glass.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.49, roughness: 0.19 }));
      glazing.receiveShadow = true;
      // Planted strip traced onto the gallery from the georeferenced 2023 city orthophoto.
      const greenRing = [740.0, -148.1, 748.6, -156.65, 754.45, -159.58, 767.06, -164.53, 766.83, -170.16,
        792.49, -178.03, 793.17, -164.75, 789.57, -163.85, 782.81, -162.05, 775.16, -159.58, 766.61, -156.43,
        760.30, -153.50, 753.78, -150.80, 747.70, -145.17, 742.30, -140.44];
      const green = new Acc(true, 1.65), sedum = C('#888367');
      addFlatPoly(green, greenRing, null, p.wallTop + 0.026, sedum, true, (x, z) => sedum.clone().multiplyScalar(0.68 + hash1(x + z * 17) * 0.38));
      const planted = new THREE.Mesh(green.geometry(), new THREE.MeshStandardMaterial({ map: world.groundTex.grass.map, vertexColors: true, roughness: 0.96 }));
      planted.receiveShadow = true;
      group.add(mesh, glazing, planted);
      eveningGlow(group, out, glow.geometry(), 0.48);
      out.e62 = { x: p.cx, z: p.cz, h: p.wallTop };
    }
  }

  // ---------------- Hayden Library (Bldg. 14): the windows project from the limestone walls as tall glass bays,
  //                  the principal vertical element of the facades (on the same bay grid as the window strips)
  {
    const fac = new FacadeAcc(); const lime = C('#d8d0bf'); let nb = 0;
    const gs = { type: FT.CURTAIN, mat: FMAT.METAL, bayW: 0.8, floorH: 4.4, winW: 1, winH: 1, tint: 0, mcols: 1, mrows: 1, frame: C('#3a3f43'), wall: C('#5d656b'), plinth: 0, attic: 0, plainAttic: false, ground: 0, pil: 0, top: 30, seed: 7 };
    const entrances = [[188.99,44.0,1.47,1.74], [251.43,16.81,1.45,1.82]];
    for (const f of openFaces(world, ['14'], 6)) {
      if (f.top < 10 || haydenWestEnd(f.mx, f.mz, f.ux)) continue;
      const F = frameAt(f.mx, f.mz, f.ux, f.uz), n = Math.max(1, Math.round(f.L / 3.2)), bw = f.L / n, w = bw * 0.56, dep = 0.38;
      const y0 = 1.2, y1 = f.top - 1.2;
      for (let k = 0; k < n; k++) {
        const t = -f.L / 2 + (k + 0.5) * bw;
        const [x, z] = F.at(t, 0);
        if (entrances.some(([ex, ez, , width]) => Math.hypot(x - ex, z - ez) < (w + width) / 2 + 0.17)) continue;
        const [ax, az] = F.at(t - w / 2, dep), [bx, bz] = F.at(t + w / 2, dep);
        fac.quad([ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], { ...gs, top: y1 }, [f.mx - f.ux * 2, f.top / 2, f.mz - f.uz * 2]);
        // stone cheeks, sill and head close the box against the wall
        for (const sd of [-1, 1]) fbox(stone, F, t + sd * (w / 2 + 0.06), dep / 2, (y0 + y1) / 2, 0.12, y1 - y0 + 0.3, dep + 0.02, lime);
        fbox(stone, F, t, dep / 2 + 0.02, y0 - 0.12, w + 0.36, 0.24, dep + 0.08, lime);
        fbox(stone, F, t, dep / 2 + 0.02, y1 + 0.15, w + 0.36, 0.3, dep + 0.08, lime);
        nb++;
      }
    }
    const bronze = C('#464d48'), glazing = C('#527077');
    for (const [x, z, base, width] of entrances) {
      const F = frameAt(x, z, -0.41, -0.912);
      fbox(stone, F, 0, 0.035, base + 1.39, width + 0.19, 2.78, 0.17, lime);
      fbox(stone, F, 0, 0.112, base + 1.34, width, 2.68, 0.075, bronze);
      fbox(stone, F, 0, 0.155, base + 2.48, width - 0.12, 0.29, 0.02, glazing);
      for (const side of [-1, 1]) {
        fbox(stone, F, side * width / 4, 0.155, base + 1.25, width / 2 - 0.092, 1.96, 0.02, glazing);
        fbox(stone, F, side * 0.123, 0.182, base + 0.99, 0.029, 0.32, 0.036, C('#a9aaa2'));
      }
    }
    if (!fac.empty) { const m = new THREE.Mesh(fac.geometry(), world.facadeMat); m.castShadow = m.receiveShadow = true; group.add(m); }
    out.hayden = nb;
  }

  // ---------------- Maseeh Hall (W1, the 1900 Riverbank Court): crenellated brick parapet over the Tudor manor
  for (const p of world.byRef.get('W1')?.parts || []) {
    if (p.i < 0 || p.top < 15 || p.roof !== 'flat') continue;
    const r = p.ring, n = r.length / 2; const cap = C('#d9d0be'), brick = C('#8e4a3b');
    for (let k = 0; k < n; k++) {
      const i = k * 2, j = ((k + 1) % n) * 2; const L = Math.hypot(r[j] - r[i], r[j + 1] - r[i + 1]); if (L < 2) continue;
      const ux = (r[j] - r[i]) / L, uz = (r[j + 1] - r[i + 1]) / L; const ry = Math.atan2(-uz, ux);
      for (let s = 0.7; s < L - 0.5; s += 1.6) {
        const x = r[i] + ux * s, z = r[i + 1] + uz * s;
        addBox(stone, x, p.top + 0.95, z, 0.75, 0.7, 0.42, ry, brick);
        addBox(stone, x, p.top + 1.33, z, 0.85, 0.08, 0.5, ry, cap);
      }
    }
  }

  // ---------------- Whitaker College / Health Services (E23, E25; Mitchell/Giurgola, 1981): early postmodern red brick,
  //                  a glass panel rising to a triangular pediment that breaks the cornice, three large portholes on the side
  {
    const parts = [...(world.byRef.get('E25')?.parts || []), ...(world.byRef.get('E23')?.parts || [])].filter((p) => p.i >= 0 && p.base < 1);
    const main = parts.length ? parts.reduce((a, b) => (b.top - a.top > 0.5 || (Math.abs(b.top - a.top) <= 0.5 && b.area > a.area) ? b : a)) : null;
    if (main) out.whitaker = { x: main.cx, z: main.cz };
    if (main && !world.hideRefs.has('E25')) {
      const r = main.ring, n = r.length / 2; let ar = 0; for (let k = 0; k < r.length; k += 2) { const j = (k + 2) % r.length; ar += r[k] * r[j + 1] - r[j] * r[k + 1]; }
      const sg = ar > 0 ? 1 : -1; const edges = [];
      for (let k = 0; k < n; k++) {
        const i = k * 2, j = ((k + 1) % n) * 2; const L = Math.hypot(r[j] - r[i], r[j + 1] - r[i + 1]); if (L < 8) continue;
        const ux = sg * (r[j + 1] - r[i + 1]) / L, uz = -sg * (r[j] - r[i]) / L, mx = (r[i] + r[j]) / 2, mz = (r[i + 1] + r[j + 1]) / 2;
        if (world.solidAt(mx + ux * 3, 2, mz + uz * 3)) continue; edges.push({ L, ux, uz, mx, mz });
      }
      edges.sort((a, b) => b.L - a.L);
      const brick = C('#9a4f3d'), trim = C('#d9cfbd'), glassC = C('#22303a');
      if (edges[0]) {
        const e = edges[0], F = frameAt(e.mx, e.mz, e.ux, e.uz), H = main.wallTop, pw = Math.min(12, e.L * 0.45), ph = pw * 0.32;
        fbox(stone, F, 0, 0.12, H / 2, 3.2, H, 0.25, glassC); // the glass panel
        for (let y = 3.9; y < H; y += 3.9) fbox(stone, F, 0, 0.26, y, 3.25, 0.12, 0.05, trim);
        // triangular pediment standing on the wall plane
        const steps = 10; for (let k = 0; k < steps; k++) { const w = pw * (1 - (k + 0.5) / steps); fbox(stone, F, 0, 0.15, H + ph * (k + 0.5) / steps, w, ph / steps + 0.01, 0.6, brick); }
        fbox(stone, F, 0, 0.12, H + 0.15, pw + 0.4, 0.3, 0.9, trim);
      }
      if (edges[1]) {
        const e = edges[1], H = main.wallTop; const sx = -e.uz, sz = e.ux;
        // the side is a blank brick wall above the ground floor, carrying the three portholes
        const pf = new FacadeAcc(); const half = e.L / 2 - 0.05;
        const A = [e.mx - sx * half + e.ux * 0.06, 4.2, e.mz - sz * half + e.uz * 0.06], B = [e.mx + sx * half + e.ux * 0.06, 4.2, e.mz + sz * half + e.uz * 0.06];
        pf.quad(A, B, [B[0], H, B[2]], [A[0], H, A[2]], { type: FT.PLAIN, mat: FMAT.BRICK, bayW: 3, floorH: 4, winW: 0, winH: 0, tint: 0, mcols: 1, mrows: 1, frame: C('#3b3f42'), wall: C('#9a4f3d'), plinth: 0, attic: 0, plainAttic: false, ground: 0, pil: 0, top: H, seed: 3 }, [e.mx - e.ux * 3, H / 2, e.mz - e.uz * 3]);
        const pm = new THREE.Mesh(pf.geometry(), world.facadeMat); pm.castShadow = pm.receiveShadow = true; group.add(pm);
        const disc = new THREE.CylinderGeometry(1.25, 1.25, 0.3, 32); disc.rotateX(Math.PI / 2);
        const ringG = new THREE.TorusGeometry(1.32, 0.14, 8, 32);
        const dm = new THREE.MeshStandardMaterial({ color: 0x1d2730, roughness: 0.15, metalness: 0.5 }), rm = new THREE.MeshStandardMaterial({ color: 0xd9cfbd, roughness: 0.6 });
        for (const t of [-0.28, 0, 0.28]) {
          const x = e.mx + sx * t * e.L + e.ux * 0.2, z = e.mz + sz * t * e.L + e.uz * 0.2; const ry = Math.atan2(e.ux, e.uz);
          const d = new THREE.Mesh(disc, dm); d.position.set(x, H * 0.62, z); d.rotation.y = ry; group.add(d);
          const rg = new THREE.Mesh(ringG, rm); rg.position.set(x + e.ux * 0.1, H * 0.62, z + e.uz * 0.1); rg.rotation.y = ry; group.add(rg);
        }
      }
    }
  }

  // ---------------- Wiesner Building (E15): Kenneth Noland's primary-colour stripes run out onto the white panels by the entrance
  const e15 = world.byRef.get('E15');
  if (e15?.parts.length && !world.hideRefs.has('E15')) {
    const p = e15.parts.reduce((a, b) => (b.area > a.area ? b : a)); const r = p.ring, n = r.length / 2;
    let ar = 0; for (let k = 0; k < r.length; k += 2) { const j = (k + 2) % r.length; ar += r[k] * r[j + 1] - r[j] * r[k + 1]; }
    let best = null; for (let k = 0; k < n; k++) { const i = k * 2, j = ((k + 1) % n) * 2; const L = Math.hypot(r[j] - r[i], r[j + 1] - r[i + 1]); if (!best || L > best.L) best = { L, i, j }; }
    const ax = r[best.i], az = r[best.i + 1], bx = r[best.j], bz = r[best.j + 1]; const ux = (bx - ax) / best.L, uz = (bz - az) / best.L;
    const sg = ar > 0 ? 1 : -1; const nx = sg * uz, nz = -sg * ux; const F = frameAt(ax + ux * best.L * 0.3, az + uz * best.L * 0.3, nx, nz);
    const cols = ['#d0302a', '#f1c230', '#2c5aa8', '#d0302a', '#2f8a4c', '#f1c230', '#2c5aa8', '#e2722b'];
    cols.forEach((c, k) => fbox(stone, F, 0, 0.06, 2.6 + k * 0.62, Math.min(14, best.L * 0.45), 0.22, 0.06, C(c)));
  }

  // ---------------- Baker House: the red tile stair enclosures rise from the center of the north elevation.
  if (world.bakerStairs?.length) {
    const fac = new FacadeAcc(), caps = new Acc();
    const sp = { type: FT.PLAIN, mat: FMAT.SMOOTH, bayW: 3, floorH: 3, winW: 0, winH: 0, tint: 0, mcols: 1, mrows: 1, frame: C('#514138'), wall: C('#8b594d'), plinth: 0, attic: 0, plainAttic: false, ground: 0, pil: 0, top: 30, seed: 11 };
    const coping = C('#79685d'), soffit = C('#71544f');
    const trim = C('#a4a39b'), glass = C('#526772');
    world.removeBuildings((b) => world.bakerStairs.includes(b));
    for (const b of world.bakerStairs) {
      const cl = stripCenterline(b); if (!cl || cl.len < 10) continue;
      const top = b.top - 0.045, lo = 4.25, hi = b.top - 3.20, riser = 1.47;
      const runs = cl.line.slice(1).map(([x,z],i)=>{
        const dx=x-cl.line[i][0], dz=z-cl.line[i][1], len=Math.hypot(dx,dz);
        return {len,nx:-dz/len,nz:dx/len};
      });
      const cuts = cl.line.map(([x,z],i)=>{
        const a=runs[Math.max(0,i-1)], c=runs[Math.min(i,runs.length-1)];
        const mx=(a.nx+c.nx)/2,mz=(a.nz+c.nz)/2;
        const w=cl.width/Math.max(.40,mx*c.nx+mz*c.nz)*.56;
        return [[x+mx*w,z+mz*w],[x-mx*w,z-mz*w]];
      });
      const yAt=(s)=>lo + Math.floor((hi-lo)*Math.abs(2*s/cl.len-1)/riser)*riser;
      const point=([x,z],y)=>[x,y,z];
      const sash=(a,b,y,nx,nz)=>{
        const [x,z]=[(a[0]+b[0])/2,(a[1]+b[1])/2];
        const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
        const sign=(-dz*nx+dx*nz)<0?-1:1;
        nx=-dz/len*sign; nz=dx/len*sign;
        if(world.solidAt(x+nx*.24,y+.65,z+nz*.24)?.ref==='W7')return;
        const F=frameAt(x,z,nx,nz),w=Math.min(1.19,len*.66);
        if(w<.44 || y+1.13>top-.30)return;
        fbox(caps,F,0,.019,y+.54,w,1.08,.072,trim);
        fbox(caps,F,0,.055,y+.55,w-.097,.93,.029,glass);
        fbox(caps,F,0,.078,y+.43,w-.097,.036,.026,trim);
      };
      let prior = null;
      let s = 0;
      for (let i = 0; i < runs.length; i++) {
        const {len:L,nx,nz}=runs[i], parts=Math.ceil(L/2.17);
        const boundaries=Array.from({length:parts+1},(_,k)=>k*L/parts);
        if(s<cl.len/2 && s+L>cl.len/2)boundaries.push(cl.len/2-s);
        boundaries.sort((a,c)=>a-c);
        const section=(t)=>cuts[i].map(([x,z],side)=>[THREE.MathUtils.lerp(x,cuts[i+1][side][0],t/L),THREE.MathUtils.lerp(z,cuts[i+1][side][1],t/L)]);
        for (let k=1;k<boundaries.length;k++) {
          const t=boundaries[k-1], next=boundaries[k];
          if(next-t<1e-4)continue;
          const [a,d]=section(t),[c,e]=section(next),landing=yAt(s+(t+next)/2);
          const cx=(a[0]+c[0]+d[0]+e[0])/4, cz=(a[1]+c[1]+d[1]+e[1])/4;
          // Seat the low central landing on Baker's podium; the higher flights cantilever.
          const support=landing===lo ? world.solidAt(cx,lo-.30,cz) : null;
          const base=support?.ref==='W7' ? Math.min(landing,world.roofAt(support,cx,cz)) : landing;
          const inside=[cx,(top+base)/2,cz];
          fac.quad(point(a,base),point(c,base),point(c,top),point(a,top),sp,inside);
          fac.quad(point(e,base),point(d,base),point(d,top),point(e,top),sp,inside);
          if (!prior || base<prior.base) fac.quad(point(d,base),point(a,base),point(a,prior?.base??top),point(d,prior?.base??top),sp,inside);
          if (prior && prior.base<base) fac.quad(point(a,prior.base),point(d,prior.base),point(d,base),point(a,base),sp,prior.inside);
          if (i===runs.length-1&&k===boundaries.length-1) fac.quad(point(c,base),point(e,base),point(e,top),point(c,top),sp,inside);
          caps.quad(point(a,top),point(c,top),point(e,top),point(d,top),coping);
          caps.quad(point(d,base),point(e,base),point(c,base),point(a,base),soffit);
          const lower = landing + .40;
          for(const y of [lower,13.65,16.72]) {
            if(y<lower-.001 || (y!==lower && y-lower<1.58) || (k+i)%7===1 && y!==lower) continue;
            sash(a,c,y,nx,nz); sash(d,e,y,-nx,-nz);
          }
          synthetic(world,{ring:[...a,...c,...e,...d],base,top,wallTop:top,name:'W7 Baker House',ref:'W7'});
          prior={base,inside};
        }
        s += L;
      }
    }
    if (!fac.empty) { const m = new THREE.Mesh(fac.geometry(), world.facadeMat); m.name='Baker House red tile stair enclosures'; m.castShadow = m.receiveShadow = true; group.add(m); }
    if (!caps.empty) { const m = new THREE.Mesh(caps.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })); m.name='Baker House stair roofs and soffits'; m.castShadow = true; m.receiveShadow = true; group.add(m); }
  }

  // ---------------- The Alchemist on the Stratton lawn. The visible footing and path are traced from the 2025 ortho.
  if (world.byRef.has('W20')) {
    const sx = -151.65, sz = 57.20, face = Math.atan2(0.914, -0.406);
    const base = world.gradeAt(sx, sz) + 0.092;
    addFlatPoly(stone, STRATTON_SCULPTURE_PAVING, null, base - 0.018, C('#bab2a0'));
    // body as overlapping ellipsoids in local coords (x right, y up, z forward)
    const E = [[0, 5.3, 0.25, 0.72, 0.9, 0.78], [0, 3.55, -0.1, 1.2, 1.55, 0.9], [-0.55, 1.95, 0.75, 0.5, 0.5, 1.05], [0.55, 1.95, 0.75, 0.5, 0.5, 1.05],
      [-0.55, 2.7, 1.45, 0.5, 1.5, 0.55], [0.55, 2.7, 1.45, 0.5, 1.5, 0.55], [-0.55, 0.55, 1.7, 0.5, 0.55, 0.75], [0.55, 0.55, 1.7, 0.5, 0.55, 0.75],
      [0, 3.3, 1.75, 1.25, 0.34, 0.42], [0, 1.0, -0.15, 1.15, 0.9, 0.95]];
    const inside = (x, y, z, skip) => E.some((e, k) => k !== skip && ((x - e[0]) / e[3]) ** 2 + ((y - e[1]) / e[4]) ** 2 + ((z - e[2]) / e[5]) ** 2 < 0.92);
    const acc = new Acc(); const white = C('#eeeeec');
    // a glyph = a few strokes of a numeral, laid tangent to the surface
    const strokes = [[[0, 0.5, 0, -0.5]], [[-0.3, 0.5, 0.3, 0.5], [0.3, 0.5, 0.3, -0.5], [0.3, -0.5, -0.3, -0.5]], [[-0.3, 0.5, 0.3, 0.5], [0.3, 0.5, -0.3, -0.5]],
      [[-0.3, 0.5, -0.3, 0], [-0.3, 0, 0.3, 0], [0.3, 0.5, 0.3, -0.5]], [[-0.3, 0.5, 0.3, 0.5], [-0.3, 0.5, -0.3, -0.5], [-0.3, -0.5, 0.3, -0.5], [0.3, -0.5, 0.3, 0]],
      [[-0.3, 0, 0.3, 0], [0, 0.4, 0, -0.4]], [[-0.3, 0.5, 0.3, -0.5], [-0.3, -0.5, 0.3, 0.5]], [[-0.3, 0.5, 0.3, 0.5], [-0.3, -0.5, 0.3, -0.5], [-0.3, 0.5, -0.3, -0.5], [0.3, 0.5, 0.3, -0.5]]];
    let n = 0;
    for (let k = 0; k < E.length; k++) {
      const e = E[k]; const area = e[3] * e[4] + e[4] * e[5] + e[3] * e[5]; const cnt = Math.round(area * 22);
      for (let j = 0; j < cnt; j++) {
        const h1 = hash1(k * 131.7 + j * 7.31), h2 = hash1(k * 17.9 + j * 3.77 + 0.5);
        const th = h1 * TAU, ph = Math.acos(2 * h2 - 1);
        const nx = Math.sin(ph) * Math.cos(th), ny = Math.cos(ph), nz = Math.sin(ph) * Math.sin(th);
        const px = e[0] + nx * e[3], py = e[1] + ny * e[4], pz = e[2] + nz * e[5];
        if (py < 0.05 || inside(px, py, pz, k)) continue;
        // tangent frame: t1 roughly horizontal, t2 roughly up the surface
        let ax = -nz, az = nx; const al = Math.hypot(ax, az) || 1; ax /= al; az /= al;
        const bx = ny * az, by = nz * ax - nx * az, bz = -ny * ax;
        const g = strokes[Math.floor(hash1(k * 9.1 + j) * strokes.length)]; const sc = 0.2 + 0.09 * hash1(j * 1.3 + k);
        const rot = (hash1(j * 2.9 + k * 4.1) - 0.5) * 1.2, cr = Math.cos(rot), sr = Math.sin(rot);
        for (const [x1, y1, x2, y2] of g) {
          const P = (u, v) => { const uu = u * cr - v * sr, vv = u * sr + v * cr; return [px + (ax * uu + bx * vv) * sc * 2, py + by * vv * sc * 2, pz + (az * uu + bz * vv) * sc * 2]; };
          const A = P(x1, y1), B = P(x2, y2);
          const mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2, mz = (A[2] + B[2]) / 2;
          const len = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]) + 0.04;
          // stroke as a thin bar from A to B (oriented box built from two triangles per face)
          const dxv = (B[0] - A[0]) / len, dyv = (B[1] - A[1]) / len, dzv = (B[2] - A[2]) / len;
          const tw = 0.035, td = 0.03;
          const sxv = (dyv * nz - dzv * ny), syv = (dzv * nx - dxv * nz), szv = (dxv * ny - dyv * nx);
          const c = (a, b, d) => [mx + dxv * a * len / 2 + sxv * b * tw + nx * d * td,
            my + dyv * a * len / 2 + syv * b * tw + ny * d * td,
            mz + dzv * a * len / 2 + szv * b * tw + nz * d * td];
          const v = [c(-1, -1, -1), c(1, -1, -1), c(1, 1, -1), c(-1, 1, -1), c(-1, -1, 1), c(1, -1, 1), c(1, 1, 1), c(-1, 1, 1)];
          for (const [a, b, cc, d] of [[4, 5, 6, 7], [1, 0, 3, 2], [0, 4, 7, 3], [5, 1, 2, 6], [3, 7, 6, 2], [0, 1, 5, 4]]) { acc.tri(...v[a], ...v[b], ...v[cc], white); acc.tri(...v[a], ...v[cc], ...v[d], white); }
        }
        n++;
      }
    }
    const geometry = acc.geometry(), size = geometry.boundingBox.getSize(new THREE.Vector3());
    const centre = geometry.boundingBox.getCenter(new THREE.Vector3());
    geometry.translate(-centre.x, -geometry.boundingBox.min.y, -centre.z);
    geometry.scale(3.60 / size.x, 5 / size.y, 3.20 / size.z);
    const m = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.25, roughness: 0.34, side: THREE.DoubleSide }));
    m.name = 'The Alchemist at the Stratton lawn';
    m.rotation.y = face;
    m.position.set(sx, base, sz);
    m.castShadow = true; m.receiveShadow = true; group.add(m);
    // The footing is flush with the surrounding concrete in the reference photos.
    addBox(stone, sx, base - 0.052, sz, 3.78, 0.104, 3.43, face, C('#96948b'));
    // Low chains line the edges of the two approaches. Both ends of the path stay open.
    const chainColor = C('#2b2b27');
    const edgeChains = [
      [[-161.38,61.05],[-158.98,60.38],[-156.84,59.81]],
      [[-160.37,64.45],[-157.83,63.91],[-155.30,63.37],[-152.78,62.83],[-150.27,62.30],
        [-147.75,61.76],[-145.23,61.22],[-142.70,60.68],[-140.19,60.15]],
      [[-145.16,57.32],[-142.64,57.19],[-140.18,56.51]],
    ];
    for (const edge of edgeChains) {
      const posts = edge.map(([x, z]) => [x, world.gradeAt(x, z), z]);
      for (const [x, y, z] of posts) {
        addBox(stone, x, y + 0.375, z, 0.050, 0.75, 0.050, 0, chainColor);
        addBox(stone, x, y + 0.762, z, 0.068, 0.035, 0.068, 0, chainColor);
      }
      for (let i = 1; i < posts.length; i++) {
        const [ax, ay, az] = posts[i - 1], [bx, by, bz] = posts[i];
        const point = (t) => [ax + (bx - ax) * t, ay + (by - ay) * t + 0.72 - 0.27 * Math.sin(t * Math.PI), az + (bz - az) * t];
        for (let j = 0; j < 12; j++) beamBetween(stone, point(j / 12), point((j + 1) / 12), 0.010, chainColor);
        world.addRail(ax, az, bx, bz, Math.min(ay, by), Math.max(ay, by) + 0.66, 0.04);
      }
    }
    const right = [Math.cos(face), -Math.sin(face)], forward = [Math.sin(face), Math.cos(face)];
    for (const [u, v, r, top] of [[0,-0.63,1.12,4.25],[-0.74,0.73,0.52,3.16],[0.74,0.73,0.52,3.16]]) {
      colliders.push({ x:sx + u * right[0] + v * forward[0], z:sz + u * right[1] + v * forward[1], r, base, top:base+top });
    }
    out.alchemist = { x: sx, z: sz, glyphs: n };
  }

  // ---------------- La Grande Voile (black steel stabile) in front of the Green Building
  if (g54) {
    const x = g54.cx - 6, z = g54.cz + 34;
    const steel = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.55, metalness: 0.3, side: THREE.DoubleSide });
    const plate = (pts) => {
      const g = new THREE.BufferGeometry(); const pos = [];
      for (let i = 1; i < pts.length - 1; i++) pos.push(...pts[0], ...pts[i], ...pts[i + 1]);
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
      const m = new THREE.Mesh(g, steel); m.castShadow = true; m.position.set(x, 0, z); group.add(m);
    };
    plate([[-6, 0, 0], [-1, 0, 1], [-2, 9, 0.5], [-5.5, 6, 0]]);
    plate([[0, 0, -3], [4, 0, -1], [6, 10, 1], [1, 12, -2]]);
    plate([[-1, 0, 3], [3, 0, 4], [2, 7, 2], [-3, 8, 3]]);
    plate([[-3, 7, 0], [4, 8, 0.5], [7, 14, 1], [-1, 12, 0.2]]);
    colliders.push({ x, z, r: 3, base: 0, top: 4 });
  }

  const sm = new THREE.Mesh(stone.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
  sm.castShadow = sm.receiveShadow = true; group.add(sm);
  out.stoneMaterial = sm.material;
  return out;
}
