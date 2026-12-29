import test from 'node:test';
import assert from 'node:assert/strict';
import {mcnairPlan,MCNAIR_RING,MCNAIR_SOFFIT} from '../js/mcnair-overhang.mjs';
const p=mcnairPlan('37',MCNAIR_RING,25.3,0);
const inside=(x,z,r)=>{let hit=false;for(let i=0,j=r.length-2;i<r.length;j=i,i+=2){if((r[i+1]>z)!==(r[j+1]>z)&&x<(r[j]-r[i])*(z-r[i+1])/(r[j+1]-r[i+1])+r[i])hit=!hit;}return hit;};
test('B37 north canopy fits mapped roof and six post centers; lower body is recessed',()=>{
  assert.equal(p.columns.length,6);assert(MCNAIR_SOFFIT>3.4&&MCNAIR_SOFFIT<3.7);
  for(let i=1;i<p.columns.length;i++)assert(p.columns[i]-p.columns[i-1]>10.9&&p.columns[i]-p.columns[i-1]<11.5);
  for(let u=1.5;u<p.L-1.5;u+=.25) {
    const clear=p.point(u,1.7),solid=p.point(u,3.3);
    assert(inside(...clear,MCNAIR_RING));assert(!inside(...clear,p.lower));assert(inside(...solid,p.lower));
    assert(!p.postRings.some(r=>inside(...clear,r)));
  }
  for(let i=0;i<p.columns.length;i++)assert(inside(...p.point(p.columns[i],.65),p.postRings[i]));
  assert.equal(mcnairPlan('39',MCNAIR_RING,25.3,0),null);
  assert.equal(mcnairPlan('37',MCNAIR_RING,27.3,25.3),null);
});