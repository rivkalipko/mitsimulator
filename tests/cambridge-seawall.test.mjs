import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { seawallPanels } from '../js/cambridge-seawall.mjs';
const data=JSON.parse(readFileSync(new URL('../campus.json',import.meta.url),'utf8'));
const normal=([a,b,c])=>{const u=b.map((v,i)=>v-a[i]),v=c.map((v,i)=>v-a[i]);return [u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];};
test('historic Cambridge frontage masonry is bounded and excludes bridge and sailing pavilion',()=>{
 const panels=seawallPanels(data.W[0]);
 assert.ok(panels.length>2000 && panels.length<6000);
 const zones=new Set();
 for(const {kind,points} of panels){
  assert.ok(points.flat().every(Number.isFinite));
  const [x,,z]=points[0]; assert.ok(Math.abs(z-(280-.452*x))<26);
  assert.ok(x>=-321&&x<=741 && !(x>-74&&x<9) && !(x>321&&x<419));
  zones.add(x<0?0:x<400?1:2);
  const n=normal(points); assert.ok(kind==='coping'?n[1]>0:n[2]>0);
  assert.ok(points.every(p=>p[1]>=-1.55&&p[1]<=.074));
 }
 assert.equal(zones.size,3);
});
test('no accidental treatment of separate ponds or Boston shoreline',()=>{
 for(const w of data.W.slice(1)) assert.deepEqual(seawallPanels(w),[]);
 assert.deepEqual(seawallPanels([]),[]);
});
test('seawall deterministic',()=>assert.deepEqual(seawallPanels(data.W[0]),seawallPanels(data.W[0])));
