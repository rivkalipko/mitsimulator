import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BRAIN_VIEW, brainNodes, projectBrainNode } from '../js/bcs-anamorph.mjs';

test('original anamorphic installation aligns at its marked viewing position',()=>{
  const nodes=brainNodes();
  assert.equal(nodes.length,100);
  assert.deepEqual(nodes,brainNodes());
  for(const n of nodes){
    const [u,v]=projectBrainNode(n);
    assert.ok(Math.abs(u-n.u)<1e-12);
    assert.ok(Math.abs(v-n.v)<1e-12);
    assert.ok(n.radius>0&&n.depth>5&&n.depth<12);
  }
  assert.equal(nodes.filter(n=>n.u>0).length,50);
  assert.equal(nodes.filter(n=>n.u<0).length,50);
});
test('off-axis travel disrupts alignment and nodes fit the high central void',()=>{
  const nodes=brainNodes(), errors=nodes.map(n=>{
    const [u]=projectBrainNode(n,{...BRAIN_VIEW,x:3});
    return u-n.u;
  });
  assert.ok(Math.max(...errors)-Math.min(...errors)>.20);
  for(const n of nodes) {
    assert.ok(Math.abs(n.x)+4*n.radius<6);
    assert.ok(n.z-4*n.radius>-5.35&&n.z+4*n.radius<5);
    assert.ok(n.y-4*n.radius>3.6&&n.y+4*n.radius<12);
  }
  assert.equal(projectBrainNode(nodes[0],{...BRAIN_VIEW,z:-10}),null);
});
test('active atrium renderer uses a bounded static installation, cables and unobstructed floor mark',()=>{
  const s=readFileSync(new URL('../js/bcs-atrium.js',import.meta.url),'utf8');
  assert.match(s,/for\(const node of brainNodes\(\)\)/);
  assert.match(s,/new THREE.Mesh\(neurons.geometry\(\),atriumMaterial\(light\)\)/);
  assert.match(s,/new THREE.LineSegments\(wireGeometry/);
  assert.match(s,/marker.position.set\(BRAIN_VIEW.x,.017,BRAIN_VIEW.z\)/);
  const addition=s.slice(s.indexOf('const neurons=new Acc()'),s.indexOf('const contact = new THREE.Mesh'));
  assert.doesNotMatch(addition,/solid\(|indexSolid\(|wall\(/);
});
