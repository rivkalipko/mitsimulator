import * as THREE from 'three';
import { Acc, WATER_Y, addBox, addFlatPoly, addWalls, hash1, pip, ringArea } from './world.js';
import { exposedFaces } from './west-campus-buildings.js';
import { fixtureLanes } from './fixture-clearance.js';
import { textTexture } from './textures.js';

const C = (hex) => new THREE.Color(hex);
const limestone = C('#aba090'), limestoneEdge = C('#8d8272');
const timber = C('#8a6f50'), darkGlass = C('#52615c');
const siding = C('#a1aaa9'), white = C('#d8d7cc'), boatGlass = C('#526d75');
const deck = C('#a39b87'), dockEdge = C('#726858'), greenRail = C('#397879');
const woodDoor = C('#946844'), bayRed = C('#8b3c3b');
const floatY = WATER_Y + 0.6;

function orientedSite(x, z, tx, tz) {
  const len = Math.hypot(tx, tz);
  tx /= len; tz /= len;
  return {
    point: (u, v) => [x + tx * u - tz * v, z + tz * u + tx * v],
    uv: (px, pz) => [tx * (px - x) + tz * (pz - z), -tz * (px - x) + tx * (pz - z)],
    rotation: Math.atan2(-tz, tx),
  };
}

const baker = orientedSite(-293.9,342.6,-14.1,-8.3);
const resch = orientedSite(-405.2,467.9,0.914,-0.406);
const reschHull = rect(resch,0.78,35.58,0.62,32.85);
const reschRoof = rect(resch,-0.28,36.54,-0.40,33.65);
const reschTop = 5.6, balcony = 1.73;

export const MEMORIAL_SHADE_REF = 'Memorial Drive Shade Shelter';
// Move the older map footprints onto the shelter roofs visible in the spring 2025 aerial.
const memorialShelterOffsets = new Map([
  [428.1,[81.1,.10,1.05]], [-533.2,[512.2,.20,3.65]], [-713.7,[571.3,.30,4.65]],
  [-224.6,[374,.15,2.75]], [-143.3,[337.6,.25,2.75]], [-311.4,[413.4,.25,2.45]],
  [-985.4,[679.8,.10,5.10]], [64.3,[244.7,.15,2.60]], [260.8,[156.4,.15,1.50]],
  [524.6,[41.2,.20,.80]],
]);

export function prepareWestRiverWalk(data) {
  alignWestPaths(data.R || []);
  for (const part of data.B) {
    if (part.ref === 'W7' && (part.p[0] === -308.0 && part.p[1] === 334.3 || part.p[0] === -296.0 && part.p[1] === 321.1)) {
      part.streetFacade = 'Baker pavilion';
    }
    if (part.ref === 'W8' && part.n === 'W8 Resch Boathouse') {
      Object.assign(part, { p: reschHull, h: reschTop, m: floatY });
    }
    if (part.ref === 'W11' && part.m === 5 && part.h === 8.5) {
      Object.assign(part, { h: 7.52, roofMonitor: true });
    }
    if (!part.ref && part.k === 'roof' && part.p.length === 8) {
      const offset=memorialShelterOffsets.get(part.p[0]);
      if (offset && offset[0] === part.p[1]) {
        const [,dx,dz]=offset;
        const ring=part.p.map((n,i)=>n+(i%2?dz:dx));
        Object.assign(part,{p:shelterOutline(ring),m:2.47,h:3.05,
          ref:MEMORIAL_SHADE_REF,n:MEMORIAL_SHADE_REF});
      }
    }
  }
}

