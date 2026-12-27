import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CAFE_GROUPS,CHAIR_OFFSETS,UMBRELLA_RADIUS,cafeFootprints} from '../js/kendall-cafe-layout.mjs';
const data=JSON.parse(readFileSync(new URL('../campus.json',import.meta.url),'utf8'));
function pip(x,z,p){let inPoly=false;for(let i=0,j=p.length-2;i<p.length;j=i,i+=2)
  if((p[i+1]>z)!==(p[j+1]>z)&&x<(p[j]-p[i])*(z-p[i+1])/(p[j+1]-p[i+1])+p[i])inPoly=!inPoly;
  return inPoly;}
function distance(x,z,p){let best=Infinity;for(let i=0;i<p.length-2;i+=2){
  let a=p[i],b=p[i+1],c=p[i+2],d=p[i+3],den=(c-a)**2+(d-b)**2;if(!den)continue;
  let t=Math.max(0,Math.min(1,((x-a)*(c-a)+(z-b)*(d-b))/den));
  best=Math.min(best,Math.hypot(x-a-t*(c-a),z-b-t*(d-b)));}return best;}
test('movable cafe groups stay on mapped paving clear of roads, grass and trees',()=>{
  for(const [x,z] of CAFE_GROUPS) for(let a=0;a<Math.PI*2;a+=Math.PI/8) {
    const xx=x+1.25*Math.cos(a),zz=z+1.25*Math.sin(a);
    assert.ok(!data.G.some(p=>pip(xx,zz,p)));
    assert.ok(!data.B.some(b=>pip(xx,zz,b.p)));
    assert.ok(data.R.every(r=>distance(xx,zz,r.p)-r.w/2>.85));
    for(let j=0;j<data.T.length;j+=2)assert.ok(Math.hypot(xx-data.T[j],zz-data.T[j+1])>4);
  }
});
test('seating collision footprints do not overlap or obstruct canopy clearance',()=>{
  const f=cafeFootprints();assert.equal(f.length,12);
  assert.ok(UMBRELLA_RADIUS>=Math.max(...CHAIR_OFFSETS.map(([x,z])=>Math.hypot(x,z))));
  for(let i=0;i<f.length;i++)for(let j=0;j<i;j++)
    assert.ok(Math.hypot(f[i].x-f[j].x,f[i].z-f[j].z)>f[i].r+f[j].r);
});
