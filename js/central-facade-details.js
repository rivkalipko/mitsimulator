// Central campus façade geometry from MIT Campus Map and project photography.
import * as THREE from 'three';
import { Acc, addBox, addFlatPoly, addWalls, offsetRing } from './world.js';
import { exposedFaces, campusBrickMaterial } from './west-campus-buildings.js';
import { buildMitNanoExterior, prepareMitNanoExterior } from './mit-nano-exterior.js';
import { drawFairchildVestibule, fairchildLanding, fairchildVestibuleCenter, prepareFairchildEntrance } from './fairchild-entrance.js';

export const CENTRAL_FACADE_DETAILS_REFS = ['7A', '9', '11', '12', '13', '16', '18', '24', '26', '31', '33', '34', '35'];

const palette = {
  limestone: '#c8c1ae', buff: '#ada28c', milk: '#c5c2b7', concrete: '#a8a39a',
  warmConcrete: '#a09988', trim: '#b4b8b1', bronze: '#595d52', dark: '#495356',
  darkGlass: '#34474a', greenGlass: '#58777a', clear: '#72979b', cool: '#5b747f',
  graphite: '#51565a', smoke: '#454a48',
};

function profile(wall, frame, glass, bay, floor, width, height, depth, columns, rows, extra = {}) {
  return { wall, frame, glass, bay, floor, width, height, depth, columns, rows, ...extra };
}

const masonry = {
  '9': profile('limestone','dark','darkGlass',5.82,4.13,0.85,0.67,0.39,5,1,{ground:true}),
  '11': profile('buff','milk','darkGlass',3.27,4.45,0.67,0.73,0.21,3,4,{brick:true,belt:[4.22,8.91,13.38,17.82]}),
  '13': profile('concrete','dark','darkGlass',3.38,4.17,0.76,0.77,0.54,3,1,{grid:true}),
  '18': profile('warmConcrete','bronze','darkGlass',3.68,3.76,0.64,0.65,0.42,3,2,{grid:true}),
  '24': profile('buff','bronze','darkGlass',3.27,4.12,0.60,0.68,0.20,3,3,{brick:true}),
  '31': profile('limestone','dark','greenGlass',4.11,4.25,0.70,0.66,0.19,3,3,{ground:true,belt:[4.09,8.24,12.57]}),
  '33': profile('limestone','bronze','darkGlass',4.12,4.08,0.70,0.72,0.27,3,3,{giant:true,belt:[2.19,14.26,18.55]}),
  '34': profile('graphite','smoke','darkGlass',2.84,3.85,0.87,0.76,0.24,3,1,{grid:true}),
  '35': profile('#9e907a','#c8c8bd','#516267',3.56,3.96,0.59,0.57,0.16,2,3,{brick:true,floorStart:3.21}),
};
const rotch = profile('trim','trim','clear',1.73,3.44,0.95,0.91,0.045,1,2,{glassWall:true,floorStart:5.47});
const dorrance = profile('trim','trim','cool',1.59,3.88,0.95,0.70,0.10,1,2,{glassWall:true});
const dorranceStone = profile('limestone','bronze','darkGlass',3.43,3.81,0.64,0.68,0.38,2,1,{grid:true});
const building24Low = profile('concrete','dark','greenGlass',5.35,4.03,0.88,0.90,0.32,3,1,
  {grid:true,glassWall:true,lowWing:true});
const compton = profile('graphite','dark','greenGlass',1.77,3.94,0.96,0.80,0.22,1,2,
  {glassWall:true,ledges:true,mullionWidth:0.066});
const comptonBase = profile('concrete','dark','greenGlass',4.33,3.73,0.80,0.83,0.28,4,2,
  {grid:true,glassWall:true});
