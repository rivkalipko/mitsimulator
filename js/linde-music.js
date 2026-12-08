import * as THREE from 'three';
import { Acc, addBox, addFlatPoly, addWalls, hash1, offsetRing, pip, ringArea } from './world.js';

const C = (hex) => new THREE.Color(hex);
const mix = THREE.MathUtils.lerp;
const garageStair = new THREE.Vector2(-330.709,169.830);
const stairAxis = new THREE.Vector2(-5.092,2.293).normalize();
const stairAcross = new THREE.Vector2(stairAxis.y,-stairAxis.x);
const stairLength = 5.58, stairWidth = 2.95, turnAt = 4.15, flightLength = 3.96;
const stairCount = 12, stairRise = .159, stairTop = .04, stairMid = stairTop-stairCount*stairRise;
const stairBottom = stairMid-stairCount*stairRise;
const stairPoint = (s,v,y) => [garageStair.x+stairAxis.x*s+stairAcross.x*v,y,
  garageStair.y+stairAxis.y*s+stairAcross.y*v];
const stairXZ = (s,v) => { const [x,,z]=stairPoint(s,v,0); return [x,z]; };
const stairRect = (a,b,c,d) => [...stairXZ(a,c),...stairXZ(b,c),...stairXZ(b,d),...stairXZ(a,d)];
const stairApron=stairRect(-1.96,.06,-1.35,1.48), apronLevel=.061;

// The north-west stair outside W18 uses two parallel flights and a shared landing.
// The outer wall and first-flight centreline follow OSM ways 1323051575 and 1566662535.
export const lindeGarageCuts = [{ring:stairRect(.06,stairLength-.10,.12,stairWidth-.12),height(x,z) {
  const dx=x-garageStair.x,dz=z-garageStair.y;
  const s=dx*stairAxis.x+dz*stairAxis.y,v=dx*stairAcross.x+dz*stairAcross.y;
  if (s>=turnAt) return stairMid;
  const first=v<stairWidth/2;
  if (first && s<.12) return stairTop;
  const distance=first?s-.12:turnAt-s;
  const step=THREE.MathUtils.clamp(Math.floor(distance/flightLength*stairCount),0,stairCount-1);
  return (first?stairTop:stairMid)-(step+1)*stairRise;
}}];

const JOINT = [[-302.50, 201.70], [-295.00, 200.50], [-299.10, 207.70]];
// Roof edges read from the 2025 orthophoto. Profiles follow the three different entrance heights in the exterior photographs.
const VAULTS = [
  { front: [[-314.34, 180.19], [-289.74, 180.30]], back: [JOINT[0], JOINT[1]], feet: [6.18, 0.38], rise: 8.75, glass: 0.265 },
  { front: [[-321.51, 208.12], [-310.37, 222.69]], back: [JOINT[0], JOINT[2]], feet: [0.35, 4.45], rise: 4.65, glass: 0.20 },
  { front: [[-280.47, 204.07], [-280.47, 215.02]], back: [JOINT[1], JOINT[2]], feet: [2.75, 3.35], rise: 4.75, glass: 0.17 },
];

const grounds = [
  [-335.3, 175.25, -329.67, 168.79, -325.81, 167.26, -319.97, 169.13, -316.0, 169.56,
    -307.72, 165.17, -296.91, 162.23, -291.51, 161.01, -290.62, 167.59, -293.16, 172.29,
    -295.37, 178.32, -297.9, 181.06, -306.51, 182.59, -313.46, 184.9, -317.54, 187.53,
    -325.92, 188.95, -330.34, 186.87],
  [-279.48, 204.62, -274.96, 202.42, -268.89, 202.97, -265.03, 209.21, -259.73, 226.52,
    -258.85, 231.78, -262.38, 234.63, -269.66, 237.59, -286.1, 242.74, -281.03, 233.86,
    -275.07, 225.21, -274.74, 219.29, -279.59, 214.26],
];