// Align the older map centerlines with the newer surveyed fences, shelters
// and building footprints. Keep shared footway junctions connected.
function alignWestPaths(roads) {
  for (const r of roads) {
    if (r.k !== 'footway' || r.westAligned) continue;
    const p = r.p, start = p[0] + ',' + p[1];
    if (start === '-259.7,233.1') {
      // The narrow corridor between Jack Barry Field and du Pont.
      p.splice(10, 8, -302.1,248.38, -304.2,249.8, -343.4,267.7, -376.2,282.55,
        -391.1,288.9, -409.7,297.28, -416.9,298);
    } else if (start === '-392,286.9') {
      p.splice(0, 2, -391.1,288.9);
    } else if (start === '-376,322.4') {
      p.splice(2, 2, -375.6,325.85);
    } else if (start === '-477.9,355.6') {
      p.splice(-2, 2, -790.4,496.75);
    } else if (start === '-787.5,500.1') {
      // The western spur runs immediately outside the Briggs Field fence.
      p.splice(0, 6, -788.7,500.65, -790.4,496.75, -796.2,483.55);
    } else if (start === '-504.8,141.9') {
      // Pass behind the Roberts Field grandstand and press box.
      p.splice(0, 4, -506.6,139.15, -468.3,114.5, -459.9,109.22, -456.6,109.15);
    } else if (start === '-869.1,-199.7') {
      // The Pilgrim Street sidewalk followed the office wall itself. Follow
      // the curb around the pinch point and rejoin the mapped crossing.
      p.splice(4, 0, -866.54,-196.13, -860.16,-191.63, -855.97,-188.87,
        -853.04,-186.13, -849.26,-182.84, -833.34,-170.72);
    } else if (start === '-830.5,-162.6') {
      // Follow the outside of the same office's rounded corner.
      p.splice(10, 0, -758.35,-251.34, -757.01,-253.65);
    } else if (start === '-842.6,596.8' && p[2] === -726.1) {
      // Pass outside the Next House perimeter and seat wall.
      p.splice(2,0,-830.3,593.9,-760,561.95,-750,555.3);
    } else if (start === '-571.7,160.8') {
      // Keep the Vassar walk on the street side of W59 and Theater Arts.
      p.splice(2,0,-574.5,164.22,-597.1,179.24,-620.9,194.84);
      for (let i=0; i<p.length; i+=2) if (p[i] <= -1074 && p[i] >= -1220) {
        p[i] += .47; p[i+1] += .71;
      }
    } else if (start === '-901.9,656.2') {
      // Stay on the inland side of the shade shelters and Resch railings.
      for (let i=0; i<p.length; i+=2) if (p[i] >= -724 && p[i] <= -200) {
        p[i] -= 1.33; p[i+1] -= 2.95;
      }
      p.splice(-10,0,-205,366.9,-188,362.6);
    } else continue;
    r.westAligned = true;
  }
}

function rect(site, u0, u1, v0, v1) {
  return [site.point(u0,v0),site.point(u1,v0),site.point(u1,v1),site.point(u0,v1)].flat();
}

// Fit the rectangle once, before the world indexes the roof for collisions.
// Rounded survey corners used to leave narrow unsupported strips under the eaves.
function shelterOutline(ring) {
  const [x,z]=ring;
  const next=Math.hypot(ring[2]-x,ring[3]-z)>Math.hypot(ring[6]-x,ring[7]-z)?2:6;
  const sign=ring[next]>x?1:-1;
  const f=orientedSite(x,z,sign*(ring[next]-x),sign*(ring[next+1]-z));
  const local=ring.flatMap((v,i)=>i%2?[]:[f.uv(v,ring[i+1])]);
  const [u,v]=[0,1].map(axis=>local.map(pt=>pt[axis]));
  return rect(f,Math.min(...u),Math.max(...u),Math.min(...v),Math.max(...v));
}

function memorialShadeShelters(world,group) {
  const parts=world.byRef.get(MEMORIAL_SHADE_REF)?.parts;
  if (!parts?.length) return;
  const roof=new Acc(), supports=new Acc(), paving=new Acc(true,3.8);
  const lanes=fixtureLanes(world);
  const shingle=C('#80847b'), timber=C('#6f6150'), pier=C('#c1b7a1');
  const green=C('#455a4e'), stone=C('#b7b1a0');
  for (const p of parts) {
    const outline=p.ring,[x,z]=outline;
    const f=orientedSite(x,z,outline[2]-x,outline[3]-z);
    const u0=0,u1=Math.hypot(outline[2]-x,outline[3]-z);
    const v0=0,v1=Math.hypot(outline[6]-x,outline[7]-z);
    const middle=(v0+v1)/2, eave=p.base+.15, hip=(v1-v0)*.42;
    const pt=(u,v,y)=>{const [x,z]=f.point(u,v);return [x,y,z];};
    const a=pt(u0,v0,eave),b=pt(u1,v0,eave),c=pt(u1,v1,eave),d=pt(u0,v1,eave);
    const left=pt(u0+hip,middle,p.top),right=pt(u1-hip,middle,p.top);
    roof.quad(b,a,left,right,shingle);
    roof.quad(d,c,right,left,shingle);
    roof.tri(...a,...d,...left,shingle);
    roof.tri(...c,...b,...right,shingle);
    addWalls(supports,outline,p.base,eave,timber,1);
    addFlatPoly(supports,outline,null,p.base,timber,false);
    addFlatPoly(paving,outline,null,.065,stone);

    for (const along of [u0+.55,u1-.55]) for (const across of [v0+.37,v1-.37]) {
      box(supports,f,along-.135,along+.135,across-.135,across+.135,.035,p.base-.21,pier);
      box(supports,f,along-.102,along+.102,across-.102,across+.102,p.base-.26,p.base,timber);
      world.addRail(...f.point(along-.01,across),...f.point(along+.01,across),.035,p.base,.27);
    }
    for (let r=u0+.32;r<u1-.20;r+=.59) box(supports,f,r-.034,r+.034,v0+.03,v1-.03,p.base-.12,p.base,timber);
    const center=(u0+u1)/2;
    const seat=[middle,middle-.40,middle+.40,middle-.65,middle+.65].find(v=>
      !lanes.overlap(rect(f,center-1.06,center+1.06,v-.38,v+.28),true));
    if (seat !== undefined) {
      for (const along of [center-.80,center+.80]) box(supports,f,along-.044,along+.044,seat-.30,seat+.24,.065,.47,green);
      for (let i=0;i<5;i++) {
        box(supports,f,center-1.0,center+1.0,seat-.30+i*.105,seat-.222+i*.105,.45,.50,green);
        box(supports,f,center-1.0,center+1.0,seat-.33,seat-.286,.55+i*.079,.615+i*.079,green);
      }
      world.addRail(...f.point(center-.76,seat-.04),...f.point(center+.76,seat-.04),.065,.50,.55);
    }
    const [ox,oz]=f.point(center,middle);
    const tx=Math.cos(f.rotation),tz=-Math.sin(f.rotation);
    Object.assign(p,{roof:'gable',wallTop:eave,rh:p.top-eave,
      gable:{ox,oz,ax:tx,az:tz,hw:(v1-v0)/2,halfLength:(u1-u0)/2,hip}});
  }
  for(const [acc,label,options] of [[roof,'Memorial Drive shade shelter roofs',{roughness:.87}],
    [supports,'Memorial Drive shade shelter piers, rafters and benches',{roughness:.90}],
    [paving,'Memorial Drive shade shelter paving',{map:world.groundTex.concrete.map,roughness:.98}]]) {
    const mesh=new THREE.Mesh(acc.geometry(),new THREE.MeshStandardMaterial({vertexColors:true,...options}));
    mesh.name=label;
    mesh.castShadow=acc!==paving;
    mesh.receiveShadow=true;
    group.add(mesh);
  }
}