const atrium = profile('dark','bronze','greenGlass',1.56,3.74,0.94,0.86,0.09,1,2,{glassWall:true});
const blank = profile('concrete','dark','darkGlass',4,3.6,0,0,0,0,0);
const limestonePier = { ...blank, wall: 'limestone' };
// Unioned Sloan Lab floor volumes. The first three source levels traced the same exterior wall.
const sloanSections = [
  [0,20,[-117.6,-99.0,-126.6,-112.4,-188.9,-71.0,-180.0,-57.7,-150.3,-77.1,-149.4,-75.4,-137.6,-80.7,-134.1,-82.1,-136.1,-86.8]],
  [20,21,[-179.9,-65.9,-183.8,-63.4,-180.0,-57.7,-176.1,-60.3]],
  [20,23,[-121.0,-96.8,-117.6,-99.0,-121.5,-104.7,-124.8,-102.5]],
  [20,21,[-137.6,-80.7,-139.8,-85.9,-144.6,-82.9,-147.2,-87.6,-159.8,-79.3,-158.6,-77.5,-161.8,-75.3,-162.7,-76.7,-165.8,-74.6,-164.8,-73.1,-167.1,-71.6,-168.4,-73.5,-171.7,-71.4,-169.2,-67.7,-165.9,-69.8,-164.9,-68.3,-157.5,-73.3,-157.9,-73.8,-156.7,-74.6,-155.9,-73.4,-150.3,-77.1,-149.4,-75.4]],
  [21,22.5,[-149.4,-75.4,-137.6,-80.7,-139.8,-85.9,-144.6,-82.9,-147.2,-87.6,-159.8,-79.3,-158.6,-77.5,-161.8,-75.3,-162.7,-76.7,-165.8,-74.6,-164.8,-73.1,-167.1,-71.6,-164.9,-68.3,-157.5,-73.3,-157.9,-73.8,-156.7,-74.6,-155.9,-73.4,-150.3,-77.1]],
  [22.5,23,[-149.4,-75.4,-137.6,-80.7,-139.8,-85.9,-144.6,-82.9,-147.2,-87.6,-159.8,-79.3,-155.9,-73.4,-150.3,-77.1]],
  [23,24.3,[-151.2,-78.7,-149.4,-75.4,-137.6,-80.7,-139.8,-85.9]],
];

const C = (key) => new THREE.Color(palette[key] ?? key);
const fp = (f,u,y,v = 0) => [f.x + f.tx * u + f.nx * v, y, f.z + f.tz * u + f.nz * v];

function front(acc, f, a, b, low, high, offset, color) {
  if (b - a < 0.005 || high - low < 0.005) return;
  for (const [u,y] of [[a,low],[b,low],[b,high],[a,low],[b,high],[a,high]]) {
    acc.v(...fp(f,u,y,offset), f.nx,0,f.nz,color,(f.offset ?? 0) + u,y);
  }
}

function box(acc, f, u, y, w, h, d, v, color) {
  if (w <= 0 || h <= 0) return;
  const [x, ,z] = fp(f,u,y,v);
  addBox(acc,x,y,z,w,h,d,Math.atan2(-f.tz,f.tx),color);
}

function rectangle(f, a, b, v0, v1) {
  return [[a,v0],[b,v0],[b,v1],[a,v1]].flatMap(([u,v]) => {
    const [x, , z] = fp(f,u,0,v);
    return [x,z];
  });
}

function connect(acc, a,b,c,d, color) {
  acc.tri(...a,...b,...c,color);
  acc.tri(...a,...c,...d,color);
}

function opening(reveal, glazing, trim, f, a,b,y0,y1, s) {
  const d = s.depth, edge = C(s.frame), slip = C(s.wall).multiplyScalar(0.76);
  const p = [[a,y0],[b,y0],[b,y1],[a,y1]];
  for (let j = 0; j < p.length; j++) {
    const [u,y] = p[j], [v,w] = p[(j + 1) % p.length];
    connect(reveal,fp(f,u,y),fp(f,v,w),fp(f,v,w,-d),fp(f,u,y,-d),slip);
  }
  const w = b - a;
  const tone = C(s.glass).lerp(C('#9baba6'),0.13 * (Math.sin(a * 11.42 + y0 * 1.57 + f.z) + 1));
  front(glazing,f,a,b,y0,y1,-d + 0.005,tone);
  front(glazing,f,a,b,y0,y0 + (y1 - y0) * 0.11,-d + 0.012,tone.clone().multiplyScalar(0.83));
  const m = s.mullionWidth ?? (s.glassWall ? 0.032 : 0.049);
  for (let i = 0; i <= s.columns; i++) {
    const u = a + i * w / s.columns;
    front(trim,f,u-m/2,u+m/2,y0,y1,-d+0.028,edge);
  }
  for (let i = 0; i <= s.rows; i++) {
    const y = y0 + (y1-y0) * i / s.rows;
    front(trim,f,a,b,y-m/2,y+m/2,-d+0.039,edge);
  }
  if (!s.glassWall) box(reveal,f,(a+b)/2,y0 + 0.025,w,0.050,0.15,-0.082,C(s.wall).multiplyScalar(1.08));
}

