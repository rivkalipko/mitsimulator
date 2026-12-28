import test from 'node:test';
import assert from 'node:assert/strict';
import { limestoneTile, limestoneSample, limestoneUV,STONE_TILE_METRES } from '../js/lobby-limestone.mjs';

test('limestone texture tiles seamlessly and stays subtly neutral',()=>{
  for(const t of [0,.13,.5,.91,1]){
    assert.deepEqual(limestoneSample(0,t),limestoneSample(1,t));
    assert.deepEqual(limestoneSample(t,0),limestoneSample(t,1));
  }
  const a=limestoneTile(128),b=limestoneTile(128);
  assert.deepEqual(a,b);
  assert.equal(a.albedo.length,128*128);
  assert.equal(a.normal.length,128*128*4);
  const low=Math.min(...a.albedo),high=Math.max(...a.albedo);
  assert.ok(low>=238&&high<=255&&high-low>=5&&high-low<=18);
  for(let i=0;i<a.normal.length;i+=4){
    assert.ok(a.normal[i]>=105&&a.normal[i]<=151);
    assert.ok(a.normal[i+1]>=105&&a.normal[i+1]<=151);
    assert.ok(a.normal[i+2]>=248);
    assert.equal(a.normal[i+3],255);
  }
});
test('dominant plane UVs retain a 1.5m repeat on vertical and horizontal stone',()=>{
  assert.equal(STONE_TILE_METRES,1.5);
  assert.deepEqual(limestoneUV([0,0,0,1.5,0,0,0,1.5,0],[0,0,1,0,0,1,0,0,1]),[0,0,1,0,0,1]);
  assert.deepEqual(limestoneUV([0,0,0,0,0,1.5,0,1.5,0],[1,0,0,1,0,0,1,0,0]),[0,0,1,0,0,1]);
  const uv=limestoneUV([0,0,0,1.5,0,0,0,0,1.5],[0,1,0,0,1,0,0,1,0]);
  assert.equal(uv[2],1);assert.equal(uv[5],-1);
});
