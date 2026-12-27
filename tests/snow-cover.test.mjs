import test from 'node:test';
import assert from 'node:assert/strict';
import { snowCoverAfter, applySnowCover } from '../js/snow-cover.mjs';

test('simulated snow accumulates and thaws smoothly within bounds', () => {
  let cover = 0;
  for (let i = 0; i < 600; i++) cover = snowCoverAfter(cover, true, 1/60);
  assert.ok(cover > .5 && cover < 1);
  assert.ok(Math.abs(cover - snowCoverAfter(0, true, 10)) < 1e-12);
  const thaw = snowCoverAfter(cover, false, 28);
  assert.ok(thaw > 0 && thaw < cover);
  assert.equal(snowCoverAfter(0, false, 0), 0);
  assert.equal(snowCoverAfter(2, true, 0), 1);
  assert.equal(snowCoverAfter(NaN, true, NaN), 0);
});

test('shared snow uniform retains material hooks and stable coordinates', () => {
  const snow = { value: .3 };
  let priorCalled = false;
  const material = { onBeforeCompile(shader) { priorCalled = true; shader.uniforms.uWind = { value: 1 }; }, customProgramCacheKey() { return 'wind'; } };
  applySnowCover(material, snow);
  const shader = { uniforms: {}, vertexShader: '#include <begin_vertex>', fragmentShader: '#include <color_fragment>' };
  material.onBeforeCompile(shader, null);
  assert.ok(priorCalled);
  assert.equal(shader.uniforms.uGroundSnow, snow);
  assert.equal(shader.uniforms.uWind.value, 1);
  assert.equal(material.customProgramCacheKey(), 'wind-snow-cover-v1');
  assert.match(shader.vertexShader, /modelMatrix \* instanceMatrix/);
  assert.match(shader.fragmentShader, /if \(uGroundSnow > 0\.001\)/);
  assert.match(shader.fragmentShader, /mix\(diffuseColor\.rgb/);
});

// GLSL reserves the tessellation qualifier `patch`, including WebGL 2.
test('snow GLSL avoids reserved tessellation qualifier', () => {
  const material = { onBeforeCompile() {}, customProgramCacheKey() { return 'base'; } };
  applySnowCover(material, { value: 0 });
  const shader = { uniforms: {}, vertexShader: '#include <begin_vertex>', fragmentShader: '#include <color_fragment>' };
  material.onBeforeCompile(shader, null);
  assert.doesNotMatch(shader.fragmentShader, /\\bpatch\\b/);
  assert.match(shader.fragmentShader, /float driftThreshold/);
});