export function facadeOpeningClear(world, part, at, left, right, bottom, top, recess = 0) {
  if (right-left < 0.30 || top-bottom < 0.34) return false;
  const start = at(0,0), along = at(1,0), outward = at(0,1);
  const tx = along[0]-start[0], tz = along[2]-start[2];
  const nx = outward[0]-start[0], nz = outward[2]-start[2];
  const neighbors = new Set();
  const samples = Math.max(2,Math.ceil((right-left)/8));
  for (let i = 0; i <= samples; i++) {
    const u = left + (right-left) * i / samples;
    const [x,,z] = at(u,0.075);
    const [insideX,,insideZ] = at(u,-recess);
    if (recess > 0 && !world.inside(part,insideX,insideZ)) return false;
    for (const neighbor of world.cands(x,z)) neighbors.add(neighbor);
  }
  for (const neighbor of neighbors) {
    if (neighbor === part || neighbor.base >= top + 0.025 || neighbor.top <= bottom - 0.025) continue;
    const [x,,z] = at((left+right)/2,0.022);
    if (world.inside(neighbor,x,z)) return false;
    for (const ring of [neighbor.ring,...neighbor.holes]) {
      for (let i = 0; i < ring.length; i += 2) {
        const j = (i+2)%ring.length;
        const x0 = ring[i]-start[0], z0 = ring[i+1]-start[2];
        const x1 = ring[j]-start[0], z1 = ring[j+1]-start[2];
        const u0 = x0*tx+z0*tz, u1 = x1*tx+z1*tz;
        if (Math.max(u0,u1) < left || Math.min(u0,u1) > right) continue;
        const d0 = x0*nx+z0*nz, d1 = x1*nx+z1*nz;
        if (Math.abs(u1-u0) < 1e-5) {
          if (Math.min(d0,d1) <= 0.075 && Math.max(d0,d1) >= -recess) return false;
          continue;
        }
        const a = Math.min(1,Math.max(0,(left-u0)/(u1-u0)));
        const b = Math.min(1,Math.max(0,(right-u0)/(u1-u0)));
        const da = d0+(d1-d0)*a, db = d0+(d1-d0)*b;
        if (Math.min(da,db) <= 0.075 && Math.max(da,db) >= -recess) return false;
      }
    }
  }
  return true;
}

function piecesFor(ref, source, f) {
  const part = f.part;
  const h = part.wallTop - part.base;
  // The surveyed ground-level parts beneath Building 9's overhang are piers.
  if (ref === '9' && part.inheritedRef && part.base === 0 && part.top === 4.5) return limestonePier;
  if (h < 3.2) return blank;
  if (ref === '7A') return rotch;
  if (ref === '16') {
    if (source.mat === 'glass') return atrium;
    return source.mat === 'brick' || (f.nz > 0.70 && f.L < 19.0) ? dorranceStone : dorrance;
  }
  if (ref === '24' && part.top < 12) return building24Low;
  if (ref === '26') return part.top < 6 ? comptonBase : part.base > 22 ? blank : compton;
  if (ref === '34' && source.mat === 'glass') return atrium;
  if (ref === '18' && part.base > 20) return blank;
  return masonry[ref] ?? blank;
}

