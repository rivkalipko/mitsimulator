import * as THREE from 'three';
import { Acc, addBox, addFlatPoly, addWalls, hash1, offsetRing, pip } from './world.js';
import { campusBrickMaterial, exposedFaces, mountWindowFrame, openingFitsFace } from './west-campus-buildings.js';
import { WEST_SITE_REFS, buildWestSiteDetails, prepareWestSiteDetails } from './west-site-details.js';
import { buildWestStreetFacades, prepareWestStreetFacades } from './west-street-facades.js';
import { MEMORIAL_SHADE_REF, buildWestRiverWalk, prepareWestRiverWalk } from './west-river-walk.js';
import {
  graduateEastTower, graduateEastPenthouse, graduateWestTower, graduateWestPenthouse,
  sidneyPacific, theaterArts,
} from './west-survey-geometry.js';

const SURVEY_REFS = ['W41', 'W61', 'W87', 'W88', 'NW86', 'W97'];
export const WEST_BUILDING_AUDIT_REFS = [...SURVEY_REFS, ...WEST_SITE_REFS, 'W8', 'W11', MEMORIAL_SHADE_REF];
const C = (hex) => new THREE.Color(hex);
const red = C('#8f5448'), metRed = C('#8e5041');
const graphite = C('#424b4e'), silver = C('#bfc3bd'), pavingTone = C('#adaba0');
const graduateU = [0.834, -0.552];
const theaterRaisedRoof = theaterArts.find(({ y }) => y === 10);

function part(p, h, m, model, o) {
  return { p, h, m, part: 1, ref: model.ref, n: model.n, k: model.k, o };
}

function fitTheaterRoofJoint(ring) {
  const [ax, az, bx, bz] = theaterRaisedRoof.p.slice(4);
  const length = Math.hypot(bx - ax, bz - az);
  const nx = (bz - az) / length, nz = (ax - bx) / length;
  const joined = ring.slice();
  for (let i = 0; i < joined.length; i += 2) {
    const offset = (joined[i] - ax) * nx + (joined[i + 1] - az) * nz;
    if (Math.abs(offset) >= 0.02) continue;
    // Overlap the closed joint by 1 cm to absorb separate survey rounding.
    joined[i] += (0.01 - offset) * nx;
    joined[i + 1] += (0.01 - offset) * nz;
  }
  return joined;
}

export function prepareWestBuildingAudit(data) {
  prepareWestSiteDetails(data);
  prepareWestStreetFacades(data);
  prepareWestRiverWalk(data);
  const rows = data.B;
  const additions = [];
  for (const [ref, tower, penthouse, mainTop, towerTop, penthouseTop] of [
    ['W87', graduateEastTower, graduateEastPenthouse, 16.55, 30.88, 34.50],
    ['W88', graduateWestTower, graduateWestPenthouse, 17.85, 30.50, 34.45],
  ]) {
    const b = rows.find((item) => item.ref === ref);
    if (!b || b.part) continue;
    b.h = mainTop;
    b.part = 1;
    b.n = ref + ' Graduate Junction';
    additions.push(part(tower, towerTop, mainTop, b), part(penthouse, penthouseTop, towerTop, b));
  }
  // The small Simmons east canopy hangs from the soffit of the adjacent upper bay.
  // Its surveyed rear edge only touched that bay along a line in the map export.
  const simmonsCanopy = rows.find(b => b.k === 'roof' && b.p[0] === -716.7 && b.p[1] === 248.4);
  if (simmonsCanopy && !simmonsCanopy.part) {
    simmonsCanopy.part = 1;
    simmonsCanopy.ref = 'W79';
    simmonsCanopy.h = 3.25;
    for (const i of [0, 2, 8]) {
      simmonsCanopy.p[i] -= 0.18 * 0.835;
      simmonsCanopy.p[i + 1] += 0.18 * 0.55;
    }
  }
  for (const [ref, source] of [['NW86',sidneyPacific],['W97',theaterArts]]) {
    const i = rows.findIndex((item) => item.ref === ref);
    if (i < 0 || rows[i].part) continue;
    const old = rows[i];
    let first = true;
    for (const t of source) {
      if (t.a < 16) continue;
      const theaterBlock = ref === 'W97' && t.a < 120;
      // The Sidney Pacific wall bases come from the vertical faces of the municipal model.
      let base = t.m ?? 0;
      if (theaterBlock) {
        let supportX = 0, supportZ = 0;
        for (let j = 0; j < t.p.length; j += 2) {
          supportX += t.p[j];
          supportZ += t.p[j + 1];
        }
        const corners = t.p.length / 2;
        base = Math.max(0,...source.filter((roof) => roof.a >= 120 && roof.y < t.y - 0.5
          && pip(supportX / corners, supportZ / corners, roof.p)).map((roof) => roof.y)) || 6.86;
      }
      if (t.y < base + 0.51) continue;
      const ring = theaterBlock && base < theaterRaisedRoof.y ? fitTheaterRoofJoint(t.p) : t.p;
      const b = part(ring, t.y, base, old, t.o);
      if (first) rows[i] = b;
      else additions.push(b);
      first = false;
    }
  }
  for (const b of rows) {
    if (b.ref && b.ref !== 'W41') continue;
    const [x, z] = b.p;
    if (!b.part || b.c !== '#9b655b' || x < -395 || x > -242 || z < -79 || z > 33) continue;
    b.ref = 'W41';
    b.n = 'W41 Metropolitan Warehouse';
    if (b.h < 6) {
      b.m = 3.36;
      b.h = 5.00;
    } else if (b.h > 22) b.h = 24.8;
    else b.h = 20.2;
  }
  rows.push(...additions);
}

