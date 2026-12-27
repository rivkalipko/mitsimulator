import test from 'node:test';
import assert from 'node:assert/strict';
import { FrameGate, backgroundFrameInterval } from '../js/frame-gate.mjs';
function fakeGL() {
  let n = 0;
  return {
    SYNC_GPU_COMMANDS_COMPLETE: 1, TIMEOUT_EXPIRED: 2, CONDITION_SATISFIED: 3, WAIT_FAILED:4,
    lost: false, status: 2, deleted: [], flushed: 0,
    isContextLost() { return this.lost; },
    fenceSync() { return ++n; },
    clientWaitSync(f, flags, timeout) { assert.equal(flags, 0); assert.equal(timeout, 0); return this.status; },
    deleteSync(f) { this.deleted.push(f); },
    flush() { this.flushed++; }
  };
}
test('title and title overlays are capped, customizer stays animated, play never capped', () => {
  assert.equal(backgroundFrameInterval('title', false), 1000/15);
  assert.equal(backgroundFrameInterval('title', true), 100);
  assert.equal(backgroundFrameInterval('play', true), 0);
  assert.equal(backgroundFrameInterval('customize', true), 50);
  assert.equal(backgroundFrameInterval('play', false), 0);
});
test('one GPU frame in flight; transition to play removes the decorative gate', () => {
  const gl = fakeGL(), gate = new FrameGate(gl);
  assert.equal(gate.ready(0,'title',false),true);
  gate.submitted(0,'title',false);
  gl.status = gl.CONDITION_SATISFIED;
  assert.equal(gate.ready(20,'title',false),false);
  gl.status = gl.TIMEOUT_EXPIRED;
  assert.equal(gate.ready(100,'title',false),false);
  assert.equal(gate.ready(100,'play',false),true);
  assert.deepEqual(gl.deleted,[1]);
  gate.submitted(105,'play',false);
  assert.equal(gl.flushed,1);
  assert.equal(gate.ready(106,'play',false),true);
});
test('unsupported or failed fences must not freeze a healthy context', () => {
  const gl = fakeGL(), gate = new FrameGate(gl);
  gate.submitted(0,'title',false);
  gl.status = gl.WAIT_FAILED;
  assert.equal(gate.ready(100,'title',false),true);
  gl.fenceSync = undefined;
  gate.submitted(100,'title',false);
  assert.equal(gate.ready(200,'title',false),true);
  gl.lost = true;
  assert.equal(gate.ready(3,'play',false),false);
});

test('reset releases a pending fence and permits an immediate new scene frame', () => {
  const gl = fakeGL(), gate = new FrameGate(gl);
  gate.submitted(50,'title',false);
  gate.reset();
  assert.deepEqual(gl.deleted,[1]);
  assert.equal(gate.pending,null);
  assert.equal(gate.ready(51,'title',false),true);
});
