import test from 'node:test';
import assert from 'node:assert/strict';
import { cycleGap, cycleSlotFree, cycleSpeed, CYCLE_SPACING } from '../js/cycle-traffic.js';
const bike = (road,t,dir=1) => ({road,t,dir});
test('cyclists queue behind nearest same lane, ignore opposite direction and other roads', () => {
 const c=bike(0,10), a=bike(0,16), b=bike(0,13), o=bike(0,11,-1), d=bike(1,11);
 assert.ok(Math.abs(cycleGap(c,[c,a,b,o,d])-(3-CYCLE_SPACING))<1e-9);
 assert.equal(cycleGap(bike(0,10,-1),[a,b]),Infinity);
 assert.equal(cycleGap(bike(0,16,-1),[bike(0,12,-1)]),4-CYCLE_SPACING);
});
test('speed eases into queue but cannot advance beyond safe gap', () => {
 assert.equal(cycleSpeed(6,7,0,.1),0);
 assert.ok(cycleSpeed(6,7,.1,.5) <= .2);
 assert.ok(cycleSpeed(0,7,Infinity,.1)>0);
 assert.equal(cycleSpeed(4,7,Infinity,0),4);
});
test('junction and spawn insertion avoid same-direction overlap and permit opposing lane', () => {
 const c=bike(0,1), a=bike(0,2), o=bike(0,2,-1);
 assert.equal(cycleSlotFree(c,[a,o]),false);
 assert.equal(cycleSlotFree(c,[o]),true);
 assert.equal(cycleSlotFree(c,[c],c),true);
 assert.equal(cycleSlotFree(bike(0,5),[a]),true);
});
test('a moving follower never closes beyond spacing of a stopped leader', () => {
 const c=bike(0,10), a=bike(0,13);
 let v=7;
 for(let i=0;i<500;i++){
   const gap=cycleGap(c,[c,a]);
   v=cycleSpeed(v,7,gap,.016); c.t += v*.016;
   assert.ok(a.t-c.t >= CYCLE_SPACING-1e-10);
 }
});
