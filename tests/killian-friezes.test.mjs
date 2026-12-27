import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { KILLIAN_PANELS, killianPanelFaces, killianAtlasSize, killianAtlasUV, drawKillianAtlas } from '../js/killian-friezes.js';

const data=JSON.parse(readFileSync(new URL('../campus.json',import.meta.url),'utf8'));
const byRef=new Map();
for (const b of data.B) {
  if (!byRef.has(b.ref)) byRef.set(b.ref,{parts:[]});
  byRef.get(b.ref).parts.push({...b,base:b.m||0,top:b.h,wallTop:b.h,ring:b.p});
}
const axis={x:.4055006760777106,z:.9140947443785681};
const faces=killianPanelFaces(byRef,axis);
assert.equal(faces.length,10);
assert.deepEqual(faces.map(x=>x.label), ['COPERNICVS','DARWIN','LEONARDO DA VINCI','ARCHIMEDES','FARADAY','LAVOISIER','PASTEVR','FRANKLIN','NEWTON','ARISTOTLE']);
assert.deepEqual(faces.map(x=>x.ref), ['1','1','1','3','3','4','4','2','2','2']);
for (const f of faces) {
  const p=byRef.get(f.ref).parts.find(b=>b.top===24&&b.base===0);
  const n=[f.nx,f.nz],support=Math.max(...p.ring.filter((_,i)=>i%2===0).map((x,i)=>x*n[0]+p.ring[2*i+1]*n[1]));
  assert(Math.abs(f.x*n[0]+f.z*n[1]-support)<1e-8);
  assert(Math.abs(Math.hypot(...n)-1)<1e-8);
  assert(f.w>=10&&f.w<=17&&f.top===24);
  for (const sign of [-1,1]) {
    const x=f.x+sign*f.nz*f.w/2,z=f.z-sign*f.nx*f.w/2;
    assert(Math.abs(x*n[0]+z*n[1]-support)<1e-8);
  }
  const [u0,v0,u1,v1]=killianAtlasUV(f.index,true),[a,b,c,d]=killianAtlasUV(f.index,false);
  assert(u0>=0&&u1<=1&&v0>=0&&v1<=1&&u0<u1&&v0<v1);
  assert.equal(a,u0);assert.equal(c,u1);assert(d<v0&&b<d);
}
// Missing geometry degrades safely, not to incorrect labels on broad walls.
assert.equal(killianPanelFaces(new Map(),axis).length,0);
assert.equal(killianPanelFaces(byRef,{x:0,z:0}).length,0);
for (const q of ['low','high']) {
  const size=killianAtlasSize(q),drawn=[];
  const ctx={clearRect(){},fillText(t,x,y){drawn.push([t,x,y])},
    measureText(t){return {width:t.length*parseFloat(this.font.split(' ')[1])*.56}}};
  drawKillianAtlas(ctx,q);
  assert.equal(drawn.length,80);
  assert(drawn.every(([t,x,y])=>x>0&&x<size.width&&y>0&&y<size.height&&t.length>0));
  assert.deepEqual(drawn.filter((_,i)=>i%2===1).map(x=>x[0]),
    KILLIAN_PANELS.flatMap(p=>[...p[3],p[2]]));
}
console.log('Killian Court archival panel placement and atlas tests passed');