function panel(acc, f, a, b, y0, y1, depth, color) {
  if (b - a <= 0.005 || y1 - y0 <= 0.005) return;
  const P = [
    [a,y0], [b,y0], [b,y1], [a,y0], [b,y1], [a,y1],
  ];
  for (const [u,y] of P) {
    acc.v(f.x + f.tx * u + f.nx * depth, y, f.z + f.tz * u + f.nz * depth,
      f.nx, 0, f.nz, color, f.offset + u, y);
  }
}

function faceBox(acc, f, u, y, w, h, depth, centerDepth, color) {
  addBox(acc, f.x + f.tx * u + f.nx * centerDepth, y, f.z + f.tz * u + f.nz * centerDepth,
    w, h, depth, Math.atan2(-f.tz, f.tx), color);
}

function sash(f, trim, glass, a, b, y0, y1, depth, seed, horizontal = 1, vertical = 1, frame = graphite) {
  if (!openingFitsFace(f, a, b, y0, y1, 0.055)) return;
  const shade = hash1(seed + a * 5.9 + y0 * 11.4);
  const blue = C('#495d63').lerp(C('#8d9990'), 0.61 * shade);
  mountWindowFrame(trim, f, a - 0.05, b + 0.05, y0 - 0.052, y1 + 0.052, depth, frame);
  panel(glass, f, a + 0.04, b - 0.04, y0 + 0.04, y1 - 0.04, depth + 0.007, blue);
  for (let j = 1; j < horizontal; j++) {
    const x = THREE.MathUtils.lerp(a,b,j/horizontal);
    panel(trim, f, x-0.024,x+0.024,y0,y1,depth+0.021,frame);
  }
  for (let j = 1; j < vertical; j++) {
    const y = THREE.MathUtils.lerp(y0,y1,j/vertical);
    panel(trim, f, a,b,y-0.028,y+0.028,depth+0.021,frame);
  }
}

function curtain(f, trim, glass, a, b, y0, y1, depth = 0.035) {
  a = Math.max(a, f.lo + 0.06);
  b = Math.min(b, f.hi - 0.06);
  y0 = Math.max(y0, f.low + 0.06);
  y1 = Math.min(y1, f.high - 0.06);
  if (!openingFitsFace(f, a, b, y0, y1, 0.05)) return;
  const bays = Math.max(1, Math.round((b-a) / 1.37));
  const levels = Math.max(1, Math.round((y1-y0) / 3.1));
  const dark = C('#5c6d71');
  mountWindowFrame(trim, f, a, b, y0, y1, depth, dark);
  for (let i = 0; i < bays; i++) {
    const x0 = a+i*(b-a)/bays, x1 = a+(i+1)*(b-a)/bays;
    for (let j = 0; j < levels; j++) {
      const low = y0+j*(y1-y0)/levels, high = y0+(j+1)*(y1-y0)/levels;
      sash(f, trim, glass, x0+0.08, x1-0.08, low+0.14, high-0.14, depth+0.022, i+9*j, 1, 1, C('#747e7e'));
    }
  }
}

