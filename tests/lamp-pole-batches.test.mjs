// Run from the repository root: node --experimental-default-type=module tests/lamp-pole-batches.test.mjs
import assert from 'node:assert/strict';
import { lampPoleBatches, lampPoleSlots } from '../js/lamp-pole-batches.js';

const bounds={x0:-10,x1:10,z0:-10,z1:10};
const points=[-5,-5,5,5,3,-7,-6,8,0,0,11,12,100,100];
const count=6; // final point represents a separate bridge lamp
for (const quality of ['low','medium','high']) {
  const batches=lampPoleBatches(points,count,bounds,quality);
  const slots=lampPoleSlots(batches,count);
  assert.deepEqual(batches.flat().sort((a,b)=>a-b),[0,1,2,3,4,5]);
  assert.equal(slots.length,count);
  for(let i=0;i<count;i++) assert.equal(batches[slots[i][0]][slots[i][1]],i);
  assert.equal(batches.length,quality==='low'?1:4);
}
assert.deepEqual(lampPoleBatches([],0,bounds,'high'),[]);
assert.deepEqual(lampPoleBatches([3,3,7,7],2,bounds,'high'),[[0,1]]);
console.log('lamp pole batch tests passed');