import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { presidentsGardenMulch,presidentsGardenPlants,ringContains,ringEdgeDistance,segmentDistance } from '../js/presidents-garden-layout.mjs';
const data=JSON.parse(readFileSync(new URL('../campus.json',import.meta.url)));
test("President's Garden planting clusters stay clear of mapped edges, tree trunks and paths",()=>{
 const p=data.A.find(a=>a.n==="President's Garden").p, plants=presidentsGardenPlants(data);
 assert.ok(plants.length>20 && plants.length<=55);
 assert.deepEqual(plants,presidentsGardenPlants(data));
 assert.deepEqual(new Set(plants.map(p=>p.kind)),new Set(['shrub','hosta','flower']));
 for(const {x,z,r} of plants){
  assert.ok(ringContains(x,z,p)&&ringEdgeDistance(x,z,p)>=1.1);
  for(let i=0;i<data.T.length;i+=2)assert.ok(Math.hypot(data.T[i]-x,data.T[i+1]-z)>=r+.7-1e-8);
  for(const road of data.R)for(let i=0;i<road.p.length-2;i+=2)
    assert.ok(segmentDistance(x,z,...road.p.slice(i,i+4))>=(road.w||2)/2+r+.55-1e-8);
 }
});
test('missing or invalid mapped garden produces no plantings',()=>{
 assert.deepEqual(presidentsGardenPlants({}),[]);
 assert.deepEqual(presidentsGardenPlants({A:[{n:"President's Garden",p:[0,0,1,NaN,2,1]}]}),[]);
});


test('schematic mulch tiles remain bounded by garden and mapped walks',()=>{
 const p=data.A.find(a=>a.n==="President's Garden").p;
 const t=presidentsGardenMulch(data);
 assert.ok(t.length>1000&&t.length<5000);
 assert.deepEqual(t,presidentsGardenMulch(data));
 const near=data.R.filter(r=>r.p.some((x,i)=>i%2===0&&x>-95&&x<45&&r.p[i+1]>-75&&r.p[i+1]<65));
 for(const tri of t)for(const [x,z] of tri) {
   assert.ok(ringContains(x,z,p)&&ringEdgeDistance(x,z,p)>.30);
   for(const r of near)for(let i=0;i<r.p.length-2;i+=2)
     assert.ok(segmentDistance(x,z,...r.p.slice(i,i+4))>=(r.w||2)/2+.30-1e-8);
 }
 assert.deepEqual(presidentsGardenMulch({}),[]);
});