export function prepareLindeMusic(data) {
  data.G.push(...grounds);
  // This outline was imported as an anonymous building at the default 12 m height.
  data.B = data.B.filter(b=>b.ref||b.h!==12||b.p.length!==8||b.p[0]!==-335.8||b.p[1]!==170.9);
}

export function registerLindeGaragePaving(site) {
  site.add(stairApron,apronLevel,'deck');
}

function vaultedPoint(vault, span, depth) {
  const [a, b] = vault.front, [c, d] = vault.back;
  const x = mix(mix(a[0], b[0], span), mix(c[0], d[0], span), depth);
  const z = mix(mix(a[1], b[1], span), mix(c[1], d[1], span), depth);
  const arch = mix(...vault.feet, span) + Math.pow(Math.sin(Math.PI * span), 0.78) * vault.rise;
  return [x, mix(arch, 8.25, depth), z];
}

function lerpedTopSurface(x, z, facets) {
  for (const [a, b, c, norm] of facets) {
    const dx = x - a[0], dz = z - a[2];
    const u = (dx * (c[2] - a[2]) - dz * (c[0] - a[0])) / norm;
    const v = ((b[0] - a[0]) * dz - (b[2] - a[2]) * dx) / norm;
    if (u >= -1e-5 && v >= -1e-5 && u + v <= 1.00001) return a[1] + (b[1] - a[1]) * u + (c[1] - a[1]) * v;
  }
  return null;
}

function roofQuad(mesh, a, b, c, d, col, facets) {
  for (const [p, q, r] of [[a, b, c], [a, c, d]]) {
    const norm = (q[0] - p[0]) * (r[2] - p[2]) - (q[2] - p[2]) * (r[0] - p[0]);
    if (Math.abs(norm) < 1e-6) continue;
    if (norm < 0) mesh.tri(...p, ...q, ...r, col);
    else mesh.tri(...p, ...r, ...q, col);
    facets?.push([p, q, r, norm]);
  }
}

function strut(acc, a, b, width, col) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const length = Math.hypot(dx, dy, dz);
  if (length < 1e-5) return;
  const dir = new THREE.Vector3(dx, dy, dz).normalize();
  const u = new THREE.Vector3(-dz, 0, dx).normalize();
  if (u.lengthSq() < 1e-5) u.set(1, 0, 0);
  const v = new THREE.Vector3().crossVectors(dir, u);
  const ring = (p) => [[-1,-1], [1,-1], [1,1], [-1,1]].map(([s, t]) => [p[0] + width*(s*u.x+t*v.x)/2, p[1] + width*(s*u.y+t*v.y)/2, p[2] + width*(s*u.z+t*v.z)/2]);
  const a4=ring(a), b4=ring(b);
  for (let i = 0; i < 4; i++) acc.quad(a4[i], a4[(i + 1) % 4], b4[(i + 1) % 4], b4[i], col);
}

