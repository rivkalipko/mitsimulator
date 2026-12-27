import test from 'node:test';
import assert from 'node:assert/strict';
import { bikeDrive, bikeRecovery, bikeWheelSpeed } from '../js/bike-recovery.js';

test('normal steering is unchanged, including an open-space U-turn', () => {
  const d = bikeDrive({speed: 4, blocked: false, reversing: false}, {magnitude: 1, backward: true, maxSpeed: 8.5, dt: 1/60});
  assert.equal(d.reversing,false);
  assert.equal(d.steering,true);
  assert.equal(d.speed,4+(8.5-4)*1.5/60);
});
test('obstructed bike brakes then rolls backward, preserving recovery until forward drive', () => {
  const input = {magnitude: 1, backward: true, maxSpeed: 8.5, dt: 1/60};
  let state = {speed: 3, blocked: true, reversing: false};
  const first = bikeDrive(state,input);
  assert.ok(first.speed < 3);
  assert.equal(first.reversing,false);
  assert.equal(first.steering,false);
  for(let i=0;i<60;i++) {
    const d = bikeDrive(state,input);
    state = {...d, blocked: bikeRecovery(state.blocked,false,1,d.reversing,d.steering)};
  }
  assert.ok(state.reversing && state.blocked);
  assert.ok(state.speed > 0 && state.speed <= 2.8);
  const paused = bikeDrive(state,{...input,magnitude:0,backward:false});
  assert.equal(paused.reversing,true);
  assert.equal(bikeRecovery(true,false,0,paused.reversing,paused.steering),true);
  const forward = {...input,backward:false};
  for(let i=0;i<60;i++) {
    const d = bikeDrive(state,forward);
    state = {...d,blocked:bikeRecovery(state.blocked,false,1,d.reversing,d.steering)};
  }
  assert.equal(state.reversing,false);
  assert.equal(state.blocked,false);
  assert.ok(state.speed>0);
});
test('recovery latch survives pause and is triggered by frontal contact', () => {
  assert.equal(bikeRecovery(false,true,1,false,true),true);
  assert.equal(bikeRecovery(true,false,0,false,false),true);
  assert.equal(bikeRecovery(true,false,1,false,true),false);
});
test('wheel travel is signed, zero at a wall, and bounded against collision relocations', () => {
  assert.equal(bikeWheelSpeed(0,-0.1,0,.1,4),-1);
  assert.equal(bikeWheelSpeed(0,0,0,.1,4),0);
  assert.equal(bikeWheelSpeed(10,0,Math.PI/2,.1,3),3);
  assert.equal(bikeWheelSpeed(0,0,0,0,3),0);
});
