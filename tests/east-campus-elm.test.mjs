import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {eastCampusElm,elmBranchPlan} from '../js/mature-tree-form.mjs';
test('elm habit restricted to the central courtyard mapped trees',()=>{
 const d=JSON.parse(readFileSync(new URL('../campus.json',import.meta.url),'utf8'));
 const actual=[];
 for(let i=0;i<d.T.length;i+=2)if(eastCampusElm(d.T[i],d.T[i+1]))actual.push(d.T.slice(i,i+2));
 assert.equal(actual.length,9);assert.ok(actual.some(([x,z])=>x===313.1&&z===-72.8));
 for(const [x,z] of [[286.4,-115.9],[318.5,-94.7],[330.4,-62],[10,60]])assert.equal(eastCampusElm(x,z),false);
});
test('vase branching rises through a broad upper crown and is deterministic',()=>{
 const p=elmBranchPlan(790,true);assert.deepEqual(p,elmBranchPlan(790,true));
 assert.equal(p.trunk[0][3],.24);assert.equal(p.branches.length,35);assert.equal(p.tips.length,35);
 for(const limb of [p.trunk,...p.branches]) for(let i=0;i<limb.length;i++){
  assert.ok(limb[i].every(Number.isFinite));assert.ok(Math.hypot(...[limb[i][0],limb[i][2]])<6);
  assert.ok(limb[i][1]<13);if(i){assert.ok(limb[i][3]<limb[i-1][3]);assert.ok(limb[i][1]>limb[i-1][1]);}
 }
 assert.ok(p.branches.filter(b=>b.length===5).length===7);
 assert.ok(p.branches.some(b=>b.at(-1)[1]>10&&Math.hypot(b.at(-1)[0],b.at(-1)[2])>3.5));
});
test('renderer uses existing placement, size, posts and seasonal ground cover',()=>{
 const s=readFileSync(new URL('../js/nature.js',import.meta.url),'utf8');
 assert.match(s,/eastCampusElm\(T\[i\*2\],T\[i\*2\+1\]\)/);
 assert.match(s,/place\(trunk,v,variants\[k\]\.h\)/);
 assert.match(s,/place\(trunk,elmBare,4\.4\)/);
 assert.match(s,/\.\.\.elmGroups\.flat\(\), \.\.\.bare, \.\.\.matureBare, \.\.\.elmBare/);
});
