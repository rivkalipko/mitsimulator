import {test} from 'node:test';
import assert from 'node:assert/strict';
import {updateCorridorShadow} from '../js/corridor-shadow.mjs';

test('uninitialized map refreshes even when the sun is dark', () => {
  const shadow = { autoUpdate: true, needsUpdate: false, map: null };
  updateCorridorShadow(shadow, 0);
  assert.equal(shadow.autoUpdate, false);
  assert.equal(shadow.needsUpdate, true);
});

test('zero intensity skips costly refresh; positive intensity resumes every frame', () => {
  const shadow = {autoUpdate: true, needsUpdate: true, map: {}};
  for(let i=0;i<120;i++) {
    updateCorridorShadow(shadow, 0);
    assert.equal(shadow.needsUpdate, false);
  }
  for(const intensity of [0.001, 4, 7, .001]) {
    updateCorridorShadow(shadow, intensity);
    assert.equal(shadow.needsUpdate, true);
    shadow.needsUpdate=false; // Three consumes this flag following the shadow pass
  }
  updateCorridorShadow(shadow,0);
  assert.equal(shadow.needsUpdate,false);
  updateCorridorShadow(shadow,7);
  assert.equal(shadow.needsUpdate,true);
  assert.equal(shadow.autoUpdate,false);
});

test('quality switches and lost/recreated map restore initial refresh', () => {
  const shadow = {autoUpdate:false,needsUpdate:false,map:null};
  // Low quality renderer skips shadow rendering; pending initialization persists.
  updateCorridorShadow(shadow,0);
  assert.equal(shadow.needsUpdate,true);
  updateCorridorShadow(shadow,0);
  assert.equal(shadow.needsUpdate,true);
  shadow.map={}; // next enabled renderer consumes update and initializes map
  updateCorridorShadow(shadow,0);
  assert.equal(shadow.needsUpdate,false);
  shadow.map=null; // renderer disposed or recreated the map
  updateCorridorShadow(shadow,0);
  assert.equal(shadow.needsUpdate,true);
});
