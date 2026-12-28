import * as THREE from 'three';
import { dinghyProfile, placedRing } from './dock-dinghy.js';
import { Acc, WATER_Y, addBox, addFlatPoly, addWalls, hash1, pip } from './world.js';
import { campusBrickMaterial, exposedFaces } from './west-campus-buildings.js';
import { CAMBRIDGE_WATERFRONT_REFS, buildCambridgeWaterfront, prepareCambridgeWaterfront } from './cambridge-waterfront.js';
import { facadeOpeningClear } from './central-facade-details.js';
import { textTexture } from './textures.js';

export const CAMPUS_RIVER_DETAILS_REFS = ['48', '50', '51', '54', '57', '66', ...CAMBRIDGE_WATERFRONT_REFS];

const C = (hex) => new THREE.Color(hex);
const limestone = C('#bdb5a2'), stoneShadow = C('#a19d90'), dark = C('#465252'), glassBlue = C('#61767b');
const frame = (x, z, tx, tz) => ({ x, z, tx, tz, nx: -tz, nz: tx, offset: x * tx + z * tz });
const greenFront = frame(221.1, -63.90, 0.9144, -0.4049);
const poolSouth = frame(157.0, -149.2, 0.9134, -0.4071);
const xyz = (f, u, y, outward = 0) => [f.x + f.tx * u + f.nx * outward, y, f.z + f.tz * u + f.nz * outward];
const xz = (f, u, d = 0) => { const [x,,z] = xyz(f, u, 0, d); return [x,z]; };
const rect = (f,u0,u1,v0,v1) => [...xz(f,u0,v0),...xz(f,u1,v0),...xz(f,u1,v1),...xz(f,u0,v1)];

const parsonsRoof = [
  { p:[136.2,-320.91,139.63,-315.50,149.28,-321.61,145.81,-327.16], h:18.50 },
  { p:[99.42,-295.59,96.56,-293.71,101.33,-286.01,104.39,-288.03], h:20.00 },
];
const greenBases = [
  // The narrow concrete ends continue to grade. Only the entrance side is recessed.
  { p:[215.3,-76.9,...xz(greenFront,4.4,-12.3),...xz(greenFront,4.4,-0.31),221.1,-63.9], riverType:'green-pier' },
  { p:[...xz(greenFront,30.01,-11.96),246.5,-90.3,252,-77.7,...xz(greenFront,30.01,-0.31)], riverType:'green-pier' },
  { p:rect(greenFront,4.4,30.01,-12.33,-6.15), riverType:'green-lobby' },
];

export function prepareCampusRiverDetails(data) {
  prepareCambridgeWaterfront(data);
  const added=[];
  for(const b of data.B){
    if (b.ref==='48' && b.h>=19.8 && !b.riverType) {
      b.h=15.5;
      b.riverType='parsons-body';
      for (const roof of parsonsRoof) added.push({...roof,m:15.5,n:b.n,ref:'48',part:1,riverType:'parsons-equipment'});
    }
    if (b.ref==='50' && !b.riverType) {
      if (b.h>25) { b.h=22.75; b.riverType='walker-hip'; }
      else if (b.h>15) { b.h=b.p[1]>30?18.375:18.5; b.riverType='walker-wing'; }
    }
    if (b.ref==='54' && b.h>80 && !b.riverType){
      b.h=83.875;
      b.m=8.36;
      b.riverType='green-tower';
      for(const base of greenBases)added.push({...base,h:b.m,n:b.n,ref:'54',part:1});
    }
    if (b.ref==='57' && b.h===7.0) b.h=7.75;
    if (b.ref==='66' && b.h===20.0) b.h=20.50;
    if (b.ref==='66' && b.m===20.0) b.m=20.50;
  }
  data.B.push(...added);
}

function plane(a,f,u0,u1,y0,y1,tone,d=0){
  if(u1-u0<0.014||y1-y0<0.014)return;
  for(const [u,y]of [[u0,y0],[u1,y0],[u1,y1],[u0,y0],[u1,y1],[u0,y1]]){
    a.v(...xyz(f,u,y,d),f.nx,0,f.nz,tone,f.offset+u,y);
  }
}

function box(a,f,u,y,d,w,h,depth,tone){
  if(f.part){
    const lo=Math.max(u-w/2,f.lo+0.008),hi=Math.min(u+w/2,f.hi-0.008);
    u=(lo+hi)/2; w=hi-lo;
  }
  if(w<=0.009||h<=0.009||depth<=0.009)return;
  addBox(a,...xyz(f,u,y,d),w,h,depth,Math.atan2(-f.tz,f.tx),tone);
}

function shell(m,f,a,tone){
  m.shells.set(f,{a,tone,openings:[]});
}

