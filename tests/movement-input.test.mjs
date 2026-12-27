import test from 'node:test';
import assert from 'node:assert/strict';
import { releaseMovementInput, releaseMovementPointer } from '../js/movement-input.mjs';

const held = () => ({ active:true, x:1, y:-.5, stickId:12, lookId:18, run:true, jump:true, jumpPressed:true });
test('blur or modal release clears held movement and queued jumps without disabling touch', () => {
  const touch=held(), keys=new Set(['KeyW','ShiftLeft']), pressed=new Set(['Space']);
  releaseMovementInput(touch,keys,pressed,false);
  assert.deepEqual(touch,{active:true,x:0,y:0,stickId:null,lookId:null,run:false,jump:false,jumpPressed:false});
  assert.equal(keys.size,0);
  assert.equal(pressed.size,0);
});
test('an explicit sprint toggle survives transient input resets', () => {
  const touch=held();
  releaseMovementInput(touch,new Set(),new Set(),true);
  assert.equal(touch.run,true);
  assert.equal(touch.stickId,null);
  assert.equal(touch.jump,false);
});
test('capture loss releases only the matching finger and auto sprint', () => {
  const touch=held();
  assert.equal(releaseMovementPointer(touch,18,false),false);
  assert.equal(touch.lookId,null);
  assert.equal(touch.stickId,12);
  assert.equal(touch.x,1);
  assert.equal(releaseMovementPointer(touch,12,false),true);
  assert.equal(touch.run,false);
  assert.equal(touch.x,0);
  assert.equal(touch.y,0);
});
test('unrelated pointer release has no effect, repeated release is harmless', () => {
  const touch=held();
  assert.equal(releaseMovementPointer(touch,99,true),false);
  assert.deepEqual(touch,held());
  assert.equal(releaseMovementPointer(touch,12,true),true);
  assert.equal(releaseMovementPointer(touch,12,true),false);
  assert.equal(touch.run,true);
  assert.equal(touch.lookId,18);
});