function fairchildEntranceFace(parts, f) {
  const {lo, hi, low, high} = f;
  const sill = Math.max(low, fairchildLanding), roof = high - 0.22;
  const frame = C('#404c49'), brace = C('#7c988c');
  const [x, z] = fairchildVestibuleCenter;
  const door = (x - f.x) * f.tx + (z - f.z) * f.tz;
  const nearDoor = Math.abs((x - f.x) * f.nx + (z - f.z) * f.nz) < 1.11;
  const openingY = sill + 2.51;
  front(parts.trim, f, lo, hi, low, sill + 0.12, 0.016, frame);
  front(parts.trim, f, lo, hi, roof, high, 0.016, frame);
  const bays = Math.max(1, Math.round((hi - lo) / 1.3));
  const rows = Math.max(1, Math.round((roof - sill) / 2.6));
  for (let j = 0; j < rows; j++) {
    const base = sill + (roof - sill) * j / rows;
    const top = sill + (roof - sill) * (j + 1) / rows;
    for (let i = 0; i < bays; i++) {
      const a = lo + (hi - lo) * i / bays, b = lo + (hi - lo) * (i + 1) / bays;
      const color = C('#52716e').lerp(C('#a1b2a3'), 0.16 * (1 + Math.sin(i * 2 + j * 4.5 + f.x)));
      if (nearDoor && base < openingY && b > door - 0.84 && a < door + 0.84) {
        front(parts.glass, f, a, Math.min(b, door - 0.84), base, Math.min(top, openingY), -0.045, color);
        front(parts.glass, f, Math.max(a, door + 0.84), b, base, Math.min(top, openingY), -0.045, color);
        front(parts.glass, f, a, b, openingY, top, -0.045, color);
      } else {
        front(parts.glass, f, a, b, base, top, -0.045, color);
        const y0 = i % 2 ? top - 0.05 : base + 0.09, y1 = i % 2 ? base + 0.09 : top - 0.05;
        connect(parts.trim, fp(f, a, y0 - 0.055, -0.01), fp(f, b, y1 - 0.055, -0.01),
          fp(f, b, y1 + 0.055, -0.01), fp(f, a, y0 + 0.055, -0.01), brace);
      }
      const postBase = nearDoor && Math.abs(a - door) < 0.84 ? Math.max(base, openingY) : base;
      front(parts.trim, f, a, a + 0.065, postBase, top, 0.012, frame);
    }
    front(parts.trim, f, lo, hi, top - 0.042, top + 0.042, 0.020, frame);
  }
  front(parts.trim, f, hi - 0.060, hi, nearDoor && Math.abs(hi - door) < 0.84 ? openingY : sill, roof, 0.018, frame);
}

// The court elevation at Sloan Lab starts at the stair tower on the Mass
// Ave corner. Broad windows in that bay follow the landings. Below the
// four rows of paired sashes a strip of glass spans two bays at a time.
function sloanCourt(world, parts, f, s) {
  const { lo, hi, low, high, L } = f;
  const wall = C(s.wall), concrete = C('#a49e91');
  const tower = 4.68, pitch = (L - tower) / 8;
  const strip = (x0, x1, rows, color) => {
    const left = Math.max(x0, lo), right = Math.min(x1, hi);
    if (right <= left) return;
    let bottom = low;
    for (const [y0,y1,n,width,columns,horizontal,depth] of rows) {
      if (y0 < low || y1 > high) continue;
      front(parts.brick,f,left,right,bottom,y0,0,color);
      const step = (x1-x0) / n;
      let edge = left;
      for (let i = 0; i < n; i++) {
        const center = x0 + (i+0.5)*step;
        const a = center - width/2, b = center + width/2;
        if (a < left || b > right || !facadeOpeningClear(world,f.part,(u,v)=>fp(f,u,0,v),a,b,y0,y1,depth)) continue;
        front(parts.brick,f,edge,a,y0,y1,0,color);
        opening(parts.trim,parts.glass,parts.trim,f,a,b,y0,y1,
          { ...s, columns, rows:horizontal, depth, frame:'#cfc9b8', mullionWidth:0.064, glass:'#425259' });
        edge = b;
      }
      front(parts.brick,f,edge,right,y0,y1,0,color);
      bottom = y1;
    }
    front(parts.brick,f,left,right,bottom,high,0,color);
  };
  strip(0,tower,Array.from({ length:5 },(_,i)=>[0.54+i*3.95,3.22+i*3.95,1,tower-0.84,2,1,0.31]),concrete);
  const bays = [[0.30,2.59,4,2*pitch-0.61,6,2,0.24]];
  for (let i=0;i<4;i++) bays.push([3.92+i*3.95,6.31+i*3.95,8,2.16,2,3,0.17]);
  strip(tower,L,bays,wall);
  if (low < 2.73 && high > 2.93 && hi > tower) {
    const start = Math.max(lo,tower);
    box(parts.trim,f,(start+hi)/2,2.79,hi-start,0.18,0.22,0.055,concrete);
  }
}

