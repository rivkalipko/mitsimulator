import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {kresgeCurtainPlan,KRESGE_GLASS_SEGMENTS,KRESGE_TRANSOMS,kresgeGridOpacity,kresgeGlassTone} from '../js/kresge-curtain-wall.mjs';
const campus=JSON.parse(readFileSync(new URL('../campus.json',import.meta.url),'utf8'));
const r=campus.B.find(b=>b.ref==='W16'&&b.h===16.1).p,n=r.length/2;
let T,A=0;
for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)for(let k=j+1;k<n;k++){
  const area=Math.abs((r[j*2]-r[i*2])*(r[k*2+1]-r[i*2+1])-(r[k*2]-r[i*2])*(r[j*2+1]-r[i*2+1]))/2;
  if(area>A){A=area;T=[i,j,k];}
}
const P=T.map(i=>r.slice(i*2,i*2+2)),[a,b,c]=P,sq=p=>p[0]**2+p[1]**2;
const d=2*(a[0]*(b[1]-c[1])+b[0]*(c[1]-a[1])+c[0]*(a[1]-b[1]));
const ox=(sq(a)*(b[1]-c[1])+sq(b)*(c[1]-a[1])+sq(c)*(a[1]-b[1]))/d;
const oz=(sq(a)*(c[0]-b[0])+sq(b)*(a[0]-c[0])+sq(c)*(b[0]-a[0]))/d;
const rc=Math.hypot(a[0]-ox,a[1]-oz),H=16.5,h0=(rc*rc-H*H)/(2*H),R=H+h0;
const roof=(x,z)=>Math.sqrt(Math.max(0,R*R-(x-ox)**2-(z-oz)**2))-h0+.05;
test('actual Kresge triangle retains exact original inset collision ring and 72 fitted faces',()=>{
  const p=kresgeCurtainPlan(P,roof),gx=(P[0][0]+P[1][0]+P[2][0])/3,gz=(P[0][1]+P[1][1]+P[2][1])/3,old=[];
  for(let e=0;e<3;e++)for(let s=0;s<24;s++){
    const t=s/24,[a,b]=[P[e],P[(e+1)%3]],x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;
    const dx=gx-x,dz=gz-z,L=Math.hypot(dx,dz);
    old.push(x+dx/L*1.8,z+dz/L*1.8);
  }
  assert.equal(KRESGE_GLASS_SEGMENTS,24);
  assert.deepEqual(p.ring,old);assert.equal(p.faces.length,72);
  assert.ok(p.faces.every(f=>Math.abs(Math.hypot(f.nx,f.nz)-1)<1e-10));
  assert.ok(p.faces.every(f=>((gx-f.a.x)*f.nx+(gz-f.a.z)*f.nz)<0));
  for(const f of p.faces)assert.ok(Math.abs(f.a.h-(roof(f.a.x,f.a.z)-.099))<1e-8);
});
test('arch mullions are clipped to height and off-center visual doors face chapel',()=>{
  const p=kresgeCurtainPlan(P,roof);
  assert.equal(p.front,1);assert.deepEqual(p.doors.map(d=>[d.e,d.k]),[[1,5],[1,6]]);
  assert.deepEqual(KRESGE_TRANSOMS,[3.05,6.05,9.05]);
  assert.ok(p.bars.length<300);
  assert.ok(p.bars.every(b=>b.b[1]>=b.a[1]&&b.a[1]>=0&&Math.hypot(...b.b.map((v,i)=>v-b.a[i]))>.001));
  assert.equal(kresgeGridOpacity(17),1);
  assert.ok(kresgeGridOpacity(51)<.6&&kresgeGridOpacity(51)>.4);
  assert.ok(kresgeGridOpacity(100)<.1);
});
test('active landmark uses real arch curtain and keeps prior roof/inner collider and separate material',()=>{
  const l=readFileSync(new URL('../js/landmarks.js',import.meta.url),'utf8'),k=l.slice(l.indexOf('// ---------------- Kresge Auditorium'),l.indexOf('// ---------------- Green Building'));
  assert.match(k,/kresgeCurtainPlan\(P,roofHeight\), glassRing=curtain.ring/);
  assert.match(k,/Kresge fitted reflective curtain wall/);assert.match(k,/Kresge arched stainless mullions/);
  assert.doesNotMatch(k,/world.facadeMats.glass/);
  assert.match(k,/1.0-0.92\*smoothstep\(uKresgeGridNear,uKresgeGridFar,length\(vViewPosition\)\)/);
  assert.match(k,/synthetic\(world, \{ ...identity, ring: glassRing \}\)/);
  assert.match(k,/baseHeight: \(x, z\) => roofHeight\(x, z\) - thickness/);
  assert.match(k,/const N = 30, thickness = 0.18/);
});

test('schematic foyer and sky glass gradients remain bounded and neutral, not repetitive blinds',()=>{
  let min=1,max=0;
  for(let e=0;e<3;e++)for(let u=0;u<=48;u+=.25)for(let y=0;y<=16.5;y+=.25){
    const rgb=kresgeGlassTone(e,u,y);
    for(const c of rgb){assert.ok(c>.15&&c<.48);min=Math.min(min,c);max=Math.max(max,c);}
    assert.ok(Math.max(...rgb)-Math.min(...rgb)<.15);
    const next=kresgeGlassTone(e,u+.001,y+.001);
    assert.ok(Math.max(...rgb.map((v,i)=>Math.abs(v-next[i])))<.001);
  }
  assert.ok(max-min>.12);
  const top=kresgeGlassTone(1,12,12),low=kresgeGlassTone(1,12,1);
  assert.ok(top[2]>top[0]&&low[0]>low[2]);
  const l=readFileSync(new URL('../js/landmarks.js',import.meta.url),'utf8'),k=l.slice(l.indexOf('// ---------------- Kresge Auditorium'),l.indexOf('// ---------------- Green Building'));
  assert.match(k,/kresgeGlassTone\(f.e,\(f.k\+v\[3\]\)\*2,v\[1\]\)/);
  assert.match(k,/roughness:\.16,metalness:\.20,envMapIntensity:1\.45/);
  assert.doesNotMatch(k,/CubeCamera|PMREMGenerator|RenderTarget/);
});