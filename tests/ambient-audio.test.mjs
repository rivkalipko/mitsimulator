import test from 'node:test';
import assert from 'node:assert/strict';
import { sampleAmbient } from '../js/ambient-audio.js';

const origin = {x:0,y:0,z:0}, north = {x:0,z:-1};
test('traffic uses nearest distance and camera-relative stereo', () => {
  const cars = [{x:8,z:0},{x:-30,z:0}];
  assert.equal(sampleAmbient(origin,north,cars,[]).carDist,8);
  assert.equal(sampleAmbient(origin,north,cars,[]).carPan,1);
  assert.equal(sampleAmbient(origin,{x:0,z:1},cars,[]).carPan,-1);
  assert.equal(sampleAmbient(origin,{x:0,z:0},cars,[]).carPan,0);
});
test('crowd is quiet at a distance and attenuated above the ground', () => {
  const npcs = [{x:5,z:0},{x:5,z:1},{x:5,z:2}];
  const close = sampleAmbient(origin,north,[],npcs);
  assert.ok(close.crowdLevel > .5 && close.crowdLevel <= 1);
  assert.ok(close.crowdPan > .9);
  assert.equal(sampleAmbient({x:0,y:30,z:0},north,[],npcs).crowdLevel,0);
  assert.equal(sampleAmbient(origin,north,[],[{x:30,z:0}]).crowdLevel,0);
});
test('opposite voices balance, overlapping groups saturate and interior is silent', () => {
  const balanced = [{x:3,z:0},{x:-3,z:0}];
  assert.equal(sampleAmbient(origin,north,[],balanced).crowdPan,0);
  assert.equal(sampleAmbient(origin,north,[],Array.from({length:10},()=>({x:0,z:0}))).crowdLevel,1);
  assert.deepEqual(sampleAmbient(origin,north,[{x:1,z:0}],balanced,true),
    {carDist:999,carPan:0,crowdLevel:0,crowdPan:0});
});
