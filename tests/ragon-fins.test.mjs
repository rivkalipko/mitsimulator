import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ragonFins } from '../js/ragon-fins.mjs';

test('Ragon shade veil follows the actual mapped N20 outline at upper facade heights',()=>{
  const data=JSON.parse(readFileSync(new URL('../campus.json',import.meta.url),'utf8'));
  const rows=data.B.filter(b=>b.ref==='N20'||/^N20 /.test(b.n||''));
  assert.equal(rows.length,1);
  const b=rows[0], fins=ragonFins(b.p,b.m||0,b.h);
  assert.ok(fins.length>=180&&fins.length<400);
  assert.deepEqual(fins,ragonFins(Float64Array.from(b.p),b.m||0,b.h));
  assert.equal(new Set(fins.map(f=>f.x+','+f.z)).size,fins.length);
  for(const f of fins){
    assert.ok(f.low>=4.55&&f.high<=b.h-.48+1e-9);
    assert.equal(f.sections.length,3);
    for(const section of f.sections)for(const [x,y,z] of section){
      assert.ok([x,y,z].every(Number.isFinite));
      assert.ok(y>=f.low&&y<=f.high);
      assert.ok((x-f.x)*f.nx+(z-f.z)*f.nz>=-.014001);
      assert.ok((x-f.x)*f.nx+(z-f.z)*f.nz<=.290001);
    }
  }
  assert.ok(fins.some(f=>f.nz>.6)&&fins.some(f=>f.nz<-.6));
});
test('Ragon fins taper, remain shallow, and face outward for both polygon windings',()=>{
  for(const ring of [[0,0,10,0,10,10,0,10],[0,10,10,10,10,0,0,0]]){
    const fins=ragonFins(ring,0,18);
    assert.ok(fins.length>=36);
    for(const f of fins){
      const middle=f.sections[1].map(([x,,z])=>Math.max(-x,x-10,-z,z-10));
      assert.ok(Math.max(...middle)>.28);
      const lower=f.sections[0].map(([x,,z])=>Math.max(-x,x-10,-z,z-10));
      assert.ok(Math.max(...lower)<.18);
    }
  }
  assert.deepEqual(ragonFins([0,0,10,0,10,10],0,3),[]);
});