function buildGarageStair(world, stone, frames) {
  const concrete=C('#a19b8c'), cap=C('#c4c0b3'), trim=C('#555854');
  addFlatPoly(stone,stairApron,null,apronLevel,cap);
  const slab=(s0,s1,v0,v1,base,top,color)=>{
    const ring=stairRect(s0,s1,v0,v1);
    addWalls(stone,ring,base,top,color,1);
    addFlatPoly(stone,ring,null,top,color);
  };
  const ends=[.12,turnAt];
  for (const [flight,v0,v1] of [[0,.12,1.43],[1,1.54,2.83]]) {
    const start=ends[flight], sign=flight?-1:1, datum=flight?stairMid:stairTop;
    for(let i=0;i<stairCount;i++) {
      const a=start+sign*i*flightLength/stairCount, b=start+sign*(i+1)*flightLength/stairCount;
      const y=datum-(i+1)*stairRise;
      slab(Math.min(a,b),Math.max(a,b),v0,v1,y-stairRise,y,i%3===0?cap:concrete);
    }
  }
  slab(.06,.12,.12,1.43,-.30,stairTop,concrete);
  slab(.12+flightLength,turnAt,.12,1.54,stairMid-.24,stairMid,concrete);
  slab(turnAt,stairLength-.10,.12,2.83,stairMid-.24,stairMid,concrete);
  slab(.06,turnAt-flightLength,1.54,2.83,stairBottom-.24,stairBottom,concrete);
  for (const [s0,s1,v0,v1,top] of [[0,stairLength,0,.15,.25],[0,stairLength,2.80,2.95,.25],
    [stairLength-.13,stairLength,0,2.95,.25],[0,.13,1.43,2.83,.25],[.08,turnAt-.24,1.43,1.54,.14]]) {
    slab(s0,s1,v0,v1,stairBottom-.29,top,concrete);
    slab(s0,s1,v0,v1,top,top+.071,cap);
    const v=(v0+v1)/2, s=(s0+s1)/2;
    const [a,b]=s1-s0>v1-v0?[[s0,v],[s1,v]]:[[s,v0],[s,v1]];
    for (const y of [.71,1.03]) strut(frames,stairPoint(...a,y),stairPoint(...b,y),.042,trim);
    const posts=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/1.42);
    for (let i=0;i<=posts;i++) {
      const [u,v]=[mix(a[0],b[0],i/posts),mix(a[1],b[1],i/posts)];
      strut(frames,stairPoint(u,v,top+.06),stairPoint(u,v,1.03),.042,trim);
    }
    world.addRail(...stairXZ(...a),...stairXZ(...b),stairBottom-.23,1.04,Math.min(s1-s0,v1-v0));
  }
  const front=(v,y)=>stairPoint(.143,v,y);
  frames.quad(front(2.74,stairBottom+.04),front(1.67,stairBottom+.04),
    front(1.67,stairBottom+2.13),front(2.74,stairBottom+2.13),trim);
}

function volumeFaces(ring) {
  const dir = Math.sign(ringArea(ring));
  const faces = [];
  for (let i = 0; i < ring.length; i += 2) {
    const j = (i + 2) % ring.length, dx = ring[j] - ring[i], dz = ring[j + 1] - ring[i + 1];
    const length = Math.hypot(dx, dz), ux = dx / length, uz = dz / length;
    faces.push({ length, ux, uz, nx: uz * dir, nz: -ux * dir, x: (ring[i] + ring[j]) / 2, z: (ring[i + 1] + ring[j + 1]) / 2 });
  }
  return faces;
}