function windows(f, trim, glass, rows, width, horizontal, vertical, seed, frame = graphite) {
  const bays = Math.max(1, Math.round(f.L / width));
  const bay = f.L / bays;
  for (let k = 0; k < bays; k++) {
    const u = (k + 0.5) * bay;
    for (const [y0,y1,fraction] of rows) {
      const w = bay * fraction;
      if (y0 < f.low + 0.08 || y1 > f.high - 0.08 || u - w/2 < f.lo + 0.09 || u + w/2 > f.hi - 0.09) continue;
      sash(f, trim, glass, u - w/2, u + w/2, y0, y1, 0.044, seed + k, horizontal, vertical, frame);
    }
  }
}

function graduateFacade(f, brick, solid, trim, glass, ref, primaryTop) {
  const top = f.high, bottom = f.low;
  const align = Math.abs(f.tx * graduateU[0] + f.tz * graduateU[1]);
  const u = (f.x + (f.lo+f.hi)*0.5*f.tx) * graduateU[0] + (f.z + (f.lo+f.hi)*0.5*f.tz) * graduateU[1];
  const shaft = f.part.base > 1 && f.part.top < 33;
  const equipment = f.part.base > 26;
  if (equipment) {
    panel(solid,f,f.lo,f.hi,bottom,top,0,C('#adb3ad'));
    const posts = Math.max(1,Math.round((f.hi-f.lo)/0.60));
    for (let j=0;j<posts;j++) {
      const t=f.lo+(j+0.5)*(f.hi-f.lo)/posts;
      faceBox(trim,f,t,(bottom+top)/2,0.032,top-bottom,0.034,0.02,C('#b9bbb2'));
    }
    return;
  }
  if (shaft) {
    panel(solid, f, f.lo, f.hi, bottom, top, 0, C('#b7bbb4'));
    if (align < 0.72 && f.L < 12) {
      curtain(f, trim, glass, f.lo + 0.12, f.hi - 0.12, bottom + 0.08, top - 0.31, 0.023);
      return;
    }
    const rows = [];
    for (let y=primaryTop+0.57;y+2.15<f.part.top;y+=2.87) rows.push([y,y+1.60,0.58]);
    const bays=Math.max(1,Math.round(f.L/2.62));
    const bay=f.L/bays;
    for (let j=0;j<bays;j++) {
      const center=(j+0.5)*f.L/bays;
      if (center-bay*.36<f.lo || center+bay*.36>f.hi) continue;
      for(const [y,high] of rows){
        if(y<bottom+.06 || high>top-.10) continue;
        const a=center-bay*.29,b=center+bay*.29;
        sash(f,trim,glass,a,b,y,high,.051,u+j,1,2,graphite);
        faceBox(solid,f,a-.11,(y+high)/2,.19,high-y+.19,.18,.085,silver);
        faceBox(solid,f,b+.11,(y+high)/2,.19,high-y+.19,.18,.085,silver);
        faceBox(solid,f,center,y-.06,b-a+.38,.12,.171,.093,C('#a6afaa'));
      }
    }
    return;
  }
  const tone=red.clone().multiplyScalar(0.91+0.15*hash1(u));
  panel(brick,f,f.lo,f.hi,bottom,top,0,tone);
  if (f.L < 1.75) return;
  const end = align < 0.62;
  if (bottom < 0.10 && f.L > 5.1) {
    const glassEnd = end || (ref === 'W87' && f.nx > 0.49 && f.nz > 0.58);
    const gHigh = Math.min(top-0.10,3.76);
    if (glassEnd && gHigh > 0.5) {
      const a=f.lo+(end?0.68:1.14),b=Math.min(f.hi-0.66,end?f.hi-0.74:f.lo+11.5);
      if (b>a+0.8) curtain(f,trim,glass,a,b,0.13,gHigh);
    }
  }
  if (end && f.L < 5.3) return;
  const datum = f.part.top / 6;
  const width = end ? 3.58 : 2.85;
  const bands = Math.max(1,Math.round(f.L/width));
  const step = f.L/bands;
  for (let k=0;k<bands;k++) {
    const uMid=(k+0.51)*step;
    if (uMid-step*0.31 < f.lo || uMid+step*0.31 > f.hi) continue;
    const vColor=tone.clone().multiplyScalar(0.82+0.24*hash1(k*7.8+u));
    panel(brick,f,uMid-step*.36,uMid+step*.33,bottom+0.015,top-0.035,0.019,vColor);
    for(const [start,end] of [[1,2],[3,5]]){
      const lower=start*datum+0.43,upper=end*datum+2.18;
      panel(trim,f,uMid-step*.219,uMid+step*.24,Math.max(lower,bottom+0.04),Math.min(upper,top-.14),.031,C('#655d55'));
    }
    for (let i=1;i<6;i++) {
      const a=uMid-step*.20,b=uMid+step*.22, y=i*datum+0.53;
      if (y>bottom+0.10 && y+1.65<top-0.17) sash(f,trim,glass,a,b,y,y+1.65,0.047,u+k,1,2);
    }
  }
  for (const y of [datum+.13,datum*3+.18]) {
    if (y>bottom && y<top-0.18) panel(brick,f,f.lo,f.hi,y,y+0.26,0.031,tone);
  }
}

