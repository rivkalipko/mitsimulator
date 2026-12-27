// Procedural city blocks beyond the mapped area so distant views never show an empty plain.
import * as THREE from 'three';
import { Acc, addFlatPoly, pip } from './world.js';
import { FacadeAcc, T, MAT, G } from './facade.js';
import { fillerParcels, fillerHash } from './filler-layout.js';

export function buildFiller(scene, world) {
  const batches = new Map();
  const H = fillerHash;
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
  const parcels = fillerParcels(world.bounds, world.data.W, pip, world.quality === 'low');
  const roofCols = [C('#d9d8d4'), C('#c9c7c0'), C('#bdbab2'), C('#a8a59d')];
  const group = new THREE.Group(); group.name = 'Procedural outskirts';
  for (const {ring,height,style,hk,sector} of parcels) {
    // Low mode retains one combined batch to avoid additional draw calls on
    // mobile or weak devices. Medium/high use four directional culling groups.
    const key = world.quality === 'low' ? 'all' : sector;
    let batch = batches.get(key);
    if (!batch) { batch = {fac:new FacadeAcc(), roofs:new Acc(true,8)}; batches.set(key,batch); }
    batch.fac.walls(ring,0,height,specFor(style,hk,height),1);
    addFlatPoly(batch.roofs,ring,null,height,roofCols[Math.floor(hk*4)]);
  }
  // Four broad directional sectors rather than tiny chunks: they allow
  // Three's regular mesh frustum culling to skip the opposite side of town.
  // No per-building meshes. At worst 8 draws on medium/high, 2 on startup low.
  // Whether that trades favorably for fewer visible triangles depends on view.
  for (const [sector,{fac,roofs}] of batches) {
    if (!fac.empty) { const m = new THREE.Mesh(fac.geometry(),world.facadeMat); m.name = 'Outskirts facades '+sector; m.receiveShadow=true; group.add(m); }
    if (!roofs.empty) { const m = new THREE.Mesh(roofs.geometry(),world.roofMat); m.name = 'Outskirts roofs '+sector; group.add(m); }
  }
  scene.add(group);
  return {group,count:parcels.length};
}
