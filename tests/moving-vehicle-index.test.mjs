import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { rebuildMovingCells, movingCandidates, sweepMoving } from '../js/moving-vehicle-index.mjs';
import { actorFootprint, overlapsVehicle, vehicleContact } from '../js/vehicle-contact.js';

const reach = actorFootprint(.5);
test('moving candidates maintain original order and reduce calls using actual road positions',()=>{
  const roads=JSON.parse(readFileSync(new URL('../campus.json',import.meta.url),'utf8')).R.filter(r=>['primary','secondary','tertiary','trunk','residential','unclassified','motorway'].includes(r.k));
  const cars=Array.from({length:90},(_,i)=>{
    const r=roads[(i*71)%roads.length], k=Math.floor(r.p.length/4)*2;
    return {x:r.p[k],z:r.p[k+1],y:0,hx:0,hz:1,kind:i%8===0?'bus':'sedan'};
  });
  const cells=new Map();rebuildMovingCells(cells,cars);
  let previousCalls=0,nextCalls=0;
  for(let x=-800;x<600;x+=13)for(let z=-400;z<600;z+=17){
    const p={x,z};
    let prev=null,next=null;
    for(const c of cars){previousCalls++;if(overlapsVehicle(c.kind,c,p,0,reach,1.75)){prev=c;break;}}
    for(const i of movingCandidates(cells,p,p,reach.reach)){nextCalls++;const c=cars[i];if(overlapsVehicle(c.kind,c,p,0,reach,1.75)){next=c;break;}}
    assert.equal(next,prev);
  }
  assert.ok(nextCalls < previousCalls*.05);
  console.log(`moving overlap calls: ${previousCalls} → ${nextCalls}`);
});
test('sweep rechecks later cars after correction, matches original sequential pass',()=>{
  const cars=Array.from({length:90},(_,i)=>({x: (i%10)*4, z:Math.floor(i/10)*5,y:0,hx:0,hz:1,kind:i%11===0?'bus':'sedan'}));
  // Include negative cells and points near cell boundaries.
  for(const c of cars){c.x-=18;c.z-=17;}
  const cells=new Map();rebuildMovingCells(cells,cars);
  const testActor=actorFootprint(.5,1.2);
  const step=(p,start,c)=>{const result=vehicleContact(c.kind,c,p,start,0,testActor,1.75);if(result){p.x+=result.nx*result.correction;p.z+=result.nz*result.correction;}return result;};
  for(let x=-20;x<25;x+=1.7)for(let z=-20;z<25;z+=1.3){
    const start={x,z},a={x:x+2,z:z-1},b={...a};
    let expected=null;
    for(const c of cars) expected=step(a,start,c)||expected;
    const actual=sweepMoving(cells,cars,b,start,testActor.reach,c=>step(b,start,c));
    assert.deepEqual(actual,expected);assert.deepEqual(b,a);
  }
  // Rebuilding moves a previously-indexed car into the new lookup cell.
  const old=cars[0];old.x=200;old.z=200;rebuildMovingCells(cells,cars);
  assert.ok(movingCandidates(cells,{x:200,z:200},{x:200,z:200},.5).includes(0));
});
