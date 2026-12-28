import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { killianWingRelief } from '../js/killian-wing-relief.mjs';

const campus=JSON.parse(readFileSync(new URL('../campus.json',import.meta.url),'utf8'));
const spec={type:3,bayW:4.5,plinth:1.3,attic:4.4,winW:.61,top:21.9};
const part=b=>({ref:b.ref,ring:Float64Array.from(b.p),base:b.m||0,top:b.h,wallTop:b.h});
const parts=campus.B.filter(b=>['3','4'].includes(b.ref)&&b.h===21.9);

test('both mapped Killian wings get exact court-facing relief, aligned to shader bays',()=>{
  assert.equal(parts.length,2);
  for(const raw of parts) {
    const b=part(raw), relief=killianWingRelief(b,spec);
    const shafts=relief.filter(x=>x.kind==='pilaster shaft');
    assert.equal(shafts.length,19);
    assert.equal(new Set(relief.map(x=>x.edge)).size,1);
    assert.equal(shafts[0].edge,b.ref==='3'?0:10);
    const n=b.ref==='3'?1:-1;
    assert.ok(shafts.every(v=>Math.sin(v.yaw)*n>.9));
    assert.ok(shafts.every((s,i)=>Math.abs(s.u-(i+1)*s.pitch)<1e-8));
    assert.ok(relief.length<300);
    assert.ok(relief.every(v=>v.d>0&&v.d<=.32&&v.h>0&&v.w>0&&Number.isFinite(v.x+v.z+v.y+v.yaw)));
  }
});

test('architectural profiles stay outside tall and attic glazing',()=>{
  const high=spec.top-spec.attic-2, low=spec.plinth;
  for (const raw of parts) {
    for (const v of killianWingRelief(part(raw),spec)) {
      const bottom=v.y-v.h/2, top=v.y+v.h/2;
      if (v.kind.startsWith('pilaster')) {
        assert.ok(Math.abs(v.u/v.pitch-Math.round(v.u/v.pitch))<1e-8);
        assert.ok(v.w < (1-spec.winW)*v.pitch);
        assert.ok(bottom>=low-1e-7&&top<=high+1e-7);
      } else {
        assert.ok(top<=low+1e-7 || bottom>=high);
        assert.ok(top<=high+2 || bottom>high+2+spec.attic*.72);
      }
    }
  }
});

test('does not add relief to portico, named pavilions, inner building faces, or other templates',()=>{
  for(const b of campus.B.filter(b=>['3','4','10'].includes(b.ref)&&!parts.includes(b))) assert.deepEqual(killianWingRelief(part(b),spec),[]);
  assert.deepEqual(killianWingRelief(part(parts[0]),{...spec,type:0}),[]);
  assert.deepEqual(killianWingRelief({...part(parts[0]),base:1},spec),[]);
  const raw=part(parts[0]), reversed=[];
  for(let j=raw.ring.length-2;j>=0;j-=2) reversed.push(...raw.ring.slice(j,j+2));
  const forward=killianWingRelief(raw,spec).filter(v=>v.kind==='pilaster shaft');
  const backward=killianWingRelief({...raw,ring:reversed},spec).filter(v=>v.kind==='pilaster shaft');
  assert.equal(forward.length,backward.length);
  for(const v of forward) assert.ok(backward.some(w=>Math.hypot(v.x-w.x,v.z-w.z)<1e-7));
});

test('active world renderer places relief in existing trim tile without colliders',()=>{
  const world=readFileSync(new URL('../js/world.js',import.meta.url),'utf8');
  assert.match(world,/import \{ killianWingRelief \} from '\.\/killian-wing-relief\.mjs'/);
  const block=world.slice(world.indexOf('// Killian wing relief'),world.indexOf('// Shallow limestone fins on the McCormick towers'));
  assert.match(block,/if \(!src\.streetFacade\)/);
  assert.match(block,/killianWingRelief\(b, fitSpec\)/);
  assert.match(block,/addBox\(t\.trim,/);
  assert.doesNotMatch(block,/addBuilding|new THREE\.Mesh|collision/);
});
