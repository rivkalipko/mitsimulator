import {test} from 'node:test';
import assert from 'node:assert/strict';
import { LOBBY10_INTERIOR_START,lobby10InteriorDoorNear,lobby10ExteriorDoorNear,lobby10ExteriorArrival } from '../js/lobby10-passage.mjs';

test('inside arrival faces north toward the Infinite Corridor and not the exit trigger',()=>{
 const [x,z,heading]=LOBBY10_INTERIOR_START;
 assert.equal(x,111);assert.ok(z>2 && z<10.65);
 assert.ok(Math.cos(heading)<-.99);
 assert.equal(lobby10InteriorDoorNear({x,z,y:0}),false);
 assert.equal(lobby10InteriorDoorNear({x:111,z:12.8,y:0}),true);
 assert.equal(lobby10InteriorDoorNear({x:119.4,z:12.8,y:0}),false);
 assert.equal(lobby10InteriorDoorNear({x:111,z:12.8,y:3}),false);
});
test('outside threshold follows the given rotated facade frame and excludes roof or side bays',()=>{
 const door={x:40,z:80,ux:.410,uz:Math.sqrt(1-.410**2)};
 const point=(d,t,y=.9)=>({x:door.x+d*door.ux-t*door.uz,z:door.z+d*door.uz+t*door.ux,y});
 assert.equal(lobby10ExteriorDoorNear(point(0,0),door),true);
 assert.equal(lobby10ExteriorDoorNear(point(2.5,1.2),door),true);
 assert.equal(lobby10ExteriorDoorNear(point(9,0),door),false);
 assert.equal(lobby10ExteriorDoorNear(point(0,3.2),door),false);
 assert.equal(lobby10ExteriorDoorNear(point(0,0,27),door),false);
 assert.equal(lobby10ExteriorDoorNear(point(-3,0),door),false);
 assert.equal(lobby10ExteriorDoorNear(point(0,0),null),false);
});
test('outside arrival is beyond the portico stairs and faces outward',()=>{
 const door={x:40,z:80,ux:.6,uz:.8};
 const target=lobby10ExteriorArrival(door);
 assert.ok(Math.abs(target.x-42.1)<1e-9);
 assert.ok(Math.abs(target.z-82.8)<1e-9);
 assert.ok(Math.abs(Math.sin(target.heading)-door.ux)<1e-9);
 assert.ok(Math.abs(Math.cos(target.heading)-door.uz)<1e-9);
 assert.equal(lobby10ExteriorDoorNear({...target,y:0},door),true);
});
