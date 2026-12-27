import test from 'node:test';
import assert from 'node:assert/strict';
import { BIKE_CIRCUIT,resolveBikeCircuit,bikeCheckpointReached } from '../js/bike-circuit.js';
const directory=BIKE_CIRCUIT.map((p,i)=>({...p,x:i*100,z:i*10}));
test('resolve mapped circuit in fixed order at tested outdoor landing heights',()=>{
  const route=resolveBikeCircuit([...directory].reverse(),p=>({x:p.x+3,z:p.z,y:1}));
  assert.deepEqual(route.map(p=>p.ref),['W79','W20','32','E14']);
  assert.equal(route[1].x,103); assert.equal(route[1].y,1);
});
test('reject missing, unsafe, nonfinite or overlapping checkpoints',()=>{
  assert.equal(resolveBikeCircuit(directory.slice(1),p=>({...p,y:0})),null);
  assert.equal(resolveBikeCircuit(directory,p=>p.ref==='W20'?null:{...p,y:0}),null);
  assert.equal(resolveBikeCircuit(directory,p=>({...p,y:NaN})),null);
  assert.equal(resolveBikeCircuit(directory,p=>({x:1,z:1,y:0})),null);
});
test('checkpoint requires a grounded rider within 5m and 1.2m vertically',()=>{
  const point={x:10,z:10,y:1};
  const player={x:12,z:10,y:1,riding:true,speed:1,onGround:true,swimming:false};
  assert.equal(bikeCheckpointReached(player,point),true);
  for (const change of [{riding:false},{speed:0},{onGround:false},{swimming:true},{x:15},{y:2.3}]) assert.equal(bikeCheckpointReached({...player,...change},point),false);
});