function box(acc, site, u0, u1, v0, v1, low, high, color) {
  const [x,z] = site.point((u0+u1)/2,(v0+v1)/2);
  addBox(acc,x,(low+high)/2,z,u1-u0,high-low,v1-v0,site.rotation,color);
}

function wallPoint(f,u,y,d=0) { return [f.x+u*f.tx+d*f.nx,y,f.z+u*f.tz+d*f.nz]; }

function panel(acc, f, a, b, low, high, color, depth = 0) {
  if (b-a < 0.005 || high-low < 0.005) return;
  for (const [u,y] of [[a,low],[b,low],[b,high],[a,low],[b,high],[a,high]]) {
    acc.v(...wallPoint(f,u,y,depth),f.nx,0,f.nz,color,u,y);
  }
}

function wallFrame(a,b) {
  const [x,z]=a, dx=b[0]-x,dz=b[1]-z,L=Math.hypot(dx,dz);
  return {x,z,tx:dx/L,tz:dz/L,nx:-dz/L,nz:dx/L,L};
}

function ribbonGlass(m, f, a, b, y0, y1, pitch, frame, tone, depth, transom = null) {
  if (b-a < 0.26 || y1-y0 < 0.15) return;
  const count = Math.max(1, Math.round((b-a)/pitch));
  const width = (b-a)/count, half = 0.033;
  panel(m.glass,f,a-0.023,b+0.023,y0-0.020,y1+0.020,tone.clone().multiplyScalar(0.57),depth-0.04);
  for (let i=0;i<count;i++) {
    const u=a+i*width,v=u+width;
    const tint=tone.clone().multiplyScalar(0.77+0.25*hash1(f.z*0.33+u*7.23));
    panel(m.glass,f,u+half,v-half,y0+half,y1-half,tint,depth);
    panel(m.trim,f,u-half,u+half,y0,y1,frame,depth+0.016);
    if (transom !== null) panel(m.trim,f,u,v,transom-0.023,transom+0.023,frame,depth+0.017);
  }
  panel(m.trim,f,b-half,b+half,y0,y1,frame,depth+0.016);
  panel(m.trim,f,a,b,y0,y0+half,frame,depth+0.016);
  panel(m.trim,f,a,b,y1-half,y1,frame,depth+0.016);
  for (const low of [true,false]) {
    const y=low?y0:y1;
    const exteriorA=wallPoint(f,a,y), exteriorB=wallPoint(f,b,y);
    const innerA=wallPoint(f,a,y,depth),innerB=wallPoint(f,b,y,depth);
    if (low) m.solid.quad(exteriorA,exteriorB,innerB,innerA,limestoneEdge);
    else m.solid.quad(exteriorB,exteriorA,innerA,innerB,limestoneEdge);
  }
  m.solid.quad(wallPoint(f,a,y1),wallPoint(f,a,y0),wallPoint(f,a,y0,depth),wallPoint(f,a,y1,depth),limestoneEdge);
  m.solid.quad(wallPoint(f,b,y0),wallPoint(f,b,y1),wallPoint(f,b,y1,depth),wallPoint(f,b,y0,depth),limestoneEdge);
}

