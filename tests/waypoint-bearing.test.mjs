import assert from 'node:assert/strict';
import {waypointBearing,waypointDistance} from '../js/waypoint-bearing.js';
import {test} from 'node:test';

const zero={x:0,z:0};
test('north-up camera: ahead, right, behind and left',()=>{
  for(const [point,expect] of [[{x:0,z:-50},'Ahead'],[{x:50,z:0},'Right'],[{x:0,z:50},'Behind'],[{x:-50,z:0},'Left']]) assert.equal(waypointBearing(zero,point,0).direction,expect);
});
test('camera rotation and diagonal sectors',()=>{
  assert.equal(waypointBearing(zero,{x:40,z:0},-Math.PI/2).direction,'Ahead');
  assert.equal(waypointBearing(zero,{x:30,z:-30},0).direction,'Ahead right');
  assert.equal(waypointBearing(zero,{x:-30,z:-30},0).direction,'Ahead left');
  assert.equal(waypointBearing(zero,{x:30,z:30},0).direction,'Behind right');
});
test('relative flight position, direct horizontal distance independent of height',()=>{
  const target={x:30,z:40,y:0};
  assert.equal(waypointBearing(zero,target,0).metres,50);
  assert.equal(waypointBearing({x:20,z:40,y:200},target,0).metres,10);
  assert.equal(waypointBearing({x:30,z:40,y:200},target,0).near,true);
});
test('missing coordinates and near threshold',()=>{
  assert.equal(waypointBearing(zero,null,0),null);
  assert.equal(waypointBearing(zero,{x:Infinity,z:0},0),null);
  assert.equal(waypointBearing(zero,{x:3,z:0},0).direction,'Here');
  assert.equal(waypointBearing(zero,{x:4,z:0},0).near,false);
});
test('formatted horizontal distance',()=>{
  assert.equal(waypointDistance(23.8),'24 m');
  assert.equal(waypointDistance(1500),'1.5 km');
});
