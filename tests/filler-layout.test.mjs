// Run from repository root: node --experimental-default-type=module tests/filler-layout.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fillerParcels } from '../js/filler-layout.js';

// Same point-in-polygon convention as world.js, without importing browser-only
// world rendering dependencies into the deterministic layout test.
function pip(x, z, r) {
  let ins = false; const n = r.length;
  for (let i=0,j=n-2; i<n; j=i,i+=2) {
    const xi=r[i],zi=r[i+1],xj=r[j],zj=r[j+1];
    if ((zi>z)!==(zj>z) && x<(xj-xi)*(z-zi)/(zj-zi)+xi) ins=!ins;
  }
  return ins;
}
function box(ring) {
  const x=[],z=[]; ring.forEach((v,i)=>(i%2?z:x).push(v));
  return [Math.min(...x), Math.max(...x), Math.min(...z), Math.max(...z)];
}
const intersects=(a,b)=>a[0]<b[1]&&a[1]>b[0]&&a[2]<b[3]&&a[3]>b[2];
function check(bounds, water) {
  const high=fillerParcels(bounds,water,pip),low=fillerParcels(bounds,water,pip,true);
  assert.deepEqual(high,fillerParcels(bounds,water,pip));
  assert.equal(high.length,low.length);
  assert.ok(high.some(p=>p.ring.length>8));
  assert.ok(low.every(p=>p.ring.length===8));
  const pad=[bounds.x0-30,bounds.x1+30,bounds.z0-30,bounds.z1+30];
  const sizes=new Set(), sectors=new Set();
  for (const p of high) {
    const b=box(p.ring);
    assert.ok(p.ring.every(Number.isFinite)&&Number.isFinite(p.height));
    assert.ok(!intersects(b,pad),'mapped terrain buffer');
    assert.ok(b[0]>=p.block[0]+8 && b[1]<=p.block[1]-8 &&
      b[2]>=p.block[2]+8 && b[3]<=p.block[3]-8,'street clearance');
    assert.ok(b[0]>=p.lot[0] && b[1]<=p.lot[1] &&
      b[2]>=p.lot[2] && b[3]<=p.lot[3],'parcel containment');
    for (const [x,z] of [[b[0],b[2]],[b[0],b[3]],[b[1],b[2]],[b[1],b[3]]])
      assert.ok(!water.some(r=>pip(x,z,r)),'no water corner');
    sizes.add(p.block[1]-p.block[0]); sectors.add(p.sector);
  }
  assert.ok(sizes.size>10,'vary block widths'); assert.equal(sectors.size,4);
  return high;
}
const [x0,z0,x1,z1]=JSON.parse(fs.readFileSync(new URL('../campus.json',import.meta.url),'utf8')).bounds;
const campus=JSON.parse(fs.readFileSync(new URL('../campus.json',import.meta.url),'utf8'));
const layout=check({x0,z0,x1,z1},campus.W);
const mock={x0:-100,z0:-100,x1:100,z1:100};
// A narrow channel crosses entire blocks but no original 70m grid's corners.
const strip=[-1700,211.5,1700,211.5,1700,212.0,-1700,212.0];
const narrow=check(mock,[strip]);
for (const p of narrow) assert.ok(!intersects(box(p.ring),[-1700,1700,211.5,212]),'no thin channel intersections');
console.log('filler:',layout.length,'campus parcels;',narrow.length,'synthetic parcels; tests passed');
