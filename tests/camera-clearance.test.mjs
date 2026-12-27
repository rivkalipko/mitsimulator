import test from 'node:test';
import assert from 'node:assert/strict';
import { clearCameraNearPlane } from '../js/camera-clearance.mjs';
test('unobstructed near plane preserves the entire eased camera distance', () => {
  let count = 0;
  assert.equal(clearCameraNearPlane(6, 0, 0, .3, 60, 2, () => { count++; return false; }), 6);
  assert.equal(count, 5);
});
test('a wide-screen corner can hit an obstacle that the central view misses', () => {
  const blocked = (x, y, z) => x > .2 && z > 2.7;
  const d = clearCameraNearPlane(5, 0, 0, .3, 60, 2, blocked);
  assert.ok(d > 0 && d < 5);
  assert.ok(d - .3 <= 2.7);
  assert.equal(clearCameraNearPlane(5, 0, 0, .3, 60, .9, blocked), 5);
});
test('rotated pitched footprint retracts against ground and is bounded', () => {
  let count = 0;
  const blocked = (x, y, z) => { count++; return y < -.5; };
  const d = clearCameraNearPlane(8, Math.PI / 2, -.4, .3, 60, 1.7, blocked);
  assert.ok(d > 0 && d < 8);
  assert.ok(count <= 65);
  assert.equal(clearCameraNearPlane(8, 0, 0, .3, 60, 1, () => true), 0);
});
test('collapsed and invalid aspect camera preserves existing close view', () => {
  assert.equal(clearCameraNearPlane(.1, 0, 0, .3, 60, 1, () => { throw Error(); }), .1);
  assert.equal(clearCameraNearPlane(5, 0, 0, .3, 60, 0, () => { throw Error(); }), 5);
});
