import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {bexleyLandform,segDist} from '../js/bexley-landform.mjs';
const d=JSON.parse(readFileSync(new URL('../campus.json',import.meta.url),'utf8'));
const tri=bexleyLandform(d);
test('Bexley landform rises to documented plinth without abrupt steps',()=>{
 assert.ok(tri.length>500&&tri.length<2500);
 assert.ok(Math.max(...tri.flat().map(p=>p[1]))>=.55);
 const heights=new Map();
 for(const t of tri)for(let i=0;i<3;i++){
  const p=t[i],q=t[(i+1)%3],key=p[0]+','+p[2];
  assert.ok(p[1]>=0&&p[1]<=.61);
  if(heights.has(key))assert.equal(heights.get(key),p[1]);
  heights.set(key,p[1]);
  assert.ok(Math.abs(p[1]-q[1])<=.101*Math.hypot(p[0]-q[0],p[2]-q[2]));
 }
});
test('all raised vertices avoid mapped paths and tree trunks',()=>{
 const vertices=[...new Map(tri.flat().filter(p=>p[1]>.00001).map(p=>[p[0]+','+p[2],p])).values()];
 const roads=d.R.filter(r=>{
  const p=r.p,x=p.filter((_,i)=>!(i%2)),z=p.filter((_,i)=>i%2);
  return Math.min(...x)<-80&&Math.max(...x)>-180&&Math.min(...z)<165&&Math.max(...z)>65;
 });
 for(const [x,y,z] of vertices){
  for(const r of roads)for(let i=0;i+3<r.p.length;i+=2)
   assert.ok(segDist(x,z,r.p[i],r.p[i+1],r.p[i+2],r.p[i+3])>=(r.w??2.4)/2+1.5-1e-6);
  for(let i=0;i<d.T.length;i+=2)assert.ok(Math.hypot(x-d.T[i],z-d.T[i+1])>=.8-1e-6);
 }
});