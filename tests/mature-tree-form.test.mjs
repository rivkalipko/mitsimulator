import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {matureAllee,matureBranchPlan} from '../js/mature-tree-form.mjs';
test('mature form is localized to existing Killian scale band',()=>{
  assert.equal(matureAllee(10+.410*100,-15+.912*100),true);
  assert.equal(matureAllee(10,-15),false);
  assert.equal(matureAllee(10+.410*100+.912*55,-15+.912*100-.410*55),false);
  assert.equal(matureAllee(-900,800),false);
});
test('curved tapered branches have bounded shape and representative winter branching',()=>{
  const a=matureBranchPlan(300,4.4,true),b=matureBranchPlan(300,4.4,true);
  assert.deepEqual(a,b);
  assert.equal(a.trunk[0][3],.24);
  assert.ok(a.trunk.at(-1)[3]<.02);
  assert.equal(a.branches.length,21);
  assert.equal(a.tips.length,21);
  for(const p of [a.trunk,...a.branches]){
    assert.ok(p.length>=3);
    for(const [i,v] of p.entries()){
      assert.ok(v.every(Number.isFinite));
      assert.ok(Math.hypot(v[0],v[2])<3.8);
      assert.ok(v[1]<=4.4+3.8);
      if(i)assert.ok(v[3]<p[i-1][3]);
    }
  }
  const leaf=matureBranchPlan(200,4.2,false);
  assert.equal(leaf.branches.length,5);
  assert.equal(leaf.tips.length,0);
});
test('active tree renderer keeps placement/collision and bounded instance batching',()=>{
 const s=readFileSync(new URL('../js/nature.js',import.meta.url),'utf8');
 assert.match(s,/matureAllee\(T\[i\*2\],T\[i\*2\+1\]\)/);
 assert.match(s,/place\(trunk,list,v\.h\)/);
 assert.match(s,/place\(trunk,matureBare,4\.4\)/);
 assert.match(s,/world\.addPost\(x, z, grade - 0\.2 \* sc\.y, grade \+ trunkHeight \* sc\.y, \.21 \* s\)/);
 assert.match(s,/new THREE\.InstancedMesh\(matureTrunkGeometry/);
 assert.match(s,/g\.computeVertexNormals\(\)/);
 assert.match(s,/if\(mature&&i%4===0\)p\.lerp\(center,\.36\)/);
});