function pane(m,f,u0,u1,low,high,div,tone=glassBlue,base=0.026,transom=0.66,{depth,reveal=stoneShadow}={}){
  const host=m.shells.get(f);
  if(f.part){
    u0=Math.max(u0,f.lo+0.052); u1=Math.min(u1,f.hi-0.052);
    low=Math.max(low,f.low+0.046); high=Math.min(high,f.high-0.046);
  }
  if(u1-u0<0.22||high-low<0.27)return;
  if(host){
    const inset=depth??Math.min(0.24,0.095+Math.abs(base));
    host.openings.push({u0,u1,low,high});
    const front=[[u0,low],[u1,low],[u1,high],[u0,high]].map(([u,y])=>xyz(f,u,y));
    const back=[[u0,low],[u1,low],[u1,high],[u0,high]].map(([u,y])=>xyz(f,u,y,-inset));
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      m.trim.quad(front[i],front[j],back[j],back[i],reveal);
    }
    base=-inset;
  }
  plane(m.trim,f,u0,u1,low,high,dark,base);
  div=Math.max(1,Math.min(div,Math.floor((u1-u0)/0.18)));
  const w=(u1-u0)/div,y=low+(high-low)*transom;
  for(let j=0;j<div;j++){
    const a=u0+j*w+0.030,b=a+w-0.06;
    const shade=tone.clone().multiplyScalar(0.90+0.15*hash1(f.x*0.68+low*1.77+j*38.1));
    plane(m.glass,f,a,b,low+0.038,y-0.031,shade.clone().multiplyScalar(0.81),base+0.012);
    plane(m.glass,f,a,b,y+0.031,high-0.038,shade,base+0.012);
  }
}

function buildShells(m){
  for(const [f,{a,tone,openings}] of m.shells){
    const cuts=[...new Set([f.low,f.high,...openings.flatMap((w)=>[w.low,w.high])])].sort((x,y)=>x-y);
    openings.sort((x,y)=>x.u0-y.u0);
    for(let i=1;i<cuts.length;i++){
      const y0=cuts[i-1],y1=cuts[i];
      let u=f.lo;
      for(const w of openings){
        if(w.low>=y1||w.high<=y0)continue;
        plane(a,f,u,w.u0,y0,y1,tone);
        u=Math.max(u,w.u1);
      }
      plane(a,f,u,f.hi,y0,y1,tone);
    }
  }
}

function makeBuffers(){
  return {stone:new Acc(),brick:new Acc(true),trim:new Acc(),glass:new Acc(),roof:new Acc(true,7.8),deck:new Acc(),shells:new Map()};
}

function mesh(root,a,name,mat,cast=true){
  if(a.empty)return;
  const model = new THREE.Mesh(a.geometry(),mat);
  model.name=name;
  model.castShadow=cast;
  model.receiveShadow=true;
  root.add(model);
}

function finish(world,root,m){
  buildShells(m);
  const std=(opts={})=>new THREE.MeshStandardMaterial({vertexColors:true,...opts});
  mesh(root,m.stone,'Stone and structural elements',std({roughness:0.86}));
  mesh(root,m.brick,'Masonry',campusBrickMaterial());
  mesh(root,m.trim,'Window trim and metal fittings',std({roughness:0.66,metalness:0.12}));
  mesh(root,m.glass,'Façade glazing',std({roughness:0.38,metalness:0.20}),false);
  mesh(root,m.roof,'Roof surfaces',std({roughness:0.89,map:world.groundTex?.roof?.map??null}));
  mesh(root,m.deck,'Deck and landings',std({roughness:0.92}));
}

function horizontal(m,p,roof=C('#8a8e86')){
  addFlatPoly(m.roof,p.ring,p.holes,p.top,roof);
  if(p.base>0.2) addFlatPoly(m.stone,p.ring,p.holes,p.base,stoneShadow,false);
}

function parsons(world,root,parts,m){
  const brown=C('#b2ad98');
  for(const f of exposedFaces(world,parts)){
    const equipment=world.data.B[f.part.i]?.riverType==='parsons-equipment';
    if(equipment){
      plane(m.stone,f,f.lo,f.hi,f.low,f.high,C('#4d5653'));
      for(let j=f.lo+0.22;j<f.hi-0.12;j+=0.23)box(m.trim,f,j,(f.low+f.high)/2,0.044,0.044,f.high-f.low-0.35,0.06,C('#79817a'));
      continue;
    }
    shell(m,f,m.brick,brown);
    const long=f.L>32, count=long?Math.round(f.L/3.38):Math.max(1,Math.round(f.L/7.3));
    const bay=f.L/count;
    for(let j=0;j<count;j++){
      const c=bay*(j+0.5), baseStreet=long && f.nz<0;
      const rows=baseStreet&&j>=2&&j<=Math.ceil(count*0.56)?[[0.43,6.80],[8.45,10.33],[12.10,14.11]]:
        [[0.53,3.62],[4.67,6.82],[8.46,10.52],[12.18,14.12]];
      const w=long ? 1.50 : 1.33;
      if(c-w/2 < f.lo || c+w/2 > f.hi)continue;
      for(const [a,b]of rows)if(a>=f.low&&b<=f.high) {
        pane(m,f,c-w/2,c+w/2,a,b,1,C('#53605a'),0.029,0.62);
        box(m.trim,f,c,a-0.04,0.043,w+0.15,0.092,0.115,stoneShadow);
      }
    }
    if(f.high>15)box(m.trim,f,(f.lo+f.hi)/2,15.35,0.056,f.hi-f.lo,0.17,0.20,limestone);
  }
  for(const p of parts)horizontal(m,p,C('#858a82'));
}

function roofQuad(acc,a,b,c,d,tone){
  const ny=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]);
  if(ny>0)acc.quad(a,b,c,d,tone);
  else acc.quad(d,c,b,a,tone);
}

