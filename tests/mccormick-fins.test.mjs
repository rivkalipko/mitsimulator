import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mccormickFins } from '../js/mccormick-fins.mjs';

test('McCormick mapped tower fins are bounded to existing upper elevations',()=>{
  const campus=JSON.parse(readFileSync(new URL('../campus.json',import.meta.url),'utf8'));
  const parts=campus.B.filter(b=>b.ref==='W4');
  const towers=parts.filter(b=>b.h-(b.m??0)>=20);
  assert.equal(towers.length,2);
  let total=0;
  for(const b of parts){
    const data=mccormickFins(b.p,b.m??0,b.h);
    if(!towers.includes(b)){assert.equal(data.length,0);continue;}
    assert.ok(data.length>25&&data.length<60);total+=data.length;
    for(const f of data){
      assert.ok(Object.values(f).every(Number.isFinite));
      assert.ok(f.y-f.height/2>=4.2-1e-9 && f.y+f.height/2<=b.h+1e-9);
      assert.ok(f.depth<=.25);
    }
    assert.deepEqual(data,mccormickFins(b.p,b.m??0,b.h));
  }
  assert.equal(total,80);
});

test('fin centers sit outside either winding and do not duplicate corners',()=>{
  const a=[0,0,10,0,10,10,0,10];
  const reverse=[0,10,10,10,10,0,0,0];
  for(const ring of [a,reverse]){
    const fins=mccormickFins(ring,0,25,2.5);
    assert.equal(fins.length,12);
    for(const f of fins){
      const d=Math.max(-f.x,f.x-10,-f.z,f.z-10);
      assert.ok(d>0.09&&d<0.12);
      assert.ok(f.x!==0&&f.x!==10&&f.z!==0&&f.z!==10);
    }
  }
});