function facadeFace(world, parts, ref, source, f) {
  if (source.comptonLink) {
    const { lo, hi, low, high, L } = f;
    const frame = C('#969990');
    front(parts.trim, f, lo, hi, low, Math.min(low + .21, high), 0, frame);
    front(parts.trim, f, lo, hi, Math.max(high - .18, low), high, 0, frame);
    if (high - low < .44) return;
    const count = Math.max(1, Math.round(L / 1.13));
    for (let i = 0; i < count; i++) {
      const a = THREE.MathUtils.lerp(lo, hi, i / count), b = THREE.MathUtils.lerp(lo, hi, (i + 1) / count);
      front(parts.glass, f, a, b, low + .21, high - .18, -.017, C(i % 3 === 1 ? '#63736f' : '#526868'));
      front(parts.trim, f, a, Math.min(a + .051, b), low + .19, high - .16, .015, frame);
    }
    front(parts.trim, f, Math.max(lo, hi - .051), hi, low + .19, high - .16, .015, frame);
    return;
  }
  if (ref === '34' && source.mat === 'glass' && source.h < 14 && f.L > 1.9 && f.nz < -0.48 && f.high - f.low > 8) {
    fairchildEntranceFace(parts, f);
    return;
  }
  const s = piecesFor(ref,source,f);
  const wall = s.brick ? parts.brick : parts.masonry;
  const tint = C(s.wall), { lo,hi,low,high,L } = f;
  if (!s.width || L < 1.24) {
    front(wall,f,lo,hi,low,high,0,tint);
    return;
  }
  const count = Math.max(1,Math.round(L / s.bay));
  const step = L / count;
  const ground = low < 0.25 && !!s.ground && f.nz > -0.66;
  const sloan = ref === '35';
  if (sloan && f.x < -175 && f.nx > 0.45 && f.nz > 0.78 && f.L > 28 && f.part.base < 0.1) {
    sloanCourt(world, parts, f, s);
    return;
  }
  const sloanStreetEnd = sloan && f.nx < -0.78 && f.x < -175;
  const foundation = ground && (ref === '9' || ref === '31') ? (ref === '9' ? 0.59 : 0.15) : 0.35;
  const courses = [];

  if (s.giant) {
    const top = f.part.wallTop;
    courses.push([2.38,Math.min(13.71,top-3.95),0.69,3,9],[top-2.87,top-0.92,0.52,3,3]);
  } else if (s.lowWing) {
    courses.push([0.43,Math.min(7.55,f.part.wallTop-0.48),0.86,3,3]);
  } else {
    const first = s.floorStart ?? (ref === '13' && f.part.base > 3.8 ? 4.72 : foundation);
    if (sloan && low < 0.25 && f.nz > -0.75) courses.push([0.38,2.67,0.86,2,2]);
    for (let y = first; y + 1.2 < f.part.wallTop; y += s.floor) {
      if (sloanStreetEnd) break;
      const h = Math.min(s.floor * s.height, f.part.wallTop - y - 0.34);
      const from = y + Math.max(0.10,(s.floor-h)*0.28);
      if (h > 0.52 && from + h < f.part.wallTop - 0.20) {
        courses.push([from,from + h, y < 1 && ground ? 0.77 : s.width,s.columns,s.rows]);
      }
    }
  }

  let cursorY = low;
  for (const [start,end,fill,cols,rows] of courses) {
    const roomStart = Math.max(low+0.085,cursorY+0.065), roomEnd = high-0.085;
    const middle = (start+end)/2, height = end-start;
    if (middle < roomStart || middle > roomEnd || height > roomEnd-roomStart) continue;
    const from = Math.min(Math.max(start,roomStart),roomEnd-height), to = from+height;
    front(wall,f,lo,hi,cursorY,from,0,tint);
    let cursorX = lo;
    for (let i = 0; i < count; i++) {
      const center = (i+0.5) * step;
      const margin = s.glassWall ? 0.034 : 0.065;
      const width = Math.min(step*fill,step-2*margin);
      const a = center-width/2, b = center+width/2;
      if (a < lo+margin-1e-5 || b > hi-margin+1e-5 ||
          !facadeOpeningClear(world,f.part,(u,v)=>fp(f,u,0,v),a,b,from,to,s.depth)) continue;
      front(wall,f,cursorX,a,from,to,0,tint);
      opening(parts.trim,parts.glass,parts.trim,f,a,b,from,to,{...s,columns:cols,rows});
      cursorX = b;
    }
    front(wall,f,cursorX,hi,from,to,0,tint);
    cursorY = to;
    if (s.ledges || s.grid) {
      const y = to + (s.ledges ? 0.13 : 0.08);
      if (y + 0.07 < high) box(parts.trim,f,(lo+hi)/2,y,hi-lo,s.ledges ? 0.093 : 0.26,s.ledges ? 0.29 : 0.20,0.075,C(s.ledges ? 'trim' : s.wall));
    }
  }
  front(wall,f,lo,hi,cursorY,high,0,tint);
  for (const y of s.belt ?? []) if (y > low && y + 0.11 < high) {
    box(parts.trim,f,(lo+hi)/2,y,hi-lo,0.13,0.16,0.062,C(s.wall).multiplyScalar(1.14));
  }
  if (s.giant && low <= 2.4 && high >= Math.min(13.71,f.part.wallTop-3.95)) {
    const capital = Math.min(13.71,f.part.wallTop-3.95);
    for (let i = 1; i < count; i++) {
      const u = i * step;
      if (u <= lo + 0.25 || u >= hi - 0.25) continue;
      box(parts.trim,f,u,(2.42+capital)/2,0.46,capital-2.42,0.44,0.10,C('limestone'));
    }
    box(parts.trim,f,(lo+hi)/2,capital+0.12,hi-lo,0.19,0.28,0.09,C('limestone'));
  }
  if (s.grid) {
    const bottom = low + (f.part.base > 0.40 && low === f.part.base ? 0.012 : 0);
    const top = high - (high === f.part.top ? 0.012 : 0);
    for (let i = 0; i <= count; i++) {
      const u = i * step;
      const w = Math.min(0.45,step*0.15);
      if (u - w/2 < lo || u + w/2 > hi) continue;
      box(parts.trim,f,u,(bottom+top)/2,w,top-bottom,0.18,0.07,C(s.wall).multiplyScalar(1.07));
    }
  }
}

