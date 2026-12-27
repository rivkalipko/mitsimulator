import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {HAYDEN_BED,HAYDEN_TREES,haydenGarden,prepareHaydenGarden} from '../js/hayden-garden-layout.mjs';
const data = JSON.parse(readFileSync(new URL('../campus.json', import.meta.url),'utf8'));
function inside(x,z,p) {
  let yes=false;
  for(let i=0,j=p.length-2;i<p.length;j=i,i+=2)
    if ((p[i+1]>z)!==(p[j+1]>z) && x<(p[j]-p[i])*(z-p[i+1])/(p[j+1]-p[i+1])+p[i]) yes=!yes;
  return yes;
}
const pts = p => Array.from({length:p.length/2},(_,i)=>p.slice(i*2,i*2+2));
test('Hayden schematic garden is inside mapped courtyard and clear of buildings',()=>{
  const g=haydenGarden(data);
  assert.ok(g);
  for(const xy of pts(HAYDEN_BED)) assert.ok(inside(...xy,g.outer));
  assert.equal(HAYDEN_TREES.length,18);
  for(const xy of pts(HAYDEN_TREES)) {
    assert.ok(inside(...xy,HAYDEN_BED));
    assert.ok(!data.B.some(b=>inside(...xy,b.p)));
  }
  const trees=pts(HAYDEN_TREES);
  for(let i=0;i<trees.length;i++) for(let j=0;j<i;j++)
    assert.ok(Math.hypot(trees[i][0]-trees[j][0],trees[i][1]-trees[j][1])>4.9);
});
test('Hayden renovation changes only mapped grass polygon and appends nine tree points once',()=>{
  const d=structuredClone(data);
  const area=structuredClone(d.A), roads=structuredClone(d.R), trees=d.T.length;
  const previous=d.G.length;
  prepareHaydenGarden(d); prepareHaydenGarden(d);
  assert.equal(d.G.length,previous);
  assert.ok(d.G.some(r=>JSON.stringify(r)===JSON.stringify(HAYDEN_BED)));
  assert.equal(d.T.length,trees+18);
  assert.deepEqual(d.A,area); assert.deepEqual(d.R,roads);
  const missing={A:[],G:[],T:[]};prepareHaydenGarden(missing);assert.deepEqual(missing.T,[]);
});
