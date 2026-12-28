import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { greatDomeCopperTier } from '../js/great-dome-copper.mjs';

test('copper flashing is restricted to the five mapped Great Dome stepped roof tiers',()=>{
  const data=JSON.parse(readFileSync(new URL('../campus.json',import.meta.url),'utf8'));
  const all=data.B.filter(b=>b.ref==='10'&&b.m>=30&&b.p.length>=36).map(b=>(
    {ref:b.ref,base:b.m,top:b.h,roof:b.r||'flat',rotunda:true,skylight:b.mat==='glass'}));
  const covered=all.filter(greatDomeCopperTier);
  assert.deepEqual(covered.map(b=>b.base).sort((a,b)=>a-b),[40.7,43.8,44.5,45.2,45.9]);
  assert(all.filter(b=>b.skylight||b.roof==='dome'||b.base<40).every(b=>!greatDomeCopperTier(b)));
  assert(!greatDomeCopperTier({...covered[0],ref:'7'}));
  for (const b of covered) {
    const f=greatDomeCopperTier(b);
    assert(f.edge>0&&f.edge<=.27&&f.edge<(b.top-b.base));
  }
});
test('active rotunda renderer applies the cladding without mutating geometry dimensions',()=>{
  const r=readFileSync(new URL('../js/rotunda.js',import.meta.url),'utf8');
  const w=readFileSync(new URL('../js/world.js',import.meta.url),'utf8');
  assert(w.includes('domeTier(t.trim, glass, b)'));
  assert(r.includes('const copper=greatDomeCopperTier(b)'));
  assert(r.includes('addFlatPoly(trim, ring, null, top, copper ? color(copper.roof)'));
  assert(r.includes('top-copper.edge')&&r.includes('quad(0,end,from,y1,panel)'));
});
