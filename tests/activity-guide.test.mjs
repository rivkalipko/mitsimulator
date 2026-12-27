import test from 'node:test';
import assert from 'node:assert/strict';
import { activityBearingText, circuitMapStops } from '../js/activity-guide.mjs';
test('activity bearing labels direct distance and avoids cross-space guidance',()=>{
  const bearing={metres:43.6,direction:'Behind left'};
  assert.equal(activityBearingText(bearing,false),'44 m direct · Behind left (view)');
  assert.equal(activityBearingText(bearing,true),'');
  assert.equal(activityBearingText(null,false),'');
  assert.equal(activityBearingText({metres:NaN,direction:'Ahead'},false),'');
});
test('circuit overview tracks completed, current and future checkpoints without editing route',()=>{
  const route=[{x:0,z:0,name:'A'},{x:1,z:2,name:'B'},{x:6,z:9,name:'C'}];
  const snapshot=structuredClone(route);
  assert.deepEqual(circuitMapStops(route,1).map(x=>[x.number,x.status]),[[1,'done'],[2,'next'],[3,'upcoming']]);
  assert.deepEqual(circuitMapStops(route,3).map(x=>x.status),['done','done','done']);
  assert.deepEqual(route,snapshot);
});
test('invalid coordinates do not draw a misleading checkpoint',()=>{
  assert.deepEqual(circuitMapStops([{x:NaN,z:3}],0),[]);
  assert.deepEqual(circuitMapStops(undefined,0),[]);
});
