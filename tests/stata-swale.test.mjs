import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {swalePlants} from '../js/stata-swale-layout.mjs';
import {ringContains,ringEdgeDistance,segmentDistance} from '../js/presidents-garden-layout.mjs';
const campus=JSON.parse(readFileSync(new URL('../campus.json',import.meta.url),'utf8'));
test('Stata Swale representative plants are bounded and remain clear of mapped circulation',()=>{
 const a=swalePlants(campus),p=campus.A.find(a=>a.n==='Stata Center Swale').p;
 assert.ok(a.length>=40&&a.length<=110);
 assert.deepEqual(a,swalePlants(campus));
 assert.deepEqual(new Set(a.map(v=>v.kind)),new Set(['inkberry','oats','iris','fern']));
 for(const {x,z,r} of a){
   assert.ok([x,z,r].every(Number.isFinite)&&r<=.55);
   assert.ok(ringContains(x,z,p)&&ringEdgeDistance(x,z,p)>=1-1e-9);
   for(const road of campus.R)for(let i=0;i<road.p.length-2;i+=2)
     assert.ok(segmentDistance(x,z,...road.p.slice(i,i+4))+1e-9>=(road.w||2.4)/2+1.1);
 }
});
test('Missing garden data and overlapping path are handled conservatively',()=>{
 assert.deepEqual(swalePlants({}),[]);
 const data={A:[{n:'Stata Center Swale',p:[0,0,10,0,10,10,0,10]}],R:[{w:30,p:[0,5,10,5]}]};
 assert.deepEqual(swalePlants(data),[]);
});