function metropolitanFacade(f, brick, trim, glass, names) {
  const bottom=f.low,top=f.high;
  if (f.part.base > 3) return;
  const along=Math.abs(f.tx*graduateU[0]+f.tz*graduateU[1]);
  const mid=(f.lo+f.hi)/2;
  const x=f.x+mid*f.tx,z=f.z+mid*f.tz;
  const isTower=f.part.top>23;
  const facesVassar=f.nx>0.38 && f.nz>0.65;
  const longMassAve=along<0.47 && f.nx>0.60 && x>-271;
  const shade=metRed.clone().multiplyScalar(0.93+0.11*hash1(f.x));
  panel(brick,f,f.lo,f.hi,bottom,top,0,shade);
  if (f.L<1.2) return;
  const glassWidth = facesVassar && !isTower && f.hi-f.lo>19 ? Math.min(12.5,(f.hi-f.lo)*0.56) : 0;
  const crown=f.part.top-0.65;
  if (top>crown && f.hi-f.lo>1.3) {
    if(glassWidth){
      faceBox(brick,f,f.lo+.8,crown-.05,1.6,.31,.29,.12,shade);
      const glassEnd=f.lo+1.6+glassWidth;
      faceBox(brick,f,(glassEnd+f.hi)/2,crown-.05,f.hi-glassEnd,.31,.29,.12,shade);
    }else faceBox(brick,f,mid,crown-0.05,f.hi-f.lo,0.31,0.29,0.12,shade);
    const count=Math.max(1,Math.floor((f.hi-f.lo)/1.18));
    for (let k=0;k<count;k++) {
      const a=f.lo+(k+0.5)*(f.hi-f.lo)/count;
      if(glassWidth && a>f.lo+1.6 && a<f.lo+1.6+glassWidth) continue;
      faceBox(brick,f,a,crown-0.83,0.26,1.10,0.32,0.14,shade.clone().multiplyScalar(0.81));
      faceBox(brick,f,a,top+0.26,0.64,0.52,0.43,0.05,shade);
    }
  }
  if (glassWidth) {
    const a=f.lo+1.6,b=a+glassWidth;
    curtain(f,trim,glass,a,b,0.16,top-0.39,0.084);
    for (let y=4.0;y<top-2;y+=4) faceBox(trim,f,(a+b)/2,y,b-a,0.14,0.43,0.14,silver);
  }
  const bays=Math.max(1,Math.round(f.L/(isTower?3.7:2.65)));
  for (let i=0;i<bays;i++) {
    const u=(i+.5)*f.L/bays;
    if (u<f.lo+0.42 || u>f.hi-0.36 || (glassWidth && u<f.lo+glassWidth+2.1 && u>f.lo+1.05)) continue;
    const unit = longMassAve || facesVassar ? (i%3===1 ? 1.12 : 0.65) : (i%4===2 ? 0.98 : 0.47);
    for (const y of [2.15,5.9,9.76,13.1,16.45,19.05,21.35]) {
      const high=y+(unit>0.85?1.24:0.92);
      if (y>bottom+0.12 && high<top-1.16) sash(f,trim,glass,u-unit/2,u+unit/2,y,high,0.042,z+i,unit>0.85?1:2,1,C('#59524e'));
    }
  }
  if (longMassAve && f.L>17 && bottom<0.2) names.push(f);
}