function level(world, ring, y) {
  (world.extraGround??=[]).push((px,pz) => pip(px,pz,ring) ? y : null);
}

function surface(world, m, ring, base, y, color, walkable = true) {
  addFlatPoly(m.solid,ring,null,y,color);
  if (y-base >= 0.05) {
    addWalls(m.solid,ring,base,y,color.clone().multiplyScalar(0.85),1);
    addFlatPoly(m.solid,ring,null,base,color.clone().multiplyScalar(0.77),false);
  }
  if (walkable) level(world,ring,y);
}

function bakerPavilion(world,m) {
  const parts=world.byRef.get('W7')?.parts;
  if (!parts) return;
  const dining=parts.filter((p)=>world.data.B[p.i]?.streetFacade==='Baker pavilion');
  if (dining.length!==2) return;
  for (const f of exposedFaces(world,parts,'W7')) {
    if (!dining.includes(f.part)) continue;
    const upper=f.part.base>2;
    const a=f.lo,b=f.hi;
    const low=Math.max(f.low,upper?4.17:0.47),high=Math.min(f.high,upper?5.84:2.23);
    if (b-a<1.7 || high-low<0.5) {
      panel(m.solid,f,a,b,f.low,f.high,limestone);
      continue;
    }
    const riverFace=!upper && f.nz>0.68 && f.nx<0 && b-a>12;
    const margin=upper?0.04:0.16;
    const aDoor=f.tx<0?b-margin-1.35:a+margin+0.23;
    const bDoor=aDoor+1.13;
    if(riverFace) {
      panel(m.solid,f,a,aDoor,f.low,low,limestoneEdge);
      panel(m.solid,f,bDoor,b,f.low,low,limestoneEdge);
    } else panel(m.solid,f,a,b,f.low,low,limestoneEdge);
    // Limestone panels are vertically jointed on the deep horizontal beam.
    const count=Math.max(1,Math.round((b-a)/1.74));
    for(let i=0;i<count;i++) {
      const start=a+(b-a)*i/count, end=a+(b-a)*(i+1)/count;
      panel(m.solid,f,start,end,high,f.high,limestone.clone().multiplyScalar(0.91+0.13*hash1(f.x+i*4.1)));
      if(i>0) panel(m.trim,f,start-0.005,start+0.005,high,f.high,limestoneEdge,0.001);
    }
    panel(m.solid,f,a,a+margin,low,high,limestone);
    panel(m.solid,f,b-margin,b,low,high,limestone);
    if(riverFace) {
      ribbonGlass(m,f,a+margin,aDoor-0.18,low,high,2.08,timber,darkGlass,-0.12,1.40);
      ribbonGlass(m,f,bDoor+0.18,b-margin,low,high,2.08,timber,darkGlass,-0.12,1.40);
      panel(m.solid,f,aDoor-0.18,aDoor,low,high,limestone);
      panel(m.solid,f,bDoor,bDoor+0.18,low,high,limestone);
      for (let k=0;k<8;k++) {
        const edge=aDoor+(bDoor-aDoor)*k/8, next=aDoor+(bDoor-aDoor)*(k+1)/8;
        panel(m.trim,f,edge,next-0.008,f.low+0.08,high,timber.clone().multiplyScalar(0.85+0.14*hash1(k+f.x)),-0.055);
      }
      panel(m.trim,f,aDoor,bDoor,f.low+0.027,high,timber.clone().multiplyScalar(0.69),-0.071);
      panel(m.trim,f,aDoor,bDoor,f.low,f.low+0.10,limestone);
      panel(m.trim,f,aDoor+0.10,aDoor+0.14,1.02,1.25,limestone,-0.037);
    } else {
      ribbonGlass(m,f,a+margin,b-margin,low,high,upper?2.25:2.08,timber,darkGlass,upper?-0.18:-0.12,upper?null:1.40);
    }
  }

  // Two stone terrace flights rise alongside the glass wing to the upper outdoor walk.
  const first=[16.43,19.16,0.46,4.38,0.06,1.10,7];
  const second=[16.43,19.16,6.01,14.67,1.10,4.02,18];
  for (const [u0,u1,v0,v1,low,high,count] of [first,second]) {
    for (let i=0;i<count;i++) {
      const front=v0+(v1-v0)*i/count,back=v0+(v1-v0)*(i+1)/count;
      const y=low+(high-low)*(i+1)/count;
      surface(world,m,rect(baker,u0,u1,front,back+0.005),0.034,y,limestoneEdge);
    }
  }
  surface(world,m,rect(baker,16.43,19.16,4.38,6.01),0.034,1.10,limestone);
  const upperWalk=rect(baker,16.37,19.16,14.65,16.91);
  surface(world,m,upperWalk,3.84,4.02,limestone);
  for (const [va,vb,y] of [[4.39,6.01,1.10],[14.67,16.91,4.02]]) {
    box(m.solid,baker,19.18,19.36,va,vb,y-0.08,y+0.54,limestoneEdge);
    world.addRail(...baker.point(19.27,va),...baker.point(19.27,vb),y-0.09,y+0.55,0.18);
  }
  const roof=dining.find((p)=>p.base>2);
  const top=roof.top;
  // The roof's circular moon-garden skylights follow the aerial's four-by-four group.
  for (let row=0;row<4;row++) for (let col=0;col<4;col++) {
    const [x,z]=baker.point(3.35+col*1.97,3.71+row*1.79);
    if (!world.inside(roof,x,z)) continue;
    const circle=(r)=>Array.from({length:16},(_,k)=>[x+r*Math.cos(k*Math.PI/8),z+r*Math.sin(k*Math.PI/8)]).flat();
    const rim=circle(0.51);
    addWalls(m.solid,rim,top,top+0.19,limestoneEdge,1);
    addFlatPoly(m.solid,rim,null,top+0.19,white);
    addFlatPoly(m.glass,circle(0.428),null,top+0.198,C('#b3b7ab'));
  }
}