function walkerHip(world,m,p){
  const corners=[];
  for(let i=0;i<p.ring.length;i+=2)corners.push([p.ring[i],p.top,p.ring[i+1]]);
  const [a,b,c,d]=corners;
  const center=[(a[0]+c[0])*0.5,26.30,(a[2]+c[2])*0.5];
  const u=[b[0]-a[0],b[2]-a[2]];
  const ridge=[[center[0]-u[0]*0.108,center[1],center[2]-u[1]*0.108],[center[0]+u[0]*0.108,center[1],center[2]+u[1]*0.108]];
  const faces=[[a,b,ridge[1]],[a,ridge[1],ridge[0]],[b,c,ridge[1]],[c,d,ridge[0]],[c,ridge[0],ridge[1]],[d,a,ridge[0]]];
  for(const [v0,v1,v2] of faces) {
    const c0=(v1[2]-v0[2])*(v2[0]-v0[0])-(v1[0]-v0[0])*(v2[2]-v0[2]);
    const order=c0>0?[v0,v1,v2]:[v0,v2,v1];
    m.roof.tri(...order.flat(),C('#777f77'));
  }
  // Use the same six triangles for footing, wall contact, camera and harpoon.
  // The previous ground-only override left the space above the eaves hollow.
  p.wallTop = p.top;
  p.top = center[1];
  p.rh = p.top - p.wallTop;
  p.roof = 'hip';
  const building = world.byRef.get(p.ref);
  building.top = Math.max(building.top, p.top);
  p.roofHeight = (x,z) => {
    for(const [a,b,c]of faces){
      const det=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);
      if(Math.abs(det)<0.001)continue;
      const u=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/det;
      const v=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/det;
      if(u>=-0.001&&v>=-0.001&&u+v<=1.001)return u*a[1]+v*b[1]+(1-u-v)*c[1];
    }
    return p.wallTop;
  };
}

// The two mapped rear stairs serve the real Walker entrances described by
// MIT Student Life. Photos show reddish treads, pale rails and tall stone
// door surrounds; heights and details below are visual estimates, not a survey.
// https://studentlife.mit.edu/wellbeing-support/lbgtq-services/about-us/directions/
// https://listart.mit.edu/sites/default/files/media/images/public-art/calder_la_grande_voile_1965_mayer.jpg
const walkerRear=frame(324.1,-5.2,-0.9115668792218792,0.4111518268300458);
const walkerRearEntries=[
  {u:36.969311597594064-2.33,landing:2.78,end:9.94},
  {u:36.969311597594064-32.27,landing:2.32,end:9.65},
];
const walkerRearRise=1.56, walkerRearWidth=2.40, walkerRearSteps=12;

function walkerRearDoor(m,f,u){
  const head=6.23, low=walkerRearRise+0.04, width=1.99;
  pane(m,f,u-width/2,u+width/2,low,head,2,C('#515953'),0.025,0.69,{depth:0.21,reveal:limestone});
  for(const side of [-1,1]){
    box(m.trim,f,u+side*1.19,(low+head)/2,0.085,0.28,head-low+0.30,0.24,limestone);
    box(m.trim,f,u+side*0.15,low+1.06,-0.145,0.047,0.28,0.065,C('#b7ac8f'));
  }
  box(m.trim,f,u,head+0.14,0.19,2.88,0.22,0.46,limestone);
  box(m.trim,f,u,head+0.31,0.19,2.68,0.11,0.40,stoneShadow);
}

function walkerRearStairs(world,m){
  const f=walkerRear, trim=C('#b1aba0'), tread=C('#946e60'), riser=C('#9c887b'), rail=C('#c4c8c4');
  const register=(ring,y)=>{
    const xs=ring.filter((_,i)=>i%2===0),zs=ring.filter((_,i)=>i%2===1);
    world.indexSolid({i:-1,ring,holes:[],base:0,top:y,wallTop:y,roof:'flat',
      minx:Math.min(...xs),maxx:Math.max(...xs),minz:Math.min(...zs),maxz:Math.max(...zs)});
    world.addWalkSurface(ring,y);
  };
  const point=(u,d,y)=>xyz(f,u,y,d);
  // The pre-existing mapped routes supply the two stair and landing lengths.
  for(const {u,landing,end} of walkerRearEntries){
    const half=walkerRearWidth/2, pitch=(end-landing)/walkerRearSteps;
    const tile=(a,b,y)=>{
      const ring=rect(f,u-half,u+half,a,b);
      addFlatPoly(m.deck,ring,null,y,tread);
      addWalls(m.trim,ring,0,y,riser,1);
      register(ring,y);
      // Narrow pale edge reads as the individual exposed tread noses.
      addFlatPoly(m.deck,rect(f,u-half,u+half,b-0.06,b),null,y+0.004,trim);
    };
    tile(0.015,landing,walkerRearRise);
    for(let j=0;j<walkerRearSteps;j++){
      const a=landing+j*pitch,b=a+pitch,y=walkerRearRise*(1-j/walkerRearSteps);
      tile(a,b,y);
    }
    for(const side of [-1,1]){
      const t=u+side*(half-0.07);
      const nodes=[[0.12,walkerRearRise],[landing,walkerRearRise]];
      for(let j=1;j<=walkerRearSteps;j++)nodes.push([landing+j*pitch,walkerRearRise*(1-j/walkerRearSteps)]);
      for(let j=0;j<nodes.length;j++){
        const [d,y]=nodes[j];
        if(j===0||j===1||j===nodes.length-1||j%3===0){
          addBox(m.trim,...point(t,d,y+0.46),0.052,0.87,0.052,Math.atan2(-f.tz,f.tx),rail);
        }
        if(j===0)continue;
        const [a,h]=nodes[j-1];
        // Sloped handrail made of one narrow rectangular prism for each
        // segment, maintaining a corresponding side collision strip.
        const A=point(t,a,h+0.88),B=point(t,d,y+0.88);
        const tangent=new THREE.Vector3(B[0]-A[0],B[1]-A[1],B[2]-A[2]);
        const len=tangent.length(), x=new THREE.Vector3(f.tx,0,f.tz).multiplyScalar(0.025);
        const normal=new THREE.Vector3().crossVectors(tangent,x).normalize().multiplyScalar(0.025);
        const vertex=(p,s,n)=>[p[0]+s*x.x+n*normal.x,p[1]+s*x.y+n*normal.y,p[2]+s*x.z+n*normal.z];
        const corners=p=>[vertex(p,-1,-1),vertex(p,1,-1),vertex(p,1,1),vertex(p,-1,1)];
        const ca=corners(A),cb=corners(B);
        if(len>0.001)for(let k=0;k<4;k++){const l=(k+1)%4;m.trim.quad(ca[k],ca[l],cb[l],cb[k],rail);}
        world.addRail(A[0],A[2],B[0],B[2],Math.min(h,y),Math.max(h,y)+0.91,0.07);
      }
    }
  }
}

