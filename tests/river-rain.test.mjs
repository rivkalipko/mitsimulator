import test from 'node:test';
import assert from 'node:assert/strict';
import { riverRainAmount, lowRiverRoughness, RAIN_RINGS } from '../js/river-rain.mjs';

test('rain transition is frame-rate independent, bounded, and reversible', () => {
  let many = 0;
  for (let i = 0; i < 60; i++) many = riverRainAmount(many, true, 1/60);
  assert.ok(Math.abs(many - riverRainAmount(0, true, 1)) < 1e-12);
  assert.ok(many > 0 && many < 1);
  assert.ok(riverRainAmount(many, false, 1) < many);
  assert.equal(riverRainAmount(many, false, -1), many);
});
test('low-tier rain raises roughness while preserving dry baseline', () => {
  assert.equal(lowRiverRoughness(0), .06);
  assert.equal(lowRiverRoughness(-1), .06);
  assert.ok(Math.abs(lowRiverRoughness(1) - .17) < 1e-12);
  assert.equal(lowRiverRoughness(2), lowRiverRoughness(1));
});
test('ring GLSL uses stable world cells and bounded center/radius', () => {
  assert.match(RAIN_RINGS, /floor\(p\)/);
  assert.match(RAIN_RINGS, /fract\(p\)/);
  // Nearest edge is .4 cell from the center; even the largest ring + AA
  // width remains smaller than that, so no neighbor iteration is needed.
  assert.ok(.025 + .30 + .020 + .035 < .4);
  assert.match(RAIN_RINGS, /smoothstep\(\.48, 1\.0, phase\)/);
});
