import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BREAKERSPACE_CASE,breakerStations,drawBreakerPanel,drawBreakerHeader} from '../js/breaker-exhibit.mjs';
test('three original exhibit panels fit entirely within the existing recess',()=>{
 const [l,r]=BREAKERSPACE_CASE, stations=breakerStations(l,r);
 assert.equal(stations.length,3);
 for(const [i,s] of stations.entries()) {
   assert.ok(s.x-s.width/2>=l && s.x+s.width/2<=r);
   if(i)assert.ok(stations[i-1].x+stations[i-1].width/2<s.x-s.width/2);
   assert.match(s.subtitle,/^Illustration/);
 }
 assert.deepEqual(stations.map(s=>s.type),['fibres','lattice','fracture']);
});
test('each procedural exhibit paints without external image data and identifies itself',()=>{
 for(const s of breakerStations(...BREAKERSPACE_CASE)) {
   const labels=[], calls=[];
   const g=new Proxy({fillText(...a){labels.push(a[0]);},fillRect(...a){calls.push(a)}},{get(t,k){return k in t?t[k]:(()=>{});}});
   drawBreakerPanel(g,640,384,s);
   assert.deepEqual(labels,[s.label,s.subtitle]);
   assert.ok(calls.length>=3);
 }
});
test('header identifies the real space and room number',()=>{
 const labels=[],g={fillRect(){},fillText(t){labels.push(t)}};
 drawBreakerHeader(g,1536,128);
 assert.match(labels[0],/BREAKERSPACE/);
 assert.match(labels[1],/8-102/);
});
