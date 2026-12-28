import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lavoisierPortal } from '../js/lavoisier-portal.mjs';
import { killianPanelFaces } from '../js/killian-friezes.js';
const data=JSON.parse(readFileSync(new URL('../campus.json',import.meta.url),'utf8'));
const pavilions=data.B.filter(b=>['1','2','3','4'].includes(b.ref)&&Math.abs(b.h-24)<.1);
const byRef=new Map(pavilions.map(b=>[b.ref,{parts:[{...b,ring:b.p,base:b.m||0,top:b.h,wallTop:b.h}]}]));
const faces=killianPanelFaces(byRef,{x:.410,z:.912});
test('only Lavoisier court-facing pavilion receives the photo-backed portal',()=>{
 const planned=faces.map(f=>[f,lavoisierPortal(f,data.R)]).filter(([,p])=>p);
 assert.equal(planned.length,1);
 const [f,p]=planned[0];assert.equal(f.ref,'4');assert.equal(f.side,'west');
 assert(Math.abs(f.x-111.3)<.2&&Math.abs(f.z-78.75)<.2);
 assert(p.landing>3.6&&p.landing<3.9&&p.toe>6.4&&p.toe<6.7);
 assert(p.columns[1]+p.radius*1.4<p.width/2);
 assert(p.columnH+p.threshold+3.32<p.facadeTop);
 assert(p.threshold/p.steps<.22);
 assert.equal(lavoisierPortal(f,[]),null);
});
test('active landmark renderer uses solid landing and steps and original name panel',()=>{
 const s=readFileSync(new URL('../js/landmarks.js',import.meta.url),'utf8');
 assert(s.includes('lavoisierPortal(face,world.data.R)'));
 assert(s.includes('solid(0,p.landing/2,y0/2,p.width,y0,p.landing,shade,true)'));
 assert(s.includes('solid(0,p.landing+(k-.5)*going,top/2,p.width,top,going,k%2?cream:shade,true)'));
 assert(s.includes('ink(face,lowerY,face.w-.34,1.37,.147,false)'));
});
