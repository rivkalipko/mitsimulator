import assert from 'node:assert/strict';
import {test} from 'node:test';
import {modeledEntry,atModeledEntry,landingDescription,waypointArrivalDescription} from '../js/map-entry-guidance.js';

const landmarks={lobby7:{x:100,z:200}};
const world={bcsAtrium:{entrance:{x:40,z:-290,level:1.04}}};
test('only modeled interactive entries have guidance',()=>{
 const l=modeledEntry('7',landmarks,world),a=modeledEntry('46',landmarks,world);
 assert.deepEqual([l.x,l.z],[100,200]);assert.deepEqual([a.x,a.z,a.level],[40,-290,1.04]);
 assert.equal(modeledEntry('10',landmarks,world),null);assert.equal(modeledEntry('46',landmarks,{}),null);
});
test('Lobby 7 uses exact existing interaction radius and max height',()=>{
 const entry=modeledEntry('7',landmarks,world);
 assert(atModeledEntry({x:104.49,z:200,y:2.99},entry));
 assert(!atModeledEntry({x:104.5,z:200,y:0},entry));
 assert(!atModeledEntry({x:100,z:200,y:3},entry));
 assert(!atModeledEntry({x:100,z:200},entry));
});
test('atrium uses actual landing floor tolerance',()=>{
 const entry=modeledEntry('46',landmarks,world);
 assert(atModeledEntry({x:43,z:-290,y:1.04},entry));
 assert(!atModeledEntry({x:43.4,z:-290,y:1.04},entry));
 assert(!atModeledEntry({x:40,z:-290,y:2},entry));
 assert(!atModeledEntry({x:40,z:-290,y:0},entry));
});
test('description never promises access to an out-of-range landing or unmodeled building',()=>{
 const entry=modeledEntry('7',landmarks,world);
 assert.match(landingDescription({x:100,z:200,y:1},entry,'7',true),/Use Action/);
 assert.match(landingDescription({x:108,z:200,y:0},entry,'7'),/walk closer/);
 assert.match(landingDescription({x:0,z:0,y:0},null,'32'),/interior access not implied/);
 assert.equal(landingDescription({x:0,z:0,y:0},null,''),'Outdoor waypoint.');
});

// mapLanding integrates simulator collision checks; its branch logic is
// exercised using mocked world/traffic in the integration check.

test('landing height at threshold suppresses misleading interaction',()=>{
 const entry=modeledEntry('46',landmarks,world);
 const selected={x:40,z:-290,y:1.63,entry,ref:'46'};
 const prompt={key:'E',text:'Enter the Building 46 atrium'};
 assert.match(waypointArrivalDescription(selected,selected,prompt,true),/Use Action/);
 assert.doesNotMatch(waypointArrivalDescription({...selected,y:1.78},selected,prompt,true),/Use Action/);
});
test('relocation retains waypoint identity and gives honest nearby guidance',()=>{
 const entry=modeledEntry('7',landmarks,world), waypoint={x:100,z:200,y:1,entry,ref:'7',name:'Lobby 7'};
 const description=waypointArrivalDescription({x:115,z:200,y:1},waypoint,null,true);
 assert.match(description,/Arrived nearby/);assert.equal(waypoint.name,'Lobby 7');assert.equal(waypoint.x,100);
});
test('no Action promise when run, incompatible mode or another interaction takes priority',()=>{
 const entry=modeledEntry('7',landmarks,world), waypoint={x:100,z:200,y:1,entry,ref:'7'};
 const prompt={key:'E',text:'Enter Lobby 7 and the Infinite Corridor'};
 assert.doesNotMatch(landingDescription(waypoint,entry,'7'),/Use Action/);
 assert.doesNotMatch(waypointArrivalDescription(waypoint,waypoint,prompt,false),/Use Action/);
 assert.doesNotMatch(waypointArrivalDescription(waypoint,waypoint,{key:'E',text:'Talk to Tim'},true),/Use Action/);
 assert.match(waypointArrivalDescription(waypoint,waypoint,prompt,true),/Use Action/);
});