function addVolume(world,ring,top,name) {
  const x = ring.filter((_,i) => i % 2 === 0), z = ring.filter((_,i) => i % 2 !== 0);
  world.addBuilding({
    i:-1,ring,holes:[],minx:Math.min(...x),maxx:Math.max(...x),minz:Math.min(...z),maxz:Math.max(...z),
    cx:x.reduce((a,b)=>a+b,0)/x.length,cz:z.reduce((a,b)=>a+b,0)/z.length,name,ref:'',kind:'',
    base:0,top,wallTop:top,roof:'flat',rh:0,area:1,part:true,
  });
}

function frame(ax,az,bx,bz) {
  const L = Math.hypot(bx-ax,bz-az), tx=(bx-ax)/L, tz=(bz-az)/L;
  return {x:ax,z:az,tx,tz,nx:-tz,nz:tx,L,offset:0};
}

function specialDetails(world, ref, buildingParts, geom) {
  if (ref === '7A') {
    const f = frame(-93.9,-0.9,-79.9,30.4);
    const y = buildingParts[0].base;
    for (const u of [1.28,6.89,12.50,18.11,23.73,29.32,33.0]) {
      box(geom.trim,f,u,y/2,0.32,y,0.37,-0.12,C('#9e9e93'));
      box(geom.trim,f,u,0.26,0.54,0.52,0.59,-0.12,C('#8a8a7e'));
      const a=fp(f,u-0.17,0,-0.12),b=fp(f,u+0.17,0,-0.12);
      world.addRail(a[0],a[2],b[0],b[2],0,y,0.37);
    }
  } else if (ref === '9') {
    const f = frame(-131.8,-17.4,-123.7,-2.2);
    for (const [out, top] of [[4.05,0.19],[3.58,0.38],[3.09,0.57]]) {
      const ring=rectangle(f,0.47,16.55,-0.13,out);
      addFlatPoly(geom.trim,ring,null,top,C('#918c7c'));
      addWalls(geom.trim,ring,Math.max(0,top-0.19),top,C('#6b6960'),1);
      addVolume(world,ring,top,'Samuel Tak Lee entrance stair');
    }
    for (const u of [2.35,8.64,14.79]) {
      for (const [out,y] of [[3.75,0.18],[1.10,0.57]]) box(geom.trim,f,u,y+0.49,0.052,0.98,0.052,out,C('#626966'));
      const a=fp(f,u,1.55,1.10), b=fp(f,u,1.16,3.75);
      connect(geom.trim,[a[0]-0.025,a[1]-0.025,a[2]],[b[0]-0.025,b[1]-0.025,b[2]],
        [b[0]+0.025,b[1]+0.025,b[2]],[a[0]+0.025,a[1]+0.025,a[2]],C('#646d69'));
    }
  } else if (ref === '13') {
    const f = frame(15.5,-72.9,-89.2,-26.0);
    const base = buildingParts.find((p)=>p.base > 4)?.base ?? 4.5;
    for (let u = 1.72; u < f.L-1.1; u += 5.15) {
      box(geom.trim,f,u,base/2,0.50,base,0.63,-0.30,C('#98978a'));
      const a=fp(f,u-0.24,0,-0.30),b=fp(f,u+0.24,0,-0.30);
      world.addRail(a[0],a[2],b[0],b[2],0,base,0.56);
    }
    box(geom.trim,f,f.L/2,base+0.14,f.L,0.27,0.60,0.03,C('#a7a69b'));
  }
}

