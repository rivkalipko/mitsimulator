import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DOME_RINGS,domeRing,domeCoffers } from '../js/lobby-dome-relief.mjs';

const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0);
test('Lobby 7 relief retains the octagonal model envelope and stays above pedestrian space',()=>{
  assert.deepEqual(DOME_RINGS,[[16,10.65,15.76],[10.6,7.05,18.8],[2.22,1.55,20.77]]);
  const panels=domeCoffers(),points=panels.flatMap(p=>p.faces.flatMap(f=>f.points));
  assert.equal(panels.length,104);
  assert.equal(Math.min(...points.map(p=>p[1])),15.76);
  assert.equal(Math.max(...points.map(p=>p[1])),20.77);
  for(const band of [0,1])for(const p of domeRing(DOME_RINGS[band])){
    assert.ok(points.some(q=>q.every((x,i)=>Math.abs(x-p[i])<1e-8)));
  }
  assert.ok(points.every(p=>p.every(Number.isFinite)&&p[0]>-12&&p[0]<22&&Math.abs(p[2])<11));
});
test('coffer relief triangles face inward, are nondegenerate and have depth in every cell',()=>{
  for(const p of domeCoffers()){
    assert.ok(p.normal[1]<0);
    for(const f of p.faces){
      const [a,b,c]=f.points;
      assert.ok(dot(cross(sub(b,a),sub(c,a)),p.normal)>1e-6);
    }
    const lip=p.faces.find(f=>f.tone===0).points[0];
    const well=p.faces.find(f=>f.tone===4).points[0];
    assert.ok(dot(sub(lip,well),p.normal)>p.depth-.005);
  }
});
test('relief is rendered in one mesh and skylight layers remain on existing dome',()=>{
  const source=readFileSync(new URL('../js/corridor-lobbies.js',import.meta.url),'utf8');
  assert.match(source,/for\(const panel of domeCoffers\(\)\) for\(const face of panel.faces\)/);
  assert.match(source,/new THREE.Mesh\(geometry,relief\)/);
  assert.match(source,/glassGrid,5,20.745/);
  assert.match(source,/b\.part\(glazing,sky,5,20.77/);
  assert.doesNotMatch(source,/function domeTexture\(/);
});