function rail(world,m,site,a,b,yA,yB,color,height=1.0,dense=false,joinedStart=false) {
  const start=site.point(...a),end=site.point(...b);
  const f=wallFrame(start,end),rot=Math.atan2(-f.tz,f.tx);
  const spans=Math.ceil(f.L/1.65);
  for(let i=Number(joinedStart);i<=spans;i++) {
    const t=i/spans,y=THREE.MathUtils.lerp(yA,yB,t);
    const [x,,z]=wallPoint(f,t*f.L,0);
    addBox(m.trim,x,y+height/2,z,0.061,height,0.061,rot,color);
  }
  for(const y of [0.16,height-0.035]) {
    const a=wallPoint(f,0,yA+y),b=wallPoint(f,f.L,yB+y);
    m.trim.quad(a,b,[b[0],b[1]+0.045,b[2]],[a[0],a[1]+0.045,a[2]],color);
    m.trim.quad([a[0],a[1],a[2]],[a[0],a[1]+0.045,a[2]],[b[0],b[1]+0.045,b[2]],[b[0],b[1],b[2]],color);
  }
  const slots=Math.ceil(f.L/(dense?0.17:0.52));
  for(let i=1;i<slots;i++) {
    const t=i/slots,y=THREE.MathUtils.lerp(yA,yB,t);
    const [x,,z]=wallPoint(f,t*f.L,0);
    addBox(m.trim,x,y+height*0.54,z,0.026,height-0.32,0.026,rot,color);
  }
  world.addRail(...start,...end,Math.min(yA,yB),Math.max(yA,yB)+height,0.085);
}

function slopedWalk(world,m,site,a,b,width,yA,yB,color,handrail=white) {
  const aXZ=site.point(...a),bXZ=site.point(...b);
  const axis=orientedSite(...aXZ,bXZ[0]-aXZ[0],bXZ[1]-aXZ[1]);
  const len=Math.hypot(bXZ[0]-aXZ[0],bXZ[1]-aXZ[1]),half=width/2;
  const A=axis.point(0,-half),B=axis.point(len,-half),C=axis.point(len,half),D=axis.point(0,half);
  const point=(xz,y)=>[xz[0],y,xz[1]];
  m.solid.quad(point(A,yA),point(D,yA),point(C,yB),point(B,yB),color);
  (world.extraGround??=[]).push((x,z)=>{
    const [u,v]=axis.uv(x,z);
    return u>=-0.013 && u<=len+0.013 && Math.abs(v)<=half ? THREE.MathUtils.lerp(yA,yB,THREE.MathUtils.clamp(u/len,0,1)) : null;
  });
  for(const side of [-half,half]) rail(world,m,axis,[0,side],[len,side],yA,yB,handrail,0.97);
}

