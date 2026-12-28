import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {strattonFacade} from '../js/stratton-facade.mjs';

test('mapped W20 tiers distinguish lower glass, concrete overhang, narrow ribbon, terrace and plant rooms',()=>{
  const data=JSON.parse(readFileSync(new URL('../campus.json',import.meta.url),'utf8'));
  const rows=data.B.filter(b=>b.ref==='W20');
  assert.equal(rows.length,7);
  const byRole={};
  for(const b of rows){
    const spec=strattonFacade(b);
    assert.ok(spec);
    (byRole[spec.role]||=[]).push({b,spec});
  }
  assert.deepEqual(Object.fromEntries(Object.entries(byRole).map(([key,rows])=>[key,rows.length])),
    {'concrete-mass':1,'double-height':1,'upper-ribbon':1,'vestibule':1,'terrace':1,'service':2});
  const low=byRole['double-height'][0],heavy=byRole['concrete-mass'][0],ribbon=byRole['upper-ribbon'][0];
  assert.equal(low.b.h,heavy.b.m);
  assert.equal(heavy.b.h,ribbon.b.m);
  assert.ok(low.spec.winW>heavy.spec.winW);
  // A second glass row remains complete below the existing roof trim.
  assert.ok((1+.24)*low.spec.floorH>=.05);
  assert.ok((1+.97)*low.spec.floorH<=low.b.h-.55-.08);
  assert.ok(ribbon.spec.winH<heavy.spec.winH);
  // Match the procedural ribbon shader's absolute floor and row-fit logic.
  let valid=0;
  for(let k=0;k<20;k++){
    const {floorH,winH}=ribbon.spec;
    const start=(k+(1-winH)*.42)*floorH,end=start+winH*floorH;
    if(start>=ribbon.b.m+.05&&end<=ribbon.b.h-.08)valid++;
  }
  assert.equal(valid,1);
  assert.ok(byRole.service.every(({spec})=>spec.winW===0&&spec.winH===0));
});

test('stratton tier selection refuses invalid or unsurveyed elevations',()=>{
  assert.equal(strattonFacade({h:0,m:2}),null);
  assert.equal(strattonFacade({h:6,m:1}),null);
});
