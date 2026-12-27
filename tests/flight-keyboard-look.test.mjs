import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=readFileSync(new URL('../js/flight.js',import.meta.url),'utf8');
const Flight=new Function('THREE',source.replace("import * as THREE from 'three';",'').replace('export class Flight','class Flight')+'\nreturn Flight')({
  MathUtils:{clamp:(n,a,b)=>Math.max(a,Math.min(b,n))},Vector3:class{}
});
const make=()=>new Flight({position:{clone:()=>({})}},{yaw:0,pitch:0});
const f=make();
f.look(1,0,1);assert.equal(f.yaw,-1.45,'right');
f.look(-1,0,1);assert.equal(f.yaw,0,'left');
f.look(0,-1,1);assert.equal(f.pitch,-1.15,'up');
f.look(0,-1,1);assert.equal(f.pitch,-1.55,'pitch floor');
f.look(0,1,10);assert.equal(f.pitch,1.55,'pitch ceiling');
f.level();assert.equal(f.pitch,0,'horizon reset');
const a=make();for(let i=0;i<100;i++)a.look(1,1,.01);
const b=make();b.look(1,1,1);
assert.ok(Math.abs(a.yaw-b.yaw)<1e-9);
assert.ok(Math.abs(a.pitch-b.pitch)<1e-9);
console.log('Flight keyboard look direction, pitch limits, horizon reset, and frame timing passed.');
