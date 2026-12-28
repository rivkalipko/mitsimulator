import test from 'node:test';
import assert from 'node:assert/strict';
import {campusPassport,PASSPORT_TIMED} from '../js/campus-passport.mjs';
const tour=Array.from({length:15},(_,i)=>({id:'t'+i,name:'Stop '+i}));
const rats=Array.from({length:12},()=>({got:false}));
test('new or legacy saves show honest counts and next goal, without mutation',()=>{
  const progress=Object.freeze({tour:Object.freeze({old:true}),best:Object.freeze({foodMax:4})});
  const p=campusPassport({progress,tour,rats});
  assert.equal(p.title,'New explorer');
  assert.equal(p.nextLevel.title,'First footsteps');
  assert.equal(p.next.next,'Stop 0');
  assert.deepEqual(p.rows.map(r=>r.count),[0,0,0,0,0]);
  assert.deepEqual(p.rows.map(r=>r.total),[15,4,12,5,2]);
  assert.deepEqual(progress,{tour:{old:true},best:{foodMax:4}});
});
test('distinguishes completion from partial attempts and stale/invalid achievements',()=>{
  const p=campusPassport({tour,rats,fieldCount:Infinity,
    progress:{best:{smoot:2,bikeCircuit:0,foodMax:5,sprint:-1,dome:'2'},ach:{tim:123,mithenge:'true'},tour:{t0:true,old:true}}});
  assert.deepEqual(p.rows.map(r=>r.count),[1,0,0,1,1]);
  assert.equal(p.next.id,'field');
  assert.equal(p.title,'New explorer');
});
test('milestones reward balanced play, not repetitions or majority only',()=>{
  const flags=Object.fromEntries(tour.slice(0,5).map(s=>[s.id,true]));
  const progress={tour:flags,best:{smoot:20},ach:{tim:1}};
  const oneRing=[{got:true},...rats.slice(1)];
  assert.equal(campusPassport({tour,rats:oneRing,fieldCount:2,progress}).title,'Campus regular');
  assert.equal(campusPassport({tour,rats:oneRing,fieldCount:2,progress:{...progress,ach:{}}}).title,'First footsteps');
});
test('all rows complete only when current actual objectives done; missing collections remain explicit',()=>{
  const progress={tour:Object.fromEntries(tour.map(s=>[s.id,true])),best:Object.fromEntries(PASSPORT_TIMED.map(([id])=>[id,10])),ach:{tim:1,mithenge:2}};
  const complete=campusPassport({tour,rats:rats.map(()=>({got:true})),fieldCount:4,progress});
  assert.equal(complete.title,'Complete passport');assert.equal(complete.nextLevel,null);
  assert.ok(complete.rows.every(r=>r.done));
  const noRats=campusPassport({tour,rats:[],fieldCount:4,progress});
  assert.equal(noRats.title,'First footsteps');
  assert.equal(noRats.rows.find(r=>r.id==='rats').available,false);
  assert.equal(noRats.rows.find(r=>r.id==='rats').done,false);
});
