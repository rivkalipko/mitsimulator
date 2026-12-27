import test from 'node:test';
import assert from 'node:assert/strict';
import {chooseFoodDrop} from '../js/food-drops.js';
const player={x:0,z:0};
const build=(ref)=>({cx:100,cz:0,ref});
const fixed=()=>.999;
test('drop distances use actual locations and skip visited buildings',()=>{
 const spots={a:{x:150,z:0,y:0},b:{x:350,z:0,y:0},c:{x:175,z:0,y:2}};
 const r=chooseFoodDrop(['a','b','c'],new Set(['a']),player,build,b=>spots[b.ref],fixed);
 assert.equal(r.ref,'c'); assert.equal(r.distance,175); assert.equal(r.spot.y,2);
});
test('no unsafe centroid fallback when spots unavailable',()=>{
 assert.equal(chooseFoodDrop(['a','b'],new Set(),player,build,()=>null,fixed),null);
});
test('bounded fallback chooses a viable closer target and never a near-player drop',()=>{
 const spots={a:{x:10,z:0,y:0},b:{x:30,z:0,y:0},c:{x:50,z:0,y:0}};
 const r=chooseFoodDrop(['a','b','c','c'],new Set(),player,build,b=>spots[b.ref],fixed);
 assert.equal(r.ref,'c'); assert.equal(r.distance,50);
});
test('discard nonfinite spot and allow exhausted set',()=>{
 assert.equal(chooseFoodDrop(['a'],new Set(),player,build,()=>({x:100,z:0,y:NaN}),fixed),null);
 assert.equal(chooseFoodDrop(['a'],new Set(['a']),player,build,()=>({x:100,z:0,y:0}),fixed),null);
});
