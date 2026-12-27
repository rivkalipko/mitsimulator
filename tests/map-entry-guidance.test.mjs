import assert from 'node:assert/strict';
import {test} from 'node:test';
import {modeledEntry,atModeledEntry,landingDescription} from '../js/map-entry-guidance.js';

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
 assert.match(landingDescription({x:100,z:200,y:1},entry,'7'),/Use Action/);
 assert.match(landingDescription({x:108,z:200,y:0},entry,'7'),/walk closer/);
 assert.match(landingDescription({x:0,z:0,y:0},null,'32'),/interior access not implied/);
 assert.equal(landingDescription({x:0,z:0,y:0},null,''),'Outdoor waypoint.');
});

// mapLanding integrates simulator collision checks; its branch logic is
// exercised using mocked world/traffic in the integration check.
