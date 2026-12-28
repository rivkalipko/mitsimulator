import test from 'node:test';
import assert from 'node:assert/strict';
import { MASS_AVE_SURVEY, MASS_AVE_SOURCE, massAveSectionAt, projectedMassAvePoint, measuredMassAveLaneCenters, massAvePilotProfileAt, MASS_AVE_PILOT_SPINE, massAvePilotAt, massAvePilotLaneCenters, massAveRoadSections, massAveStripTriangles, massAveTrafficOffset } from '../js/mass-ave-survey.mjs';
test('survey retains geographic calibration and actual asymmetric paved width',()=>{
  assert.deepEqual(projectedMassAvePoint(-71.09218,42.35962),[0,0]);
  assert.equal(MASS_AVE_SOURCE.roadObjectId,205);
  for(const p of MASS_AVE_SURVEY){
    assert.ok(p.eastEdge-p.westEdge>17&&p.eastEdge-p.westEdge<20);
    assert.ok(p.westEdge<p.westBikeInner&&p.westBikeInner<p.westGeneralOuter);
    assert.ok(p.westGeneralOuter<p.centerWest&&p.centerWest<p.centerEast);
    if(p.eastGeneralOuter!==null)assert.ok(p.centerEast<p.eastGeneralOuter&&p.eastGeneralOuter<p.eastEdge);
    assert.ok(Object.isFrozen(p));
  }
});
test('interpolation is bounded, exact at samples and retains unknowns',()=>{
  assert.equal(massAveSectionAt(-100),null);
  assert.equal(massAveSectionAt(46),null);
  assert.equal(massAveSectionAt(NaN),null);
  for(const p of MASS_AVE_SURVEY)assert.equal(massAveSectionAt(p.z),p);
  const m=massAveSectionAt((-44.2-32.75)/2);
  assert.ok(Math.abs(m.westEdge-(-7.475))<1e-6);
  assert.equal(massAveSectionAt(0).eastGeneralOuter,null);
  assert.equal(measuredMassAveLaneCenters(massAveSectionAt(0)).northbound,null);
});
test('ordinary and reserved lane centers do not share the same cross section',()=>{
  for(const p of MASS_AVE_SURVEY){
    const c=measuredMassAveLaneCenters(p);
    assert.ok(c.southbound>p.westGeneralOuter&&c.southbound<p.centerWest);
    assert.ok(c.southboundBus>p.westBikeInner&&c.southboundBus<p.westGeneralOuter);
    if(c.northbound!==null)assert.ok(c.northbound>p.centerEast&&c.northbound<p.eastGeneralOuter);
  }
});

test('pilot remains bounded within original route, fully tapers at anchors',()=>{
  const road={name:'Massachusetts Avenue',w:13,k:'primary'};
  for(const z of [-49,51.9]){
    const p=massAvePilotProfileAt(z);
    assert.equal(p.weight,0);
    assert.equal(p.westEdge,-6.5);
    assert.equal(p.eastEdge,6.5);
  }
  assert.equal(massAvePilotProfileAt(-58.7),null);
  assert.equal(massAvePilotProfileAt(63.7),null);
  for(const [x,z]of MASS_AVE_PILOT_SPINE.slice(1,-1)){
    const p=massAvePilotAt(road,x,z);
    assert.ok(p);
    assert.equal(massAvePilotAt(road,x+2,z),null);
    assert.equal(massAvePilotAt({...road,name:'Other'},x,z),null);
  }
});
test('conservative east lane center never intersects known bike outline',()=>{
  for(const s of MASS_AVE_SURVEY){
    const p=massAvePilotProfileAt(s.z), c=massAvePilotLaneCenters(p);
    assert.ok(c.southbound>p.westGeneralOuter&&c.southbound<p.centerWest);
    if(c.northbound!==null&&p.eastBikeInner!==null)assert.ok(c.northbound+1.1<=p.eastBikeInner);
    if(p.eastBikeOuter!==null)assert.ok(c.northboundBike>p.eastBikeInner&&c.northboundBike<p.eastBikeOuter);
  }
  assert.equal(massAvePilotLaneCenters(massAvePilotProfileAt(28)).northbound,null);
});

import { readFileSync } from 'node:fs';
const data=JSON.parse(readFileSync(new URL('../campus.json',import.meta.url),'utf8'));
test('real pilot road ways share exact end sections, no other ways selected',()=>{
 const roads=data.R.filter(r=>massAveRoadSections(r));
 assert.equal(roads.length,4);
 const sections=roads.map(massAveRoadSections).sort((a,b)=>a[0].z-b[0].z);
 for(let i=1;i<sections.length;i++){
   assert.deepEqual(sections[i-1].at(-1),sections[i][0]);
 }
 for(const s of sections){
   const tris=massAveStripTriangles(s,p=>p.westEdge,p=>p.eastEdge);
   assert.equal(tris.length,2*(s.length-1));
   for(const q of tris)assert.ok(q.every(Number.isFinite));
 }
});
test('painted and approximate lane centers retain clearance within sampled corridor',()=>{
 const roads=data.R.filter(r=>massAveRoadSections(r));
 for(const r of roads)for(const p of massAveRoadSections(r)){
   if(p.weight<.999)continue;
   const west=-massAveTrafficOffset(r,p.x,p.z,1),east=massAveTrafficOffset(r,p.x,p.z,-1);
   const wb=-massAveTrafficOffset(r,p.x,p.z,1,true),eb=massAveTrafficOffset(r,p.x,p.z,-1,true);
   assert.ok(Math.min(west-p.westGeneralOuter,p.centerWest-west,east-p.centerEast,(p.eastGeneralOuter??p.eastBikeInner??p.eastEdge)-east)>1.3);
   assert.ok(Math.min(wb-p.westEdge,p.westBikeInner-wb,eb-(p.eastBikeInner??p.eastGeneralOuter??p.centerEast),p.eastEdge-eb)>.7);
 }
});
test('active pilot rendering, footway carve, ground grid and traffic share the measured profile',()=>{
 const read=path=>readFileSync(new URL('../js/'+path,import.meta.url),'utf8');
 const world=read('world.js'),fixtures=read('fixture-clearance.js'),traffic=read('traffic.js'),actors=read('actors.js');
 assert.match(world,/const massAve = massAveRoadSections\(r\)/);
 assert.match(world,/strip\(carriageway,p=>p\.westEdge,p=>p\.eastEdge/);
 assert.equal((world.match(/const survey=massAveRoadSections\(r\)/g)||[]).length,2);
 assert.match(fixtures,/massAveRoadSections\(road\)/);
 assert.match(traffic,/massAveTrafficOffset\(road,x,z,dz,bike\)/);
 assert.match(traffic,/this\.laneOffset\(road, x, dx \* dir, true, z, dz \* dir\)/);
 assert.match(actors,/this\.t\.laneOffset\(r, x, dx, true, z, dz\)/);
});
