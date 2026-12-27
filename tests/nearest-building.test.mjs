import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { nearestBuildingInCells } from '../js/nearest-building.mjs';

const CELL=32;
function inside(b,x,z) {
  if (x<b.minx || x>b.maxx || z<b.minz || z>b.maxz) return false;
  const inRing = r => {
    let result=false;
    for(let i=0,j=r.length-2;i<r.length;j=i,i+=2){
      if((r[i+1]>z)!==(r[j+1]>z) && x<(r[j]-r[i])*(z-r[i+1])/(r[j+1]-r[i+1])+r[i]) result=!result;
    }
    return result;
  };
  return inRing(b.ring) && !b.holes.some(inRing);
}
function distance(px,pz,ax,az,bx,bz) {
  const dx=bx-ax,dz=bz-az,l2=dx*dx+dz*dz;
  let t=l2>0?((px-ax)*dx+(pz-az)*dz)/l2:0;t=t<0?0:t>1?1:t;
  const qx=ax+dx*t,qz=az+dz*t;
  return (px-qx)*(px-qx)+(pz-qz)*(pz-qz);
}
function reference(hash,x,z,maxD,dist) {
  let best=null,bd=maxD*maxD;
  const ix=Math.floor(x/CELL),iz=Math.floor(z/CELL);
  for(let a=-1;a<=1;a++)for(let c=-1;c<=1;c++){
    for(const b of hash.get((ix+a)*100003+iz+c)||[]){
      if(!b.ref&&!b.name)continue;
      if(inside(b,x,z))return {b,d:0};
      for(let i=0;i<b.ring.length;i+=2){
        const j=(i+2)%b.ring.length;
        const d2=dist(x,z,b.ring[i],b.ring[i+1],b.ring[j],b.ring[j+1]);
        if(d2<bd){bd=d2;best=b;}
      }
    }
  }
  return best?{b:best,d:Math.sqrt(bd)}:null;
}
function index(rows) {
  const hash=new Map();
  for(const b of rows){
    for(let ix=Math.floor((b.minx-2)/CELL);ix<=Math.floor((b.maxx+2)/CELL);ix++)
      for(let iz=Math.floor((b.minz-2)/CELL);iz<=Math.floor((b.maxz+2)/CELL);iz++){
        const key=ix*100003+iz;
        if(!hash.has(key))hash.set(key,[]);
        hash.get(key).push(b);
      }
  }
  return hash;
}
function record(ring,ref,holes=[]){
  const xs=ring.filter((_,i)=>!(i%2)),zs=ring.filter((_,i)=>i%2);
  return {ring,ref,holes,minx:Math.min(...xs),maxx:Math.max(...xs),minz:Math.min(...zs),maxz:Math.max(...zs)};
}
test('nearest building result parity on actual map footprints and fewer edge tests',()=>{
  const data=JSON.parse(readFileSync(new URL('../campus.json',import.meta.url),'utf8'));
  const hash=index(data.B.filter(b=>b.ref||b.n).map(b=>record(b.p,b.ref||b.n,b.holes||[])));
  let oldCalls=0,newCalls=0;
  for(let x=-800;x<=500;x+=17)for(let z=-420;z<=450;z+=19){
    const old=reference(hash,x,z,9,(...a)=>{oldCalls++;return distance(...a);});
    const next=nearestBuildingInCells(hash,CELL,x,z,9,inside,(...a)=>{newCalls++;return distance(...a);});
    assert.equal(next?.b,old?.b); assert.equal(next?.d,old?.d);
  }
  assert.ok(oldCalls>0 && newCalls<oldCalls*.4, `${newCalls}/${oldCalls}`);
  console.log(`Nearest-building polygon edge tests: ${oldCalls} → ${newCalls}`);
});
test('original ties, holes and zero-distance containment priority',()=>{
  const a=record([0,0,4,0,4,4,0,4],'a');
  const b=record([4,0,8,0,8,4,4,4],'b');
  const h=record([12,0,20,0,20,8,12,8],'hole',[[14,2,18,2,18,6,14,6]]);
  const hash=index([a,b,h]);
  for(const [x,z,maxD] of [[4,2,9],[4,5,9],[16,4,9],[16,4,1],[4,2,0]]){
    assert.deepEqual(nearestBuildingInCells(hash,CELL,x,z,maxD,inside,distance),reference(hash,x,z,maxD,distance));
  }
});