function walker(world,root,parts,m) {
  for(const f of exposedFaces(world,parts)){
    shell(m,f,m.stone,C('#bfb9a5'));
    const wing=world.data.B[f.part.i]?.riverType==='walker-wing';
    if(f.part.top<5)continue;
    const river=f.nz>0.81&&wing&&f.x>305&&f.z>40&&f.L>20;
    const rear=wing&&f.nz< -0.88&&f.nx< -0.38&&f.L>36&&f.L<38&&
      Math.hypot(f.x-324.1,f.z+5.2)<0.1;
    const doors=rear?walkerRearEntries.filter(e=>e.u-1.45>f.lo&&e.u+1.45<f.hi):[];
    for(const e of doors)walkerRearDoor(m,f,e.u);
    const layers=[2.15,6.55,11.34];
    for(const y of [0.64,1.21,13.45,f.part.top-0.74,f.part.top-0.11]){
      if(y<f.low||y>f.high+0.03)continue;
      box(m.trim,f,(f.lo+f.hi)/2,y,0.076,f.hi-f.lo,y>f.part.top-0.2?0.18:0.12,0.24,y>13?limestone:stoneShadow);
    }
    if(river){
      for(const q of [0.095,0.905]){
        const c=f.L*q;
        if(c<f.lo+1||c>f.hi-1)continue;
        pane(m,f,c-0.97,c+0.97,2.67,6.1,2,C('#66716c'));
        pane(m,f,c-0.97,c+0.97,8.66,11.05,2,C('#6e7874'));
      }
      continue;
    }
    const count=Math.max(1,Math.round(f.L/4.68)),step=f.L/count;
    for(let k=0;k<count;k++){
      const u=(k+0.5)*step;
      if(u-0.97<f.lo+0.04||u+0.97>f.hi-0.04)continue;
      for(const y of layers){
        if(y<3&&doors.some(e=>Math.abs(u-e.u)<2.5))continue;
        // The raised limestone course is above the upper sash, with a small lintel margin.
        const head = Math.min(y + 2.53, 13.32);
        if(y<f.low||head>f.high-0.24)continue;
        pane(m,f,u-0.86,u+0.86,y,head,2,C('#676f67'));
        box(m.trim,f,u,y-0.06,0.071,2.05,0.093,0.14,stoneShadow);
      }
    }
  }
  for(const p of parts) {
    if(world.data.B[p.i]?.riverType==='walker-hip') walkerHip(world,m,p);
    else horizontal(m,p,C('#787c73'));
  }
  if(parts.some(p=>world.data.B[p.i]?.riverType==='walker-wing'&&p.ring[0]===327.2&&p.ring[1]===1.5))walkerRearStairs(world,m);
}

function greenEndPanels(m,f,wall){
  const spacing=(f.L-1.38)/9;
  const openings=m.shells.get(f).openings;
  for(let row=0;row<20;row++){
    const bottom=row<2?1.05+row*3.655:8.36+(row-2)*3.92;
    const bandHeight=row<2?3.655:3.92;
    const low=Math.max(f.low+0.03,bottom+0.11),high=Math.min(f.high-0.03,bottom+bandHeight-0.14);
    if(high-low<0.03)continue;
    for(let bay=0;bay<9;bay++){
      const start=0.69+bay*spacing;
      const left=Math.max(f.lo+0.03,start+0.052),right=Math.min(f.hi-0.03,start+spacing-0.052);
      if(right-left<0.03)continue;
      const panel=wall.clone().multiplyScalar(0.92+0.06*hash1(bay*4.8+row*17.7));
      const corners=[[left,low],[right,low],[right,high],[left,high]];
      const front=corners.map(([u,y])=>xyz(f,u,y));
      const back=corners.map(([u,y])=>xyz(f,u,y,-0.055));
      openings.push({u0:left,u1:right,low,high});
      for(let i=0;i<4;i++){
        const j=(i+1)%4;
        m.stone.quad(front[i],front[j],back[j],back[i],panel);
      }
      plane(m.stone,f,left,right,low,high,panel,-0.055);
    }
  }
}

