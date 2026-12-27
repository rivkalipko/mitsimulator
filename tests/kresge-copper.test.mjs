import test from 'node:test';
import assert from 'node:assert/strict';
import { kresgeCopperPlan, kresgeCopperUV, kresgeCopperSize, drawKresgeCopper } from '../js/kresge-copper.js';
const points = [[-200,120],[-252,176],[-150,165]];
test('copper atlas encloses roof and has continuous plan UVs',()=>{
  const plan=kresgeCopperPlan(points);
  assert.equal(plan.sectors.length,3);
  for(const [x,z] of [...points,plan.center]){
    const [u,v]=kresgeCopperUV(plan,x,z);
    assert.ok(u>0&&u<1&&v>0&&v<1);
  }
  for(const s of plan.sectors)assert.ok(Math.abs(Math.hypot(s.tx,s.tz)-1)<1e-10);
  assert.equal(kresgeCopperSize('low'),512);
  assert.equal(kresgeCopperSize('high'),1024);
});
function record(size,plan){
  const ops=[];
  const grad={addColorStop(...args){ops.push(['color',...args]);}};
  const ctx=new Proxy({},{
    get(_,name){return (...args)=>{ops.push([name,...args]);if(name==='createRadialGradient')return grad;};},
    set(_,name,value){ops.push([name,typeof value==='object'?'gradient':value]);return true;}
  });
  drawKresgeCopper({width:size,height:size,getContext:()=>ctx},plan);
  return ops;
}
test('deterministic procedural patina and three clipped seam fields',()=>{
  const plan=kresgeCopperPlan(points), ops=record(512,plan);
  assert.deepEqual(ops,record(512,plan));
  assert.equal(ops.filter(x=>x[0]==='clip').length,3);
  assert.equal(ops.filter(x=>x[0]==='save').length,3);
  assert.equal(ops.filter(x=>x[0]==='restore').length,3);
  assert.ok(ops.filter(x=>x[0]==='stroke').length>200);
  assert.ok(ops.every(x=>x.every(v=>typeof v!=='number'||Number.isFinite(v))));
});