function label(group, f, text, y, width, height) {
  if(width<1)return;
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=96;
  const ctx=canvas.getContext('2d');
  ctx.font='900 77px Arial, sans-serif';
  const scale=960/Math.max(1,ctx.measureText(text).width);
  ctx.scale(scale,1);
  ctx.fillStyle='#e1d6bf';
  ctx.fillText(text,32/scale,78);
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(width,height),new THREE.MeshStandardMaterial({map,transparent:true,alphaTest:0.44}));
  const u=(f.lo+f.hi)/2;
  mesh.position.set(f.x+u*f.tx+0.107*f.nx,y,f.z+u*f.tz+0.107*f.nz);
  mesh.rotation.y=Math.atan2(f.nx,f.nz);
  group.add(mesh);
}

function macGregor(f, brick, solid, trim, glass) {
  const y0=f.low,y1=f.high,len=f.hi-f.lo;
  const brickTone=C('#744a3d').multiplyScalar(.94+.12*hash1(f.x));
  const spandrel=C('#d2cbba');
  panel(brick,f,f.lo,f.hi,y0,y1,0,brickTone);
  if(len<1.25)return;
  if(f.part.top<6){
    if(y0<0.18 && len>3.6) curtain(f,trim,glass,f.lo+.2,f.hi-.2,.48,Math.min(y1-.17,3.28));
    return;
  }
  const tower=f.part.top>35;
  const length=f.L;
  if(tower && (length<1.9 || length>11.7 && f.nz>.65)) return;
  const light=tower && Math.abs(f.nz)<.69;
  const pitch=tower?2.78:2.91;
  let y=tower?4.86:1.62;
  for(;y+1.69<f.part.top-.34;y+=pitch){
    if(y<y0+.11 || y+1.65>y1-.12) continue;
    const inset=length>7.1 ? .35:.18;
    const a=f.lo+inset,b=f.hi-inset;
    if(b-a<1.23) continue;
    const base=light ? spandrel : C('#a9a18c');
    panel(solid,f,a,b,y-.25,y+.04,.048,base);
    const count = Math.max(1,Math.round((b-a)/(light?1.76:2.3)));
    for(let j=0;j<count;j++){
      const u=a+j*(b-a)/count,v=a+(j+1)*(b-a)/count;
      sash(f,trim,glass,u+.073,v-.074,y+.06,y+1.41,.058,f.x+j,1,1,C('#3c4445'));
    }
    if(light) panel(solid,f,a,b,y+1.47,y+1.72,.044,spandrel);
  }
}

function westOther(f, brick, solid, trim, glass, sidney) {
  const top=f.high,bottom=f.low;
  const tone = sidney ? C('#9a6453') : C('#535456');
  panel(brick,f,f.lo,f.hi,bottom,top,0,tone.clone().multiplyScalar(0.87+0.18*hash1(f.x)));
  if (f.part.base>3 || f.L<1.8) return;
  if (sidney) {
    const rows=[];
    for(let low=1.05;low+1.66<top-0.25;low+=3.16) rows.push([low,low+1.58,0.55]);
    windows(f,trim,glass,rows,3.01,1,2,f.x,silver);
    return;
  }
  if (f.L>15 && f.nx>0.52 && f.nz>0.42 && bottom<0.12) {
    if(f.part.top<8){
      const a=f.lo+1.2,b=Math.min(f.hi-0.8,a+7.2),bronze=C('#b58c42');
      curtain(f,trim,glass,a,b,.17,top-.26,.134);
      for(const u of [a-.04,b+.04]) faceBox(trim,f,u,top*.51,.24,top*1.02,.98,.35,bronze);
      faceBox(trim,f,(a+b)/2,top+.11,b-a+.44,.32,.98,.35,bronze);
      faceBox(trim,f,(a+b)/2,top*.61,b-a,.10,.107,.28,graphite);
    } else {
      const rows=[[1.10,2.45,.53],[3.4,5.0,.54]];
      windows(f,trim,glass,rows,4.46,1,2,f.z,C('#876935'));
      for(let u=f.lo+1.1;u<f.hi-1.1;u+=4.8) faceBox(trim,f,u,2.88,.18,5.75,.15,.08,C('#a98045'));
    }
    return;
  }
  const w=f.hi-f.lo;
  if (w>10 && bottom<0.15) {
    panel(solid,f,f.lo,f.hi,0.15,Math.min(top,0.81),0.020,pavingTone);
    windows(f,trim,glass,[[1.41,3.75,0.54]],3.8,2,2,f.z);
  }
}