function green(world,root,parts,m){
  const wall=C('#afaaa0'), silver=C('#acaba0');
  for(const f of exposedFaces(world,parts)){
    const mode=world.data.B[f.part.i]?.riverType;
    if(!mode)continue;
    shell(m,f,m.stone,wall);
    if(mode==='green-lobby'){
      if(f.nz>0.12){
        pane(m,f,f.lo+0.18,f.hi-0.18,0.25,7.86,Math.max(1,Math.round((f.hi-f.lo)/1.45)),C('#67878c'),0.097,0.56);
        box(m.trim,f,(f.lo+f.hi)/2,4.47,0.052,f.hi-f.lo,0.17,0.12,silver);
      }
      continue;
    }
    if(f.L>12 && f.L<15 && Math.abs(f.nx)>0.88){
      greenEndPanels(m,f,wall);
    }
    if(mode!=='green-tower'||f.L<=18)continue;
    const count=9;
    const spacing=f.L/count;
    const bottom=9.08,rise=3.92;
    for(let floor=0;floor<18;floor++){
      const y=bottom+floor*rise;
      if(y<f.low+0.09||y+3.2>f.high-0.10)continue;
      box(m.trim,f,(f.lo+f.hi)/2,y+0.13,0.08,f.hi-f.lo,0.23,0.19,silver);
      for(let j=0;j<count;j++){
        const u=(j+0.5)*spacing, w=spacing*0.69;
        if(u-w/2<f.lo||u+w/2>f.hi)continue;
        pane(m,f,u-w/2,u+w/2,y+0.42,y+3.08,1,C('#52656a'),0.052,0.26);
        const pierShade=wall.clone().multiplyScalar(0.92+0.14*hash1(j*2.4+floor*8.11));
        box(m.trim,f,u-w*0.5-0.065,y+1.80,0.078,0.13,2.82,0.15,pierShade);
        box(m.trim,f,u+w*0.5+0.065,y+1.80,0.078,0.13,2.82,0.15,pierShade);
      }
    }
  }
  for(const p of parts)if(world.data.B[p.i]?.riverType==='green-tower')horizontal(m,p,C('#c4c5b9'));
  const porch=rect(greenFront,3.94,30.52,-6.16,0.30);
  addFlatPoly(m.deck,porch,null,0.092,C('#a4a396'));
  for(const u of [7.2,26.4])box(m.trim,greenFront,u,8.18,-3.55,1.4,0.09,0.31,C('#dad8bd'));
}

function pool(world,root,parts,m){
  const buff=C('#b4a58b'), darkFrame=C('#50635e');
  for(const f of exposedFaces(world,parts)){
    const entry=f.part.top>7.4&&f.part.top<8.2;
    shell(m,f,m.brick,buff);
    if(entry&&f.L>1.8){
      const a=f.lo+0.18,b=f.hi-0.18;
      pane(m,f,a,b,2.81,f.part.top-0.20,Math.max(1,Math.round((b-a)/1.26)),C('#607b7c'),0.046,0.52);
      box(m.trim,f,(a+b)*0.5,2.70,0.12,b-a,0.31,0.25,darkFrame);
      if(f.L>5.0&&f.nx < -0.10){
        const u=(a+b)*0.5;
        pane(m,f,u-1.41,u+1.41,0.21,2.47,2,C('#485b58'),0.15,0.72);
        box(m.trim,f,u,2.54,0.36,3.1,0.11,0.63,darkFrame);
      }
    }else if(f.part.top>11 && f.nz>0.79 && f.L>26) {
      // The Alumni Pool faces the stepped garden with a five-row glass
      // wall extending nearly to the deck, below a ribbed aluminum fascia.
      const a=f.lo+1.42,b=f.hi-1.42,sill=1.48,head=10.25;
      const cols=18,silver=C('#c2c3bb');
      pane(m,f,a,b,sill,head,cols,C('#46636a'),0.031,0.60);
      for(let i=0;i<=cols;i++){
        box(m.trim,f,a+i*(b-a)/cols,(sill+head)/2,-0.022,0.091,head-sill,0.157,silver);
      }
      for(let j=0;j<=5;j++){
        box(m.trim,f,(a+b)/2,sill+j*(head-sill)/5,0.010,b-a+0.14,j===0||j===5?0.17:0.09,0.16,silver);
      }
      const top=f.part.top-0.04;
      box(m.trim,f,(a+b)/2,(top+head)/2,0.04,b-a+0.16,top-head,0.114,C('#9f9e91'));
      for(let i=0;i<=90;i++)box(m.trim,f,a+i*(b-a)/90,(top+head)/2,0.108,0.042,top-head,0.044,silver);
    }
  }
  for(const p of parts) horizontal(m,p,C('#747d77'));
  const main=parts.find((p)=>p.top>11);
  if(main){
    const solar=C('#636f79'), platinum=C('#8d9d9e');
    for(let row=0;row<5;row++){
      const d=-3.19-row*2.85;
      for(let i=0;i<21;i++){
        const u=2.15+i*1.69;
        box(m.trim,poolSouth,u,main.top+0.12,d,1.60,0.13,1.22,platinum);
        box(m.glass,poolSouth,u,main.top+0.192,d,1.54,0.035,1.15,solar);
      }
    }
  }
}