function reschBoathouse(world,m,group) {
  const hull = world.byRef.get('W8')?.parts.find(b => b.name === 'W8 Resch Boathouse');
  if (!hull) return;
  const [u0,u1,v0,v1]=[0.78,35.58,0.62,32.85];
  const faces = [
    ['west',wallFrame(resch.point(u0,v0),resch.point(u0,v1))],
    ['river',wallFrame(resch.point(u0,v1),resch.point(u1,v1))],
    ['east',wallFrame(resch.point(u1,v1),resch.point(u1,v0))],
    ['street',wallFrame(resch.point(u1,v0),resch.point(u0,v0))],
  ];
  const panelTop=reschTop-0.59;
  for (const [side,f] of faces) {
    const openings=[];
    if(side==='east') openings.push([2.95,7.7,3.13,4.54,'windows'],[11.05,28.48,3.13,4.54,'windows']);
    if(side==='river') openings.push([0.8,33.9,2.58,4.55,'windows']);
    if(side==='west') {
      for(let i=0;i<5;i++) openings.push([1.5+i*6.14,4.76+i*6.14,floatY+0.028,balcony-0.22,i===0?'shut bay':'boat bay']);
      openings.push([14.5,16.0,balcony+0.025,4.37,'west door'],[24.65,31.72,3.03,4.48,'windows']);
    }
    if(side==='street') openings.push([13.2,17.98,balcony,4.50,'entrance']);
    const extents=[0,...openings.flatMap(v=>v.slice(0,2)),f.L].sort((a,b)=>a-b);
    for(let i=1;i<extents.length;i++) {
      const a=extents[i-1],b=extents[i],middle=(a+b)/2;
      const holes=openings.filter(([lo,hi])=>middle>lo&&middle<hi).sort((a,b)=>a[2]-b[2]);
      let last=floatY;
      for(const [, , bottom, top] of holes) {
        panel(m.siding,f,a,b,last,bottom,siding);
        last=top;
      }
      panel(m.siding,f,a,b,last,panelTop,siding);
    }
    for(const [a,b,low,high,type] of openings) {
      if(type==='windows' || type==='west door') {
        ribbonGlass(m,f,a,b,low,high,1.3,white,boatGlass,-0.097);
      } else if(type==='entrance') {
        panel(m.solid,f,a,b,low,high,C('#5d6a69'),-0.38);
        ribbonGlass(m,f,a+0.14,b-0.1,low+0.10,high,1.55,white,boatGlass,-0.29,3.90);
        panel(m.trim,f,a+1.73,b-1.42,low+0.11,3.9,woodDoor,-0.26);
        panel(m.trim,f,a+2.08,a+2.11,2.45,2.88,white,-0.23);
      } else {
        const tone=type==='shut bay'?bayRed:C('#253033');
        panel(m.solid,f,a,b,low,high,tone,type==='shut bay'?-0.085:-0.32);
        for (const u of [a,b]) panel(m.trim,f,u-0.075,u+0.075,low,high,bayRed,0.026);
        panel(m.trim,f,a,b,high-0.11,high,bayRed,0.026);
        if (type==='shut bay') ribbonGlass(m,f,a+0.25,b-0.28,0.37,0.79,1.20,bayRed,boatGlass,-0.073);
      }
    }
    for(let i=0;i<=Math.round(f.L/5.4);i++) {
      const u=0.06+(f.L-0.12)*i/Math.round(f.L/5.4);
      if(openings.some(([a,b])=>u>a-0.10&&u<b+0.1))continue;
      const low=side==='west'?balcony:floatY;
      const [x,y,z]=wallPoint(f,u,(low+panelTop)/2,0.067);
      addBox(m.trim,x,y,z,0.12,panelTop-low,0.16,Math.atan2(-f.tz,f.tx),white);
    }
    if(side==='street' && typeof document!=='undefined' && typeof document.createElement==='function') {
      const size=3.45;
      const sign=new THREE.Mesh(new THREE.PlaneGeometry(size,0.31),new THREE.MeshStandardMaterial({
        map:textTexture('RICHARD J. RESCH BOATHOUSE', {w:512,h:48,font:'700 24px Arial',color:'#303737',bg:'#aeb5b3'}),roughness:0.83,
      }));
      sign.name='Richard J. Resch Boathouse street sign';
      sign.position.set(...wallPoint(f,15.47,4.19,-0.255));
      sign.rotation.y=Math.atan2(f.nx,f.nz);
      group.add(sign);
    }
  }
  const roofRise=rect(resch,5.68,30.7,5.82,28.05);
  // The eaves extend beyond the boathouse walls on all four sides.
  hull.top = hull.wallTop = panelTop;
  for (const [ring,base,top] of [[reschRoof,panelTop,reschTop],[roofRise,reschTop,reschTop+.21]]) {
    surface(world,m,ring,base,top,white,false);
    const xs=ring.filter((_,i)=>i%2===0), zs=ring.filter((_,i)=>i%2===1);
    const minx=Math.min(...xs), maxx=Math.max(...xs), minz=Math.min(...zs), maxz=Math.max(...zs);
    world.addBuilding({...hull, i:-1, ring, holes:[], base, top, wallTop:top, roof:'flat', part:true,
      minx,maxx,minz,maxz,cx:(minx+maxx)/2,cz:(minz+maxz)/2,area:Math.abs(ringArea(ring))});
  }
  for(let i=0;i<5;i++) box(m.glass,resch,16.4+i*1.24,17.53+i*1.24,13.05,18.6,reschTop+0.21,reschTop+0.28,boatGlass);
  for (const [umin,umax,vmin,vmax] of [[-3.30,u0,0.50,33.0],[u0,u1,32.85,35.20],[u1,37.00,14.2,31.8]]) {
    surface(world,m,rect(resch,umin,umax,vmin,vmax),balcony-0.23,balcony,white);
  }
  for(const corners of [[[-3.25,0.65],[-3.25,33.0],[0.78,33.0]],
    [[0.79,35.15],[35.54,35.15],[35.54,31.76],[37,31.76],[37,14.27],[35.63,14.27]]]) {
    for(let i=1;i<corners.length;i++) {
      rail(world,m,resch,corners[i-1],corners[i],balcony,balcony,white,0.94,true,i>1);
    }
  }
  // The photo and survey locate the shoreline connectors separately from the launching pier.
  slopedWalk(world,m,resch,[20.1,-7.31],[20.1,-0.72],3.28,0.072,balcony,C('#a5a5a0'));
  surface(world,m,rect(resch,18.46,21.74,-0.73,0.62),balcony-0.18,balcony,C('#a5a5a0'));
  slopedWalk(world,m,resch,[-3.4,-6.44],[-2.01,0.58],2.42,0.08,balcony,C('#a5a5a0'));
  const staging=rect(resch,-13.9,0.82,0.72,33.22);
  surface(world,m,staging,floatY-0.38,floatY,deck);
  slopedWalk(world,m,resch,[-8.85,-6.90],[-8.85,1.22],2.06,0.078,floatY,deck);
  for (const [a,b,va,vb] of [[-30.9,-13.88,1.18,5.26],[-31.35,-13.88,12.15,15.75],[-30.8,-13.88,28.72,32.62]]) {
    surface(world,m,rect(resch,a,b,va,vb),floatY-0.34,floatY,deck);
    for(let u=a+0.43;u<b-0.22;u+=0.49) box(m.trim,resch,u,u+0.023,va,vb,floatY+0.002,floatY+0.009,dockEdge);
    for (const v of [va,vb]) box(m.trim,resch,a,b,v-0.036,v+0.036,floatY-0.14,floatY+0.018,dockEdge);
  }
  for (const [start,end] of [[-30.5,-9.96],[-7.7,-4.62],[-2.16,18.42],[21.78,45.8]]) {
    rail(world,m,resch,[start,-5.96],[end,-5.96],0.057,0.057,greenRail,0.97,true);
  }
  for (const u of [1.15,8.2,15.4,22.7,29.9,35.15]) for(const v of [1.04,32.62]) {
    box(m.solid,resch,u-0.26,u+0.26,v-0.26,v+0.26,WATER_Y-0.83,floatY,limestoneEdge);
  }
}

