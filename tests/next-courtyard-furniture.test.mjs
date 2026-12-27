import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NEXT_SWING, NEXT_GRILLS, nextSwingRopes } from '../js/next-courtyard-furniture.mjs';
const campus = JSON.parse(readFileSync(new URL('../campus.json', import.meta.url)));
function inside(x,z,p) {
  let hit=false;
  for(let i=0,j=p.length-2;i<p.length;j=i,i+=2)
    if ((p[i+1]>z)!==(p[j+1]>z) && x<(p[j]-p[i])*(z-p[i+1])/(p[j+1]-p[i+1])+p[i]) hit=!hit;
  return hit;
}
function segmentDist(x,z,ax,az,bx,bz) {
  const dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));
  return Math.hypot(x-ax-t*dx,z-az-t*dz);
}
test('Next courtyard swing uses a mapped tree, remains beside paths and outside mapped buildings', () => {
  const s=NEXT_SWING;
  assert.ok(campus.T.some((x,i)=>i%2===0&&x===s.treeX&&campus.T[i+1]===s.treeZ));
  for (const [x,z] of [[s.treeX,s.treeZ],[s.x-s.span/2,s.z-s.depth/2],[s.x+s.span/2,s.z+s.depth/2]]) {
    for(const b of campus.B) assert.ok(!inside(x,z,b.p));
    for(const r of campus.R) for(let i=2;i<r.p.length;i+=2)
      assert.ok(segmentDist(x,z,...r.p.slice(i-2,i+2))>(r.w??0)/2+0.35);
  }
  assert.equal(NEXT_GRILLS.length,2);
});
test('two straight ropes terminate within seat edges and below branch', () => {
  const s=NEXT_SWING, ropes=nextSwingRopes();
  assert.equal(ropes.length,2);
  assert.ok(ropes[0].x<s.x&&s.x<ropes[1].x);
  for(const r of ropes){
    assert.ok(Math.abs(r.x-s.x)<s.span/2);
    assert.equal(r.z,s.z);
    assert.equal(r.high,s.branchY);
    assert.ok(r.low>s.seatY&&r.high>r.low);
  }
});