function landau(world,root,parts,m){
  const concrete=C('#b9b3a2'), linedConcrete=C('#a39e90'), window=C('#536d72');
  const roofBridge=parts.find((p)=>p.base===8 && p.maxx>300);
  const rows=[[0.46,3.35],[4.52,7.26],[8.55,11.21],[12.44,15.15],[16.36,19.06]];
  for(const f of exposedFaces(world,parts)){
    shell(m,f,m.stone,concrete);
    const at=(u,v)=>xyz(f,u,0,v);
    const open=(a,b,low,high,div,depth,tone=window)=>{
      if(a < f.lo+0.055 || b > f.hi-0.055 || low < f.low+0.055 || high > f.high-0.055) return;
      if(!facadeOpeningClear(world,f.part,at,a,b,low,high,depth)) return;
      pane(m,f,a,b,low,high,div,tone,0,0.28,{depth,reveal:concrete});
    };
    if(f.part.base>17 || f.part.top<15) continue;
    const knife=f.part.ring.length===6 && f.part.maxx>310;
    if(knife){
      for(const y of [4.0,8.03,12.04,16.06]) if(y>=f.low && y+0.013<=f.high){
        plane(m.trim,f,f.lo+0.09,f.hi-0.09,y,y+0.013,linedConcrete,0.004);
      }
      continue;
    }
    const entryJamb=f.x>293.5 && f.x<294 && f.nx>0.90 && Math.abs(f.L-11.61)<0.12;
    if(entryJamb){
      open(3.05,9.35,0.09,7.70,5,0.14,C('#465a58'));
      if(f.low<0.1 && f.high>7.7) landauEntrance(world,root,m,f);
      continue;
    }
    if(f.part===roofBridge){
      if(Math.abs(f.nz)<0.8) continue;
      for(const [low,high] of rows.slice(2)){
        const left=f.lo+0.40,right=f.hi-0.43;
        // The north opening wraps the elevated Koch link; split clear bays around its connection.
        if(f.nz<0) {
          const mid=f.lo+0.69*(f.hi-f.lo);
          open(left,mid-0.15,low,high,4,0.50);
          open(mid+0.15,right,low,high,2,0.45);
        } else open(left,right,low,high,5,0.56);
      }
      continue;
    }
    const connectorReturn = f.nx < -0.87 && f.nz > 0.36 && f.x > 237 && f.x < 243 &&
      f.z > -138 && f.z < -126 && f.L > 10 && f.L < 11;
    if (connectorReturn) {
      const left = 0.29, right = f.L - 0.32;
      open(left,right,0.10,3.43,5,0.48,C('#465a5e'));
      for (const [low, high] of rows.slice(1)) open(left,right,low,high,5,0.48);
      if (f.low < 0.09 && f.high > 3.43 && left >= f.lo && right <= f.hi) {
        const middle = (left + right) / 2;
        for (const u of [middle - 0.16, middle + 0.16]) {
          box(m.trim,f,u,1.06,-0.435,0.047,0.27,0.068,C('#acafa4'));
        }
      }
      continue;
    }
    if(f.L<7 || Math.abs(f.nz)<0.69) continue;
    const count=Math.max(1,Math.round(f.L/3.05)), step=f.L/count;
    for(let i=0;i<count;i++) {
      const left=i*step+0.17,right=(i+1)*step-0.17;
      for(const [low,high] of rows) {
        const tone=window.clone().multiplyScalar(0.9+0.17*hash1(i*17.9+low*3.06+f.z));
        open(left,right,low,high,1,0.73,tone);
      }
    }
  }
  for(const p of parts)horizontal(m,p,p.base>16?C('#aaa9a0'):C('#929991'));
  if(roofBridge) addFlatPoly(m.deck,roofBridge.ring,null,0.083,C('#a09e8d'));
}

function landauEntrance(world,root,m,f){
  if(typeof document!=='undefined'){
    const label=new THREE.Mesh(new THREE.PlaneGeometry(2.47,0.21),new THREE.MeshStandardMaterial({
      map:textTexture('RALPH LANDAU BUILDING',{w:768,h:74,font:'600 49px Arial, sans-serif',color:'#444940'}),
      alphaTest:0.35,roughness:0.86,
    }));
    label.name='Ralph Landau Building entrance lettering';
    label.position.set(...xyz(f,1.53,2.14,0.009));
    label.rotation.y=Math.atan2(f.nx,f.nz);
    root.add(label);
  }

  const sill=0.085, canopy=2.76, u=6.10, radius=1.00;
  const frameColor=C('#505654'), lens=C('#546a6d');
  const arch=Array.from({length:9},(_,i)=>{
    const theta=i*Math.PI/8;
    return [u-radius*Math.cos(theta),radius*Math.sin(theta)-0.13];
  });
  for(let i=1;i<arch.length;i++){
    const [a,da]=arch[i-1],[b,db]=arch[i];
    const v=(t,y,d)=>xyz(f,t,y,d);
    m.glass.quad(v(a,sill,da),v(b,sill,db),v(b,canopy-0.17,db),v(a,canopy-0.17,da),lens);
    m.trim.quad(v(a,canopy-0.17,da),v(b,canopy-0.17,db),v(b,canopy,db),v(a,canopy,da),frameColor);
    box(m.trim,f,a,1.39,da,0.045,2.60,0.047,frameColor);
    world.addRail(...xz(f,a,da),...xz(f,b,db),sill,canopy,0.12);
  }
  box(m.trim,f,arch.at(-1)[0],1.39,-0.13,0.045,2.60,0.047,frameColor);
  addFlatPoly(m.trim,arch.flatMap(([i,d])=>xz(f,i,d)),null,canopy,frameColor);
}