export function buildLindeMusic(world) {
  const parts = world.byRef.get('W18')?.parts;
  if (!parts?.length) return;
  const connector = parts.find((p) => p.ring.length === 30);
  const annex = parts.find((p) => p.ring.length === 32);
  const maker = parts.find((p) => p.ring.length === 8);
  if (!connector || !annex || !maker) return;
  world.removeBuildings((part) => part === connector);
  const group = new THREE.Group(); group.name = 'Linde Music Building and glazed entrance vaults';
  const brick = new Acc(true), roofGrass = new Acc(true, world.groundTex.grass.size);
  const metal = new Acc(), paved = new Acc(true, world.groundTex.concrete.size), roof = new Acc();
  const glass = new Acc(), backing = new Acc(), frames = new Acc(), glow = new Acc(), soffitGlow = new Acc();
  const edge = C('#b0b6b5'), dark = C('#525e61');
  for (const p of parts) {
    if (p === connector) continue;
    const hue = p === maker ? C('#e7bd97') : C('#dcb48d');
    addWalls(brick, p.ring, 0.035, p.top - 0.13, hue, 1, 0, 2.93, 2.46);
    const rim = offsetRing(p.ring, -0.34);
    const planting = p.top - 0.15;
    p.roof = 'flat';
    p.rh = 0;
    p.wallTop = p.top;
    p.roofHeight = (x, z) => pip(x, z, rim) ? planting : p.top;
    addFlatPoly(roofGrass, rim, null, planting, C('#958866'));
    addWalls(metal, p.ring, p.top - 0.14, p.top, edge, 1);
    addWalls(metal, rim, p.top - 0.31, p.top, edge, -1);
    for (let i = 0; i < rim.length; i += 2) {
      const j = (i + 2) % rim.length;
      roofQuad(metal, [p.ring[i], p.top, p.ring[i + 1]], [p.ring[j], p.top, p.ring[j + 1]], [rim[j], p.top, rim[j + 1]], [rim[i], p.top, rim[i + 1]], edge);
    }
    if (p !== maker) continue;
    for (const f of volumeFaces(p.ring)) {
      if (f.nx > 0.6 || f.nz > 0.6) continue;
      const left = -f.length * 0.30;
      for (const y of [2.52, 5.86, 9.20]) for (let j = 0; j < 3; j++) {
        const t = left + j * f.length * 0.195, x = f.x + t * f.ux, z = f.z + t * f.uz;
        const ry = Math.atan2(f.nx, f.nz), col = C('#466270').multiplyScalar(0.7 + 0.48 * hash1(x + y));
        addBox(frames, x + f.nx * 0.026, y, z + f.nz * 0.026, 1.18, 1.51, 0.076, ry, C('#705748'));
        addBox(backing, x + f.nx * 0.077, y + 0.025, z + f.nz * 0.077, 0.95, 1.33, 0.075, ry, col);
        if (hash1(x * 13.7 + y) > 0.53) addBox(glow,x + f.nx * 0.12,y + 0.035,z + f.nz * 0.12,0.92,1.29,0.02,ry,C('#c1894b'));
      }
    }
  }
  const vaultFacets = [];
  for (const vault of VAULTS) {
    const [a, b] = vault.front, [c, d] = vault.back;
    addFlatPoly(paved, [...a, ...b, ...d, ...c], null, 0.083, C('#d6d0bd'));
    const panels = 38, paint = ['#8e9ba0', '#929fa3', '#919da3', '#96a2a6'].map(C);
    for (let i = 0; i < panels; i++) {
      const t = i / panels, u = (i + 1) / panels;
      const a0=vaultedPoint(vault,t,0), b0=vaultedPoint(vault,u,0), c0=vaultedPoint(vault,u,1), d0=vaultedPoint(vault,t,1);
      roofQuad(roof,a0,b0,c0,d0,paint[i % paint.length],vaultFacets);
      const down = (p,h) => [p[0],p[1]-h,p[2]];
      const warm = C('#d9a96c').multiplyScalar(0.65 + 0.31 * Math.sin(Math.PI * (t + u) / 2));
      roofQuad(soffitGlow, down(a0, 0.034), down(b0, 0.034), down(c0, 0.034), down(d0, 0.034), warm);
      metal.quad(a0,down(a0,0.22),down(b0,0.22),b0,edge);
      strut(metal,a0,d0,0.035,edge);
      for (const depth of [0.045, 0.21, 0.41, 0.63, 0.84]) {
        strut(metal,down(vaultedPoint(vault,t,depth),0.12),down(vaultedPoint(vault,u,depth),0.12),0.09,dark);
      }
    }
    const bays = Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])*0.73), base = 0.095;
    for (let i = 0; i < bays; i++) {
      const a = vaultedPoint(vault,i/bays,vault.glass), b = vaultedPoint(vault,(i+1)/bays,vault.glass);
      const lowA=[a[0],base,a[2]], lowB=[b[0],base,b[2]];
      glass.quad(lowA,lowB,b,a,C('#82a2aa').multiplyScalar(0.93 + hash1(i + bays * 1.7)*0.14));
      const aa = vaultedPoint(vault, i / bays, vault.glass + 0.011), bb = vaultedPoint(vault, (i + 1) / bays, vault.glass + 0.011);
      const amber = C('#ffdbac').multiplyScalar(0.70 + 0.31 * Math.sin(Math.PI * (i + 0.5) / bays));
      const ceiling = C('#9d744e');
      const corners = [[aa[0], base + 0.12, aa[2], amber], [bb[0], base + 0.12, bb[2], amber],
        [bb[0], bb[1] - 0.09, bb[2], ceiling], [aa[0], aa[1] - 0.09, aa[2], ceiling]];
      for (const k of [0, 1, 2, 0, 2, 3]) {
        const [x, y, z, tint] = corners[k];
        glow.v(x, y, z, 0, 0, 1, tint);
      }
      strut(frames,lowA,a,0.082,edge);
      for (const y of [2.24, 4.25, 6.32, 8.42]) if (Math.min(a[1], b[1]) > y + 0.16) {
        strut(frames,[a[0],y,a[2]],[b[0],y,b[2]],0.060,dark);
      }
      if (i === 0 || i === bays - 1) strut(frames, lowB, b, 0.092, edge);
      world.addRail(a[0],a[2],b[0],b[2],base,Math.max(a[1],b[1]),0.09);
      if (Math.abs((i+0.5)/bays-0.5)<0.13 && Math.min(a[1],b[1]) > 2.4) {
        const center = [(a[0]+b[0])/2,1.12,(a[2]+b[2])/2];
        strut(frames,[center[0],base,center[2]],[center[0],2.27,center[2]],0.045,edge);
        strut(frames,[center[0]-0.11,1.06,center[2]], [center[0]-0.11,1.30,center[2]],0.025,dark);
      }
    }
    for (const end of [0, 1]) {
      const gutter = vaultedPoint(vault, end, 0);
      if (gutter[1] < 0.65) world.addRail(gutter[0] - 0.11, gutter[2], gutter[0] + 0.11, gutter[2], 0.04, 1.85, 0.23);
    }
  }
  addFlatPoly(paved, connector.ring, null, 0.078, C('#d5cdbb'));
  buildGarageStair(world,paved,frames);
  const [a,b,c] = JOINT.map(([x,z])=>[x,8.25,z]);
  roofQuad(roof,a,b,c,c,edge,vaultFacets);
  (world.extraGround ??= []).push((x,z) => x > -324 && x < -277 && z > 178 && z < 224 ? lerpedTopSurface(x,z,vaultFacets) : null);
  const add = (acc, material, shadows = true) => {
    if (acc.empty) return null;
    const mesh = new THREE.Mesh(acc.geometry(),material);
    mesh.receiveShadow = true; mesh.castShadow = shadows;
    group.add(mesh); return mesh;
  };
  const standard = (options = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.87, ...options });
  add(brick, standard({ map: world.groundTex.pavers.map, normalMap: world.groundTex.pavers.normalMap }));
  add(roofGrass, standard({ map:world.groundTex.grass.map }));
  add(paved, standard({ map:world.groundTex.concrete.map, polygonOffset:true, polygonOffsetFactor:-8, polygonOffsetUnits:-8 }),false);
  add(roof, standard({ metalness: 0.55, roughness:0.39, side:THREE.DoubleSide }));
  add(metal, standard({ metalness: 0.50, roughness:0.49, side:THREE.DoubleSide }));
  add(frames, standard({ metalness:0.28,roughness:0.52 }));
  add(backing, standard({ metalness:0.27, roughness:0.31 }));
  add(glass, standard({ metalness:0.28, roughness:0.22, transparent:true, opacity:0.42, depthWrite:false, side:THREE.DoubleSide }),false);
  const nightWindows = add(glow, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true,
    opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }), false);
  const nightSoffit = add(soffitGlow, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true,
    opacity: 0, side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending }), false);
  if (nightWindows) nightWindows.renderOrder = 1;
  world.group.add(group);
  return { update(night) {
    if (nightWindows) { nightWindows.visible = night > 0.015; nightWindows.material.opacity = night * 0.40; }
    if (nightSoffit) { nightSoffit.visible = night > 0.015; nightSoffit.material.opacity = night * 0.31; }
  } };
}