function corrugatedSiding() {
  const mat = new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.84});
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 sheetPosition;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nsheetPosition=uv;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 sheetPosition;')
      .replace('#include <color_fragment>',`#include <color_fragment>
        float grain=sheetPosition.x / 0.066;
        float wave=cos(grain*6.2831853);
        diffuseColor.rgb *= 1.0 - 0.15 * (0.5 + 0.5 * wave) * (1.0-smoothstep(0.12,0.79,fwidth(grain)));`);
  };
  return mat;
}

function religiousActivityCenter(world,m) {
  const parts=world.byRef.get('W11')?.parts;
  if (!parts?.length) return;
  const stucco=C('#b4ac92'), shadow=C('#8e856b'), frame=C('#d0ccbb'), sash=C('#52605b');
  const roofGlass=C('#617987'), cap=C('#c2b99f');
  const base=parts.find(p=>p.base===0 && p.area>500);
  if (!base) return;
  for (const f of exposedFaces(world,[base],'W11')) {
    const {lo,hi,low,high}=f;
    const openings=[];
    // The avenue-facing wall has a glazed entrance and separate narrow window groups.
    if(f.nx>0.85) {
      for(const [z,width,y0,y1,door] of [[136.6,0.84,1.06,2.64,false],[142.56,2.05,0.12,3.08,true],
        [148.03,0.88,1.03,2.63,false],[151.35,0.86,1.03,2.63,false]]) {
        const u=(z-f.z)/f.tz;
        if (u-width/2>lo+0.16 && u+width/2<hi-0.16) openings.push([u-width/2,u+width/2,y0,y1,door]);
      }
    } else if(f.nz>0.72) {
      for(const [x,width,door] of [[-98.72,1.82,true],[-107.92,1.43,false],[-114.41,1.12,false]]) {
        const u=(x-f.x)/f.tx;
        if (u-width/2>lo+0.25 && u+width/2<hi-0.25) openings.push([u-width/2,u+width/2,door?0.12:1.02,2.79,door]);
      }
    }
    let start=lo;
    for (const [a,b,y0,y1,door] of openings.sort((a,b)=>a[0]-b[0])) {
      panel(m.solid,f,start,a,low,4.08,stucco);
      panel(m.solid,f,a,b,low,y0,door?shadow:stucco);
      panel(m.solid,f,a,b,y1,4.08,stucco);
      ribbonGlass(m,f,a,b,y0,y1,door?0.91:0.86,frame,sash,-0.105,door?2.42:null);
      if(door) {
        for(const k of [-1,1]) {
          const u=(a+b)/2+k*0.12;
          panel(m.trim,f,u-0.019,u+0.019,1.04,1.30,C('#aaa495'),-0.073);
        }
      }
      start=b;
    }
    panel(m.solid,f,start,hi,low,4.08,stucco);
    panel(m.solid,f,lo,hi,4.08,high,cap);
    panel(m.trim,f,lo,hi,4.052,4.09,shadow,0.009);
  }
  addFlatPoly(m.solid,base.ring,base.holes,base.top,C('#666d67'));
  const monitors=parts.filter(p=>world.data.B[p.i]?.roofMonitor);
  world.removeBuildings((p)=>monitors.includes(p));
  for(const p of parts) {
    if(p===base) continue;
    if(!monitors.includes(p)) {
      const chimney=p.top>8;
      addWalls(m.solid,p.ring,p.base,p.top,chimney?C('#8e6151'):shadow,1);
      addFlatPoly(m.solid,p.ring,p.holes,p.top,chimney?C('#827261'):sash);
      continue;
    }
    const [a,b,c,d]=Array.from({length:4},(_,i)=>[p.ring[i*2],p.ring[i*2+1]]);
    const peak=p.top,eave=p.base+0.04;
    const i=(u,v,t)=>[THREE.MathUtils.lerp(u[0],v[0],t),THREE.MathUtils.lerp(u[1],v[1],t)];
    const P=([x,z],y)=>[x,y,z];
    const sec=(u,v)=>[P(i(a,d,u),peak),P(i(b,c,v),eave)];
    m.solid.quad(P(a,p.base),P(b,p.base),P(b,eave),P(a,peak),stucco);
    m.solid.quad(P(d,p.base),P(d,peak),P(c,eave),P(c,p.base),stucco);
    m.solid.quad(P(d,p.base),P(a,p.base),P(a,peak),P(d,peak),stucco);
    m.solid.quad(P(b,p.base),P(c,p.base),P(c,eave),P(b,eave),shadow);
    for(let col=0;col<5;col++) {
      const start=col/5,end=(col+1)/5;
      const [A,B]=sec(start,start),[D,C]=sec(end,end);
      m.glass.quad(A,B,C,D,roofGlass.clone().multiplyScalar(0.94+0.11*hash1(p.cx+col)));
      const [ia,ib]=sec(start+0.004,start+0.004);
      const [da,db]=sec(start+0.009,start+0.009);
      for(const v of [ia,ib,da,db]) v[1]+=0.017;
      m.trim.quad(ia,ib,db,da,frame);
    }
    // Keep the original plan and follow the modeled sloping roof in both grounding and collisions.
    const cross=orientedSite(...a,b[0]-a[0],b[1]-a[1]);
    const span=Math.hypot(b[0]-a[0],b[1]-a[1]);
    (world.extraGround??=[]).push((x,z)=>world.inside(p,x,z)?THREE.MathUtils.lerp(peak,eave,
      THREE.MathUtils.clamp(cross.uv(x,z)[0]/span,0,1)):null);
    for(let k=0;k<12;k++) {
      const start=k/12,end=(k+1)/12;
      const ring=[i(a,b,start),i(a,b,end),i(d,c,end),i(d,c,start)].flat();
      const xs=ring.filter((_,j)=>j%2===0),zs=ring.filter((_,j)=>j%2===1);
      const top=THREE.MathUtils.lerp(peak,eave,end);
      world.addBuilding({...p,ring,top,wallTop:top,minx:Math.min(...xs),maxx:Math.max(...xs),
        minz:Math.min(...zs),maxz:Math.max(...zs),cx:xs.reduce((sum,x)=>sum+x,0)/4,cz:zs.reduce((sum,z)=>sum+z,0)/4,
        area:Math.abs(ringArea(ring))});
    }
  }
}

export function buildWestRiverWalk(world) {
  const group=new THREE.Group();
  group.name='Memorial Drive and Massachusetts Avenue street-side details';
  const m={solid:new Acc(),siding:new Acc(true,1),trim:new Acc(),glass:new Acc()};
  bakerPavilion(world,m);
  reschBoathouse(world,m,group);
  religiousActivityCenter(world,m);
  memorialShadeShelters(world,group);
  for (const [key,name,material] of [
    ['solid','Baker limestone and Resch waterfront structure',new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.88})],
    ['siding','Resch vertical siding',corrugatedSiding()],
    ['trim','West river windows, rails and dock detail',new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.65,metalness:0.08})],
    ['glass','Baker wood-framed ribbon glazing and Resch windows',new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.34,metalness:0.25})],
  ]) {
    if(m[key].empty) continue;
    const mesh=new THREE.Mesh(m[key].geometry(),material);
    mesh.name=name;
    mesh.receiveShadow=true;
    mesh.castShadow=key!=='glass';
    group.add(mesh);
  }
  world.group.add(group);
  return group;
}