const shoreAxis=frame(295.56,159.34,0.913,-0.408);
const pavilionAxis=frame(360.90,129.30,0.911,-0.412);
const dockY=WATER_Y+0.59;

function sailingRoof(m,p){
  const f=pavilionAxis,w=6.15,back=-9.45,h=p.wallTop;
  const roof=C('#79847b'), ended=C('#a9a999');
  const aft=xyz(f,w/2,p.top,back-0.19),fore=xyz(f,w/2,p.top,0.19);
  roofQuad(m.roof,xyz(f,-0.23,h-0.11,back-0.19),aft,fore,xyz(f,-0.23,h-0.11,0.19),roof);
  roofQuad(m.roof,xyz(f,w+0.23,h-0.11,back-0.19),aft,fore,xyz(f,w+0.23,h-0.11,0.19),roof);
  m.stone.tri(...xyz(f,0,h,0),...xyz(f,w,h,0),...xyz(f,w/2,p.top,0),ended);
  m.stone.tri(...xyz(f,w,h,back),...xyz(f,0,h,back),...xyz(f,w/2,p.top,back),ended);
  p.roof='gable';
  p.gable={ox:f.x+f.tx*w/2,oz:f.z+f.tz*w/2,ax:f.nx,az:f.nz,hw:w/2};
}

function dockDinghy(m,f,u,d,i,reverse){
  const hull=C(i%9===0?'#aa855b':'#d4d5c5'), inside=C('#9caa9f');
  const deckTone=C('#e1e0d5'), cockpitTone=C('#aab3a8');
  const s=reverse?-1:1, y=dockY+0.46, bottomY=dockY+0.025, floorY=dockY+0.20;
  const shape=dinghyProfile();
  const local=points=>placedRing(points,u,d,reverse);
  const edge=local(shape.rim), keel=local(shape.bottom), cockpit=local(shape.cockpit);
  const ring=points=>points.flatMap(([a,b])=>xz(f,a,b));
  const v=(p,h)=>xyz(f,p[0],h,p[1]);
  // A tapered lower hull replaces the former vertical sides and solid cap.
  // Reverse-facing hulls have reversed winding but retain outward normals.
  for(let j=0;j<edge.length;j++){
    const k=(j+1)%edge.length;
    let q=[v(keel[j],bottomY),v(edge[j],y),v(edge[k],y),v(keel[k],bottomY)];
    if(s<0)q=q.reverse();
    m.stone.quad(...q,hull);
  }
  addFlatPoly(m.trim,ring(edge),[ring(cockpit)],y,deckTone);
  addWalls(m.trim,ring(cockpit),floorY,y,inside,-1);
  addFlatPoly(m.trim,ring(cockpit),null,floorY,cockpitTone);
  // A small central centerboard trunk and stern thwart read as an open
  // cockpit while preserving the same batched appearance/draw count.
  box(m.trim,f,u,floorY+.11,d+.19*s,.15,.22,.66,deckTone);
  box(m.trim,f,u,y-.045,d-1.03*s,.84,.09,.18,hull);
}

function sailingDock(world,m){
  const f=shoreAxis,len=159.2,width=11.28;
  const deck=rect(f,0,len,0,width);
  const timber=C('#a19982'), fascia=C('#746e5d');
  addFlatPoly(m.deck,deck,null,dockY,timber);
  addWalls(m.stone,deck,dockY-0.39,dockY,fascia,1);
  for(let u=0.23;u<len;u+=0.25){
    const shade=timber.clone().multiplyScalar(0.92+0.13*hash1(u*4.1));
    addFlatPoly(m.deck,rect(f,u-0.218,u,0.07,width-0.07),null,dockY+0.003,shade);
  }
  for(const d of [0.08,width-0.08])box(m.trim,f,len/2,dockY+0.013,d,len,0.061,0.15,fascia);
  for(const d of [0.30,width-0.30])for(let u=1.3;u<len-0.8;u+=7.63)box(m.trim,f,u,dockY+0.071,d,0.16,0.14,0.27,C('#5c6257'));
  const landing=rect(f,55.12,105.18,-1.99,0);
  addFlatPoly(m.deck,landing,null,dockY,timber);
  addWalls(m.stone,landing,dockY-0.39,dockY,fascia,1);
  const transitions=[{u:50.65,w:3.92,land:-13.26},{u:106.08,w:2.55,land:-12.93}];
  for(const {u,w,land} of transitions){
    const d0=land,d1=0.4;
    const height=(d)=>dockY*Math.max(0,Math.min(1,(d-d0)/(d1-d0)));
    const walkway=rect(f,u,u+w,d0,d1);
    roofQuad(m.deck,xyz(f,u,height(d0),d0),xyz(f,u+w,height(d0),d0),xyz(f,u+w,height(d1),d1),xyz(f,u,height(d1),d1),timber);
    for(const edge of [u,u+w]){
      for(let d=d0+0.14;d<d1;d+=1.28)box(m.trim,f,edge,height(d)+0.38,d,0.066,0.76,0.068,fascia);
      for(const h of [0.36,0.73])for(let d=d0;d<d1;d+=0.99){
        const depth=Math.min(1.0,d1-d);
        box(m.trim,f,edge,height(d+depth/2)+h,d+depth/2,0.056,0.055,depth,fascia);
      }
      world.addRail(...xz(f,edge,d0),...xz(f,edge,d1),dockY,0.7,0.115);
    }
    (world.extraGround??=[]).push((x,z)=>pip(x,z,walkway)?height((x-f.x)*f.nx+(z-f.z)*f.nz):null);
  }
  (world.extraGround??=[]).push((x,z)=>pip(x,z,deck)||pip(x,z,landing)?dockY:null);
  for(const [start,end,d,reverse] of [[2.0,24,2.2,false],[2.5,24,8.9,true],[29,61,8.8,true],[70,98,8.8,true],[125,155,8.7,true],[143,155,2.3,false]]){
    for(let u=start,i=0;u<end;u+=1.83,i++)dockDinghy(m,f,u,d+0.12*hash1(u),i,reverse);
  }
}

