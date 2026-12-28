import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const campus=JSON.parse(fs.readFileSync(new URL('../campus.json',import.meta.url),'utf8'));
const code=fs.readFileSync(new URL('../js/campus-river-details.js',import.meta.url),'utf8');
test('Walker rear stairs follow two surveyed paths and safe rise increments',()=>{
  const snippet=code.slice(code.indexOf('const walkerRear='),code.indexOf('function walkerRearDoor'));
  const values=vm.runInNewContext(snippet+';({walkerRear,walkerRearEntries,walkerRearRise,walkerRearWidth,walkerRearSteps})',
    {frame:(x,z,tx,tz)=>({x,z,tx,tz,nx:-tz,nz:tx})});
  const {walkerRear:f,walkerRearEntries:entries,walkerRearRise:rise,walkerRearWidth:width,walkerRearSteps:steps}=values;
  const paths=campus.R.filter(r=>r.k==='steps'&&r.p[0]>280&&r.p[0]<320&&r.p[1]>-20&&r.p[1]<10);
  assert.equal(paths.length,2);
  assert.ok(rise/steps<=0.16);
  for(const [i,{u,landing,end}] of entries.entries()){
    assert.ok((end-landing)/steps>=0.45);
    assert.equal(width,paths[i].w);
    for(const [d,k] of [[end,0],[landing,2]]){
      const x=f.x+f.tx*u+f.nx*d,z=f.z+f.tz*u+f.nz*d;
      // Paths jog slightly (up to 0.2m) relative to the wall-normal axis.
      assert.ok(Math.hypot(x-paths[i].p[k],z-paths[i].p[k+1])<0.20);
    }
  }
});