function makeMesh(group, acc, name, options = {}, custom = null, cast = true) {
  if (acc.empty) return;
  const mesh=new THREE.Mesh(acc.geometry(),custom??new THREE.MeshStandardMaterial({vertexColors:true,...options}));
  mesh.name=name;
  mesh.castShadow=cast;mesh.receiveShadow=true;
  group.add(mesh);
}

function solarArray(acc, cx, cz, y, columns, rows, horizontal=2.05, uAxis=graduateU, onRoof=()=>true) {
  const [ux,uz]=uAxis, vx=-uz,vz=ux;
  const angle=Math.atan2(-uz,ux);
  for (let i=0;i<columns;i++) for(let j=0;j<rows;j++){
    const u=(i-(columns-1)/2)*horizontal,d=(j-(rows-1)/2)*1.29;
    const x=cx+u*ux+d*vx, z=cz+u*uz+d*vz;
    if(!onRoof(x,z,horizontal,ux,uz))continue;
    addBox(acc,x,y+0.12,z,horizontal-0.12,0.075,1.03,angle,C('#3b5058').multiplyScalar(.92+.11*hash1(i+j*9)));
    addBox(acc,x,y+0.065,z,horizontal-0.05,0.070,1.08,angle,silver);
  }
}

function strattonPanels(world, trim) {
  const parts=world.byRef.get('W20')?.parts;
  const roof=parts?.find((p)=>p.base>18 && p.top<22 && p.area>700);
  if(!roof)return;
  solarArray(trim,roof.cx,roof.cz,roof.top+.16,36,27,1.88,[.915,-.404],(x,z,w,ux,uz)=>{
    for(const u of [-w/2,w/2]) for(const v of [-.60,.60]){
      if(!world.inside(roof,x+ux*u-uz*v,z+uz*u+ux*v))return false;
    }
    return !parts.some((p)=>p.base>=roof.top-.04 && p.top>roof.top+.35
      && x>=p.minx-1.35 && x<=p.maxx+1.35 && z>=p.minz-1.35 && z<=p.maxz+1.35);
  });
}

function graduatePlaza(world, ground, solid) {
  const plaza=[-951.83,381.33,-927.74,369.70,-915.73,387.08,-939.95,405.61,-945.86,396.35];
  addFlatPoly(ground,plaza,null,0.072,C('#b7b4a8'));
  const lawn=[-942.48,382.09,-932.75,376.30,-922.94,387.34,-933.62,393.38];
  addFlatPoly(ground,lawn,null,0.18,C('#78845f'));
  addWalls(solid,lawn,0.07,0.18,C('#8d8c7d'),1);
  const rotation=Math.atan2(-graduateU[1],graduateU[0]);
  for (const [x,z,len] of [[-940.4,384.3,2.35],[-936.3,389.6,2.4],[-930.7,394.5,2.4],[-925.8,390.0,2.2]]) {
    addBox(solid,x,0.41,z,len,0.16,0.48,rotation,C('#725c46'));
    for (const k of [-.36,.36]) addBox(solid,x+k*len*graduateU[0],0.225,z+k*len*graduateU[1],0.11,0.31,0.40,rotation,graphite);
  }
}

function portico(world, ring, brick, solid) {
  const a=[-263.83,-76.02], b=[-245.25,-60.31];
  const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
  const f={x:a[0],z:a[1],tx:dx/len,tz:dz/len,nx:dz/len,nz:-dx/len,offset:0};
  for (let i=0;i<=4;i++) {
    const u=(i+.09)*len/4.2;
    faceBox(brick,f,u,2.30,0.67,4.60,0.68,0,metRed);
    world.addRail(f.x+f.tx*(u-0.28),f.z+f.tz*(u-0.28),f.x+f.tx*(u+0.28),f.z+f.tz*(u+0.28),0,4.6,0.65);
    if (i===4) continue;
    const start=u+0.34,end=u+len/4.2-0.37;
    for(let k=0;k<16;k++){
      const l0=start+(end-start)*k/16,l1=start+(end-start)*(k+1)/16;
      const cut=2.22+1.24*Math.sin(Math.PI*(k+0.5)/16);
      faceBox(brick,f,(l0+l1)/2,(cut+4.60)/2,l1-l0+0.009,4.60-cut,0.59,0,metRed);
    }
  }
  addFlatPoly(solid,ring,null,5.0,C('#787d7a'));
  addFlatPoly(solid,ring,null,3.36,C('#b0a18f'),false);
  addWalls(brick,ring,3.36,5.0,metRed,1,0,1,1);
}

export function buildWestBuildingAudit(world) {
  const group=new THREE.Group();group.name='West campus photo and survey models';world.group.add(group);
  const brick=new Acc(true),solid=new Acc(),trim=new Acc(),glass=new Acc();
  const roofs=new Acc(true,world.groundTex.roof.size),surfaces=new Acc(true,3.3);
  const names=[];
  for(const ref of SURVEY_REFS){
    const parts=world.byRef.get(ref)?.parts;
    if(!parts?.length) continue;
    const graduate=ref==='W87'||ref==='W88';
    const primaryTop=ref==='W87'?16.55:17.85;
    for(const f of exposedFaces(world,parts,ref)){
      if(graduate) graduateFacade(f,brick,solid,trim,glass,ref,primaryTop);
      else if(ref==='W41') metropolitanFacade(f,brick,trim,glass,names);
      else if(ref==='W61') macGregor(f,brick,solid,trim,glass);
      else westOther(f,brick,solid,trim,glass,ref==='NW86');
    }
    for(const p of parts){
      if(ref==='W41'&&p.base>3){portico(world,p.ring,brick,solid);continue;}
      if(ref==='W41') addWalls(brick,offsetRing(p.ring,-.045),p.base,p.top,metRed,1,0,1,1);
      const planted=graduate&&p.base===0;
      addFlatPoly(roofs,p.ring,p.holes,p.top,planted?C('#a19b88'):C('#c2c0b6'));
      // The surveyed tower edge projects past the planted terrace at the
      // setback. Keep the soffit aligned with the tower, not the lower roof.
      if(graduate && p.base===primaryTop) addFlatPoly(solid,p.ring,p.holes,p.base,C('#b7bbb4'),false);
      if(planted){
        const inner=offsetRing(p.ring,-0.58);
        addFlatPoly(roofs,inner,p.holes,p.top+0.022,C('#838676'));
        addWalls(solid,p.ring,p.top-0.02,p.top+0.45,C('#a49f93'),1);
      }else if(!p.base&&p.top>12){
        addWalls(solid,p.ring,p.top-0.05,p.top+0.21,C('#a39686'),1);
      }
    }
    if(ref==='W87') {
      solarArray(trim,-908.36,369.30,16.57,13,6);
      solarArray(trim,-872.33,337.85,31.00,7,4);
    }
    if(ref==='W88'){
      solarArray(trim,-973.64,410.18,17.88,16,6);
      solarArray(trim,-1044.19,467.41,30.52,5,2,1.75);
    }
    if(ref==='W97'){
      const low=parts.find((p)=>p.base===0 && p.top<8 && p.area>200);
      if(low) solarArray(trim,low.cx,low.cz,low.top+.02,8,6,2.19,graduateU,(x,z)=>world.inside(low,x,z));
    }
  }
  const letters=names.sort((a,b)=>b.L-a.L)[0];
  if(letters){
    label(group,letters,'METROPOLITAN',17.25,Math.min(22.0,letters.hi-letters.lo-0.5),1.1);
    label(group,letters,'STORAGE WAREHOUSE',14.65,Math.min(24.0,letters.hi-letters.lo-0.5),1.1);
    label(group,letters,'FIRE PROOF',11.9,Math.min(16.4,letters.hi-letters.lo-1.0),1.1);
  }
  graduatePlaza(world,surfaces,solid);
  strattonPanels(world,trim);
  makeMesh(group,brick,'West campus masonry',{},campusBrickMaterial());
  makeMesh(group,solid,'West campus architectural relief',{roughness:.83});
  makeMesh(group,trim,'West campus metalwork, window assemblies and solar panels',{metalness:.17,roughness:.64});
  makeMesh(group,glass,'West campus façade glazing',{metalness:.22,roughness:.35},null,false);
  makeMesh(group,roofs,'West campus surveyed roofs',{map:world.groundTex.roof.map,roughness:.87});
  makeMesh(group,surfaces,'Graduate Junction public plaza',{map:world.groundTex.concrete.map,roughness:.98},null,false);
  buildWestStreetFacades(world,group);
  buildWestSiteDetails(world);
  buildWestRiverWalk(world);
}
