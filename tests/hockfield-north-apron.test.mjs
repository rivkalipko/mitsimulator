import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { HOCKFIELD_NORTH_APRON as apron, HOCKFIELD_NORTH_LEVEL as level } from '../js/hockfield-north-apron.mjs';
import { campusBenchSurvey } from '../js/campus-bench-survey.js';
const data=JSON.parse(fs.readFileSync(new URL('../campus.json',import.meta.url),'utf8'));
const inside=(x,z,p)=>{let b=false;for(let i=0,j=p.length-2;i<p.length;j=i,i+=2)if((p[i+1]>z)!==(p[j+1]>z)&&x<(p[j]-p[i])*(z-p[i+1])/(p[j+1]-p[i+1])+p[i])b=!b;return b;};
const edges=p=>p.flatMap((x,i)=>i%2===0?[[[x,p[i+1]],[p[(i+2)%p.length],p[(i+3)%p.length]]]]:[]);
const vertices=p=>p.flatMap((x,i)=>i%2===0?[[x,p[i+1]]]:[]);
const crosses=(a,b,c,d)=>{let ux=b[0]-a[0],uz=b[1]-a[1],vx=d[0]-c[0],vz=d[1]-c[1],den=ux*vz-uz*vx;if(Math.abs(den)<1e-9)return false;let t=((c[0]-a[0])*vz-(c[1]-a[1])*vx)/den,u=((c[0]-a[0])*uz-(c[1]-a[1])*ux)/den;return t>0&&t<1&&u>0&&u<1;};
const overlaps=(p,q)=>vertices(p).some(v=>inside(...v,q))||vertices(q).some(v=>inside(...v,p))||edges(p).some(([a,b])=>edges(q).some(([c,d])=>crosses(a,b,c,d)));
test('north apron occupies only the existing paved gap, not grass or building footprints',()=>{
 assert.equal(level,.06);
 for(const lawn of data.G)assert.ok(!overlaps(apron,lawn),'apron overlaps mapped grass');
 for(const b of data.B.filter(b=>!(b.m>=1)))assert.ok(!overlaps(apron,b.p),'apron overlaps building at grade');
 for(const r of data.R.filter(r=>!['footway','path','pedestrian','steps'].includes(r.k))){
   for(let i=0;i<r.p.length-2;i+=2){
    const [x,z,nx,nz]=r.p.slice(i,i+4),l=Math.hypot(nx-x,nz-z),w=r.w/2;
    if(l<1e-6)continue;
    const dx=(nz-z)/l*w,dz=(x-nx)/l*w;
    const strip=[x+dx,z+dz,nx+dx,nz+dz,nx-dx,nz-dz,x-dx,z-dz];
    assert.ok(!overlaps(apron,strip),'apron overlaps road or cycleway');
   }
 }
});
test('existing surveyed seats lie fully on the apron and the linked passage remains continuous',()=>{
 const seats=campusBenchSurvey.filter(([id])=>id>=239&&id<=245);
 assert.equal(seats.length,7);
 for(const [,x,z,tx,tz,L,D] of seats)for(const a of [-1,1])for(const b of [-1,1])
   assert.ok(inside(x+a*tx*L/2-b*tz*D/2,z+a*tz*L/2+b*tx*D/2,apron));
 for(let x=208;x<=260;x+=.5)assert.ok(inside(x,-268+(x-203)*.1,apron));
});
test('active world renders, supports and maps the same polygon',()=>{
 const src=fs.readFileSync(new URL('../js/world.js',import.meta.url),'utf8');
 assert.match(src,/addFlatPoly\(northApron,HOCKFIELD_NORTH_APRON,null,HOCKFIELD_NORTH_LEVEL/);
 assert.match(src,/lawnPlacement\.addGround\(apronGeometry,true\)/);
 assert.match(src,/poly\(HOCKFIELD_NORTH_APRON\);g\.fill\(\)/);
});
