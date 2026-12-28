import test from 'node:test';
import assert from 'node:assert/strict';
import {FIELD_STOPS,fieldCount,fieldPlace,fieldStatus,answerFieldStop} from '../js/field-guide.mjs';

const avatar={x:1,y:.2,z:3,onGround:true};
const ctx={available:true,play:true,grade:.2,distance:2};
test('each guide stop has one valid choice, source and distinct id',()=>{
  assert.equal(new Set(FIELD_STOPS.map(s=>s.id)).size,4);
  for(const s of FIELD_STOPS){
    assert.equal(new Set(s.choices).size,3);
    assert.ok(s.choices[s.correct]);
    assert.match(s.source,/^https:\/\/(?:listart|news|www)\.mit\.edu\//);
  }
});
test('uses actual landmark anchors and mapped directory; missing features do not unlock',()=>{
  const d=[{ref:'W16',x:1,z:2},{ref:'7',x:3,z:4}];
  assert.equal(fieldPlace(FIELD_STOPS[0],d,{}),d[0]);
  assert.equal(fieldPlace(FIELD_STOPS[1],d,{}),null);
  assert.equal(fieldPlace(FIELD_STOPS[2],d,{}),null);
  assert.equal(fieldPlace(FIELD_STOPS[2],d,{lobby7:{x:3,z:4}}),d[1]);
  assert.deepEqual(fieldPlace(FIELD_STOPS[3],d,{alchemist:{x:5,z:6}}),{name:'The Alchemist',ref:'',x:5,z:6});
});
test('only grounded outdoor on-foot avatar nearby can answer, not flying or in a run',()=>{
  const s=FIELD_STOPS[0];
  assert.equal(fieldStatus(s,avatar,ctx),'ready');
  for(const x of ['inside','run','flight','photo'])assert.equal(fieldStatus(s,avatar,{...ctx,[x]:true}),'ground');
  for(const x of ['riding','climbing','swimming'])assert.equal(fieldStatus(s,{...avatar,[x]:true},ctx),'ground');
  assert.equal(fieldStatus(s,{...avatar,onGround:false},ctx),'ground');
  assert.equal(fieldStatus(s,{...avatar,y:10},ctx),'ground');
  assert.equal(fieldStatus(s,avatar,{...ctx,distance:s.radius+.1}),'nearer');
  assert.equal(fieldStatus(s,avatar,{...ctx,distance:NaN}),'nearer');
  assert.equal(fieldStatus(s,avatar,{...ctx,available:false}),'unavailable');
  assert.equal(fieldStatus(s,avatar,{...ctx,play:false}),'ground');
});
test('visiting and wrong answers do not stamp; correct answers count once, only four complete',()=>{
  const saved={other:true,kresge:'true'};
  assert.equal(fieldCount(saved),0);
  const first=FIELD_STOPS[0];
  assert.equal(answerFieldStop(saved,first,first.correct,'nearer'),'locked');
  assert.equal(answerFieldStop(saved,first,0,'ready'),'retry');
  assert.equal(fieldCount(saved),0);
  for(const [i,s] of FIELD_STOPS.entries()){
    assert.equal(answerFieldStop(saved,s,s.correct,'ready'),i===3?'complete':'stamped');
    assert.equal(answerFieldStop(saved,s,s.correct,'ready'),'already');
  }
  assert.equal(fieldCount(saved),4);
  assert.equal(answerFieldStop(saved,{...first},first.correct,'ready'),'locked');
});
