// Procedural city blocks beyond the mapped area so distant views never show an empty plain.
import * as THREE from 'three';
import { Acc, addFlatPoly, pip, hash1 } from './world.js';
import { FacadeAcc, T, MAT, G } from './facade.js';

export function buildFiller(scene, world) {
  const { x0, z0, x1, z1 } = world.bounds;
  const margin = 1500, block = 70, street = 16;
  const fac = new FacadeAcc(), roofs = new Acc(true, 8);
  const H = (n) => { const x = Math.sin(n * 91.7 + 7.1) * 43758.5453; return x - Math.floor(x); };
  const BR = ['#8f4a38', '#a3563f', '#7c4a3c', '#9b6450', '#b07258'], BS = ['#7f5d4b', '#8c6a55', '#9a7a62'], PAS = ['#efeae0', '#d6e0e4', '#e8dcc2', '#c8d5c2', '#e5d0cd', '#bfcbd7'];
  const specFor = (style, h, height) => {
    const base = { tint: 0, mcols: 2, mrows: 1, plinth: 0, attic: 0, plainAttic: false, ground: G.SAME, pil: 0.2, top: height, seed: h * 100 };
    const pk = (a, k) => C(a[Math.floor(H(h * 13 + k) * a.length) % a.length]);
    if (style === 'brownstone') return { ...base, type: T.PUNCHED, mat: MAT.STONE, bayW: 2.6, floorH: 3.4, winW: 0.42, winH: 0.6, frame: C('#efe9dd'), wall: pk(BS, 1), ground: G.HOUSE, mrows: 2 };
    if (style === 'brick') return { ...base, type: T.PUNCHED, mat: MAT.BRICK, bayW: 3.0, floorH: 3.3, winW: 0.46, winH: 0.58, frame: C(H(h * 5) < 0.5 ? '#efebe2' : '#2a2d2f'), wall: pk(BR, 2), mrows: 2 };
    if (style === 'glass') return { ...base, type: T.CURTAIN, mat: MAT.METAL, bayW: 1.5, floorH: 3.9, winW: 1, winH: 1, tint: Math.floor(H(h * 7) * 4), mcols: 1, frame: C('#8e979e'), wall: C('#9aa4ab'), ground: G.LOBBY };
    if (style === 'modern') return { ...base, type: T.RIBBON, mat: MAT.CONCRETE, bayW: 3.0, floorH: 3.8, winW: 0.96, winH: 0.5, mcols: 1, frame: C('#444746'), wall: C('#cecfc6') };
    return { ...base, type: T.PUNCHED, mat: MAT.SIDING, bayW: 2.8, floorH: 3.0, winW: 0.38, winH: 0.56, frame: C('#f6f4ee'), wall: pk(PAS, 3), ground: G.HOUSE, mrows: 2 };
  };
  const C = (h) => new THREE.Color(h);
  const W = world.data.W;
  const inWater = (x, z) => { for (const w of W) if (pip(x, z, w)) return true; return false; };
  const roofCols = [C('#d9d8d4'), C('#c9c7c0'), C('#bdbab2'), C('#a8a59d')];
  let n = 0;
  for (let gx = x0 - margin; gx < x1 + margin; gx += block) {
    for (let gz = z0 - margin; gz < z1 + margin; gz += block) {
      const cx = gx + block / 2, cz = gz + block / 2;
      if (cx > x0 - 30 && cx < x1 + 30 && cz > z0 - 30 && cz < z1 + 30) continue;
      if (inWater(cx, cz) || inWater(gx + 5, gz + 5) || inWater(gx + block - 5, gz + block - 5) || inWater(gx + 5, gz + block - 5) || inWater(gx + block - 5, gz + 5)) continue;
      const h0 = hash1(gx * 0.013 + gz * 0.007);
      const boston = cz > z1 - 50;
      const east = cx > x1 - 100;
      const dist = Math.max(x0 - cx, cx - x1, z0 - cz, cz - z1);
      // split each block into 1-4 lots
      const lots = h0 < 0.3 ? 1 : h0 < 0.7 ? 2 : 4;
      const inner = block - street;
      for (let k = 0; k < lots; k++) {
        const hw = lots === 4 ? inner / 2 : lots === 2 ? inner / 2 : inner, hd = lots === 4 ? inner / 2 : inner;
        const ox = gx + street / 2 + (lots >= 2 ? (k % 2) * hw : 0), oz = gz + street / 2 + (lots === 4 ? Math.floor(k / 2) * hd : 0);
        const hk = hash1(ox * 0.031 + oz * 0.017);
        if (hk < 0.08) continue; // occasional empty lot
        const inset = 1.5 + hk * 3;
        const ring = [ox + inset, oz + inset, ox + hw - inset, oz + inset, ox + hw - inset, oz + hd - inset, ox + inset, oz + hd - inset];
        let height = boston ? 12 + hk * 18 : east ? 12 + hk * 26 : 8 + hk * 12;
        if (hk > 0.975) height *= 1.9;
        if (dist > 900) height *= 0.85;
        const style = boston ? (hk < 0.5 ? 'brownstone' : 'brick') : east ? ['glass', 'modern', 'brick', 'modern'][Math.floor(hk * 4)] : ['clapboard', 'brick', 'clapboard', 'modern', 'brick'][Math.floor(hk * 5)];
        // same procedural facades as the mapped city: windows laid out per wall, never wrapping a corner
        fac.walls(ring, 0, height, specFor(style, hk, height), 1);
        addFlatPoly(roofs, ring, null, height, roofCols[Math.floor(hk * 4)]);
        n++;
      }
    }
  }
  const group = new THREE.Group();
  if (!fac.empty) { const m = new THREE.Mesh(fac.geometry(), world.facadeMat); m.receiveShadow = true; group.add(m); }
  group.add(new THREE.Mesh(roofs.geometry(), world.roofMat));
  scene.add(group);
  return { group, count: n };
}