function mesh(root, acc, name, material) {
  if (acc.empty) return;
  const item = new THREE.Mesh(acc.geometry(),material);
  item.name=name;
  item.castShadow=item.receiveShadow=true;
  root.add(item);
}

export function prepareCentralFacadeDetails(data) {
  for (const b of data.B) if (!b.ref && b.n?.startsWith('7A ')) b.ref = '7A';
  prepareMitNanoExterior(data);
  prepareFairchildEntrance(data);
  const sloan = data.B.find((b) => b.ref === '35');
  if (sloan && !sloan.sloanSection) {
    data.B = data.B.filter((b) => b.ref !== '35');
    for (const [m,h,p] of sloanSections) {
      data.B.push({ ...sloan,m,h,p,mat:m >= 20 && h >= 22 ? 'metal' : 'brick',part:1,sloanSection:true });
    }
  }
}

export function buildCentralFacadeDetails(world) {
  const materials = {
    masonry:new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.87}),
    brick:campusBrickMaterial(),
    trim:new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.76,side:THREE.DoubleSide}),
    glass:new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.39,metalness:0.14}),
    roof:new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.94,map:world.groundTex?.roof?.map ?? null}),
  };
  const root = new THREE.Group();
  root.name = 'Central campus photographed façade details';
  world.group.add(root);
  for (const ref of CENTRAL_FACADE_DETAILS_REFS) {
    const parts = world.byRef.get(ref)?.parts.filter((p)=>p.i >= 0 && !p.hidden);
    if (!parts?.length) continue;
    const building = new THREE.Group();
    building.name=world.byRef.get(ref).name || 'Building ' + ref;
    root.add(building);
    if (ref === '12') {
      buildMitNanoExterior(world, building, parts);
      continue;
    }
    const acc={masonry:new Acc(),brick:new Acc(true),trim:new Acc(),glass:new Acc(),roof:new Acc(true,world.groundTex?.roof?.size ?? 12)};
    for (const f of exposedFaces(world,parts,ref)) facadeFace(world,acc,ref,world.data.B[f.part.i],f);
    for (const b of parts) {
      if (b.top < 0.25) continue;
      const source = world.data.B[b.i];
      const tint = C(source.rc ?? (ref === '7A' ? '#626e70' : '#c2beb3'));
      addFlatPoly(acc.roof,b.ring,b.holes,b.top,tint);
      if (b.base > 0.40) addFlatPoly(acc.roof,b.ring,b.holes,b.base,C('#94968d'),false);
      // Sloan's upper courses continue along the same face as the main volume.
      const sloanTier = ref === '35' && b.covered;
      if (!sloanTier && b.top - b.base > 6 && b.ring.length < 28 && b.area > 75) {
        const rim=offsetRing(b.ring,-0.16);
        addFlatPoly(acc.roof,b.ring,[rim],b.top+0.14,tint);
        addWalls(acc.trim,b.ring,b.top,b.top+0.14,tint,1);
      }
    }
    specialDetails(world,ref,parts,acc);
    if (ref === '34') drawFairchildVestibule(world, building, acc.trim);
    for (const [key,list] of Object.entries(acc)) mesh(building,list,ref + ' ' + key,materials[key]);
  }
  return root;
}
