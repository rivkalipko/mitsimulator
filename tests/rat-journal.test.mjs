import test from 'node:test';
import assert from 'node:assert/strict';
import {ratJournal, nearestRatClue} from '../js/rat-journal.mjs';
const list = [
  {id:'54',hint:'roof',x:10,z:0,y:50,got:false},
  {id:'bridge',hint:'bridge',x:20,z:0,y:1,got:false},
  {id:'lobby10',hint:'hall',x:0,z:0,y:2,inside:true,got:false}
];
test('journal reflects only built spots, categories and found state without mutation',()=>{
  const copy = structuredClone(list);
  const rows = ratJournal(list);
  assert.deepEqual(rows.map(x=>x.category), ['Rooftop','Ground level','Interior']);
  assert.equal(rows[1].index,2);
  assert.equal(rows[1].found,false);
  assert.deepEqual(list,copy);
});
test('nearby clue considers real elevation and current space',()=>{
  assert.equal(nearestRatClue(list,{x:0,y:0,z:0},false),'bridge');
  assert.equal(nearestRatClue(list,{x:0,y:0,z:0},true),'hall');
});
test('collected spots skipped and other space clearly signposted',()=>{
  const remaining = list.map(x=>({...x,got:!x.inside}));
  assert.equal(nearestRatClue(remaining,{x:0,y:0,z:0},false),'inside the Infinite Corridor');
  assert.equal(nearestRatClue(remaining.map(x=>({...x,got:true})),{},false),null);
});
