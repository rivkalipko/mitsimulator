import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PACIFIC_PLAZA, PACIFIC_BENCHES, PACIFIC_BENCH_WIDTH, PACIFIC_PLAZA_Y, PACIFIC_BENCH_Y, pacificPoint,pacificBenchSections } from '../js/pacific-plaza-layout.mjs';
const data=JSON.parse(fs.readFileSync(new URL('../campus.json',import.meta.url),'utf8'));
const inside=(x,z,p)=>{let v=false;for(let i=0,j=p.length-2;i<p.length;j=i,i+=2)if((p[i+1]>z)!==(p[j+1]>z)&&x<(p[j]-p[i])*(z-p[i+1])/(p[j+1]-p[i+1])+p[i])v=!v;return v;};
const dist=(p,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz)));return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dz);};
const segments=PACIFIC_BENCHES.flatMap(path=>path.slice(1).map((p,i)=>[path[i],p]));
const piers=[[-565.56,129],[-562.12,127.52],[-555.48,126.6],[-550.9,128.8]];
const trees=data.T.flatMap((x,i)=>i%2===0&&x>-590&&x<-545&&data.T[i+1]>118&&data.T[i+1]<160?[[x,data.T[i+1]]]:[]);
test('plaza bench sections remain within existing footprint, clear tree trunks and columns',()=>{
 assert.equal(segments.length,6);
 assert.equal(PACIFIC_BENCH_Y,.47);assert.equal(PACIFIC_PLAZA_Y,.088);
 for(const path of PACIFIC_BENCHES){
  const sections=pacificBenchSections(path);
  assert.equal(sections.length,3);
  for(const q of sections)assert.ok(Math.hypot(q.nx,q.nz)<1.1);
  for(let i=1;i<sections.length;i++){
    const a=sections[i-1],b=sections[i];
    for(let j=0;j<=20;j++){
     const t=j/20,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t;
     for(const d of [-1,1]){
      const edge=PACIFIC_BENCH_WIDTH/2*d,ex=x+edge*(a.nx+(b.nx-a.nx)*t),ez=z+edge*(a.nz+(b.nz-a.nz)*t);
      assert.ok(inside(ex,ez,PACIFIC_PLAZA),'seat edge outside plaza');
      for(const building of data.B)if(!(building.m>=1)&&building.p.some((v,k)=>k%2===0&&v>-590&&v<-545&&building.p[k+1]>118&&building.p[k+1]<160))assert.ok(!inside(ex,ez,building.p),'seat intersects mapped ground floor');
     }
     for(const p of [...trees,...piers])assert.ok(Math.hypot(x-p[0],z-p[1])>1.1,'bench/trunk or pier overlap');
    }
  }
 }
});
test('central walking strip stays clear, benches do not touch mapped roads/footways',()=>{
 for(let v=1;v<=22.5;v+=.5)for(const u of [4.1,4.6,5.1]){
   const p=pacificPoint(u,v);assert.ok(inside(...p,PACIFIC_PLAZA));
   for(const [a,b] of segments)assert.ok(dist(p,a,b)>1,'bench blocks 1m walking strip');
 }
 for(const road of data.R){
  if(!road.p.some((x,i)=>i%2===0&&x>-590&&x<-540&&road.p[i+1]>115&&road.p[i+1]<165))continue;
  for(let i=2;i<road.p.length;i+=2)for(const [a,b] of segments){
   const q=road.p.slice(i-2,i),r=road.p.slice(i,i+2);
   for(let j=0;j<=20;j++){
    const p=a.map((x,k)=>x+(b[k]-x)*j/20);
    assert.ok(dist(p,q,r)>(road.w??2.4)/2+PACIFIC_BENCH_WIDTH/2,'bench intersects mapped way');
   }
  }
 }
});
test('active custom W46 renderer uses shared paving/support and same rail path',()=>{
 const src=fs.readFileSync(new URL('../js/west-campus-buildings.js',import.meta.url),'utf8');
 assert.match(src,/buildVassarForecourt\(world, group, trim\)/);
 assert.match(src,/groundTex\.hockfieldPavers/);
 assert.match(src,/lawnPlacement\.addGround\(paved\.geometry,true\)/);
 assert.match(src,/addRail\(a\.x,a\.z,b\.x,b\.z,PACIFIC_PLAZA_Y,PACIFIC_BENCH_Y,PACIFIC_BENCH_WIDTH\)/);
});
