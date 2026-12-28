import test from 'node:test'; import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {lampPoleBatches,lampPoleSlots} from '../js/lamp-pole-batches.js';
test('Fixture cap/base/bulb batches exactly reuse every pole slot',()=>{
  const pts=[-2,-2,2,2,-2,2,2,-2,0,0,1,1], bounds={x0:-10,x1:10,z0:-10,z1:10};
  for(const quality of ['low','medium','high']){
    const batches=lampPoleBatches(pts,pts.length/2,bounds,quality);
    const slots=lampPoleSlots(batches,pts.length/2);
    assert.equal(batches.flat().length,pts.length/2);
    assert.equal(new Set(batches.flat()).size,pts.length/2);
    assert.ok(batches.length<=(quality==='low'?1:4));
    slots.forEach(([b,i],n)=>assert.equal(batches[b][i],n));
  }
  const w=readFileSync(new URL('../js/world.js',import.meta.url),'utf8');
  assert.match(w,/const details = poleBatches\.map\(indices =>/);
  assert.match(w,/for \(const im of details\[batch\]\) im\.setMatrixAt\(slot, m\)/);
  assert.match(w,/for \(const im of \[\.\.\.poleMeshes, \.\.\.allDetails\]\) im\.computeBoundingSphere\(\)/);
  assert.match(w,/for \(const im of \[caps, bases, bulbs\]\) im\.layers\.set\(1\)/);
});