function sailing(world,root,parts,m){
  const plaster=C('#b6ad97'), darkRed=C('#7d3e38'), bayBlack=C('#414b46');
  for(const f of exposedFaces(world,parts)){
    const central=f.part.top>6;
    shell(m,f,m.stone,plaster);
    if(f.nz>0.71&&f.L>2.1)plane(m.stone,f,f.lo,f.hi,dockY,f.low,plaster);
    if(central&&f.nz>0.71&&f.L>2.1){
      pane(m,f,f.lo+0.57,f.hi-0.57,4.19,5.52,1,C('#66817e'),0.037,0.69);
      if(f.x>363)plane(m.trim,f,f.lo+0.34,f.hi-0.42,dockY+0.095,2.56,bayBlack,0.025);
    }else if(f.nz>0.71&&f.L>4.8){
      const count=Math.max(2,Math.round(f.L/3.85));
      const spacing=f.L/count;
      for(let n=0;n<count;n++){
        const c=spacing*(n+0.5),width=Math.min(2.59,spacing-0.52);
        if(c-width/2<f.lo||c+width/2>f.hi)continue;
        plane(m.trim,f,c-width/2,c+width/2,dockY+0.095,2.57,n%3===0?darkRed:bayBlack,0.024);
        if(n%3===0)for(let j=1;j<7;j++)box(m.trim,f,c-width/2+j*width/7,0.97,0.026,0.032,3.02,0.035,C('#935045'));
        box(m.trim,f,c,2.67,0.12,width+0.18,0.14,0.22,C('#928f80'));
      }
    } else if(f.L>4){
      const n=Math.max(1,Math.round(f.L/4.8));
      for(let j=0;j<n;j++){
        const u=f.L/n*(j+0.5);
        if(u-0.51<f.lo||u+0.51>f.hi)continue;
        pane(m,f,u-0.51,u+0.51,central?3.62:1.49,central?5.38:2.83,1,C('#697f7a'),0.028,0.62);
      }
    }
    if(!central&&f.high>3.7)box(m.trim,f,(f.lo+f.hi)/2,f.high-0.12,0.06,f.hi-f.lo,0.19,0.22,C('#918e81'));
  }
  for(const p of parts){
    if(p.top>6){sailingRoof(m,p);continue;}
    horizontal(m,p,p.cx<354?C('#575f5b'):C('#babbb1'));
    const ix=p.cx<354?4:2;
    for(let i=0;i<4;i++){
      const a=(ix+i*2)%8,b=(a+2)%8;
      if(i===3)continue;
      const x=p.ring[a],z=p.ring[a+1],dx=p.ring[b]-x,dz=p.ring[b+1]-z;
      const len=Math.hypot(dx,dz),r=frame(x,z,dx/len,dz/len),rail=C('#727c74');
      for(const y of [p.top+0.44,p.top+0.94])box(m.trim,r,len/2,y,0,len,0.058,0.058,rail);
      for(let q=0.09;q<len;q+=1.29)box(m.trim,r,q,p.top+0.48,0,0.067,0.96,0.064,rail);
      world.addRail(x,z,x+dx,z+dz,p.top,p.top+0.97,0.12);
    }
  }
  sailingDock(world,m);
}

export function buildCampusRiverDetails(world){
  const root=new THREE.Group();
  root.name='Cambridge riverfront reference exteriors';
  world.group.add(root);
  buildCambridgeWaterfront(world,world.group);
  const buildings=[['48','Ralph M. Parsons Laboratory',parsons],['50','Walker Memorial',walker],
    ['51','Walter C. Wood Sailing Pavilion',sailing],['54','Green Building',green],
    ['57','Alumni Pool',pool],['66','Landau Building',landau]];
  for(const [ref,name,build] of buildings){
    const parts=world.byRef.get(ref)?.parts;
    if(!parts?.length)continue;
    const group=new THREE.Group();
    group.name=`${ref} ${name}`;
    root.add(group);
    const buffers=makeBuffers();
    build(world,group,parts,buffers);
    finish(world,group,buffers);
  }
}
