import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {HAYDEN_BEDS,HAYDEN_TREES,HAYDEN_BENCH_PATHS,HAYDEN_BENCH_WIDTH,haydenGarden,prepareHaydenGarden,haydenBenchSections,haydenPlants} from '../js/hayden-garden-layout.mjs';
const data=JSON.parse(readFileSync(new URL('../campus.json',import.meta.url),'utf8'));
function inside(x,z,p){let yes=false;for(let i=0,j=p.length-2;i<p.length;j=i,i+=2)if((p[i+1]>z)!==(p[j+1]>z)&&x<(p[j]-p[i])*(z-p[i+1])/(p[j+1]-p[i+1])+p[i])yes=!yes;return yes;}
const pts=p=>Array.from({length:p.length/2},(_,i)=>p.slice(i*2,i*2+2));
const local=(u,v)=>[234.5+.912*u+.410*v,42.2-.410*u+.912*v];
test('schematic perimeter planting beds and nine existing trees remain inside mapped courtyard',()=>{
 const g=haydenGarden(data);assert.ok(g);
 for(const b of HAYDEN_BEDS)for(const p of pts(b))assert.ok(inside(...p,g.outer));
 assert.equal(HAYDEN_TREES.length,18);
 for(const p of pts(HAYDEN_TREES)){assert.ok(HAYDEN_BEDS.some(b=>inside(...p,b)));assert.ok(!data.B.some(b=>inside(...p,b.p)));}
 // The broad central paved room is open except the three small tree islands.
 for(const u of [-8,-2.5,2.5,8])for(const v of [-2,0,2])assert.ok(!HAYDEN_BEDS.some(b=>inside(...local(u,v),b)));
});
test('curved bench edges are finite, continuous, away from tree trunks and keep edge passages wide',()=>{
 const g=haydenGarden(data),trees=pts(HAYDEN_TREES),r=HAYDEN_BENCH_WIDTH/2;
 for(const path of HAYDEN_BENCH_PATHS){
   const sections=haydenBenchSections(path);assert.ok(sections.length>50);
   for(let i=0;i<sections.length;i++){
     const p=sections[i];assert.ok([p.x,p.z,p.nx,p.nz].every(Number.isFinite));
     assert.ok(Math.abs(Math.hypot(p.nx,p.nz)-1)<1e-8);
     for(const s of [-1,1])assert.ok(inside(p.x+s*p.nx*r,p.z+s*p.nz*r,g.outer));
     assert.ok(trees.every(([x,z])=>Math.hypot(x-p.x,z-p.z)>r+.65));
     if(i)assert.ok(Math.hypot(p.x-sections[i-1].x,p.z-sections[i-1].z)<.4);
   }
 }
});
test('understory plant radii stay inside the larger beds and away from benches',()=>{
 const plants=haydenPlants(),s=HAYDEN_BENCH_PATHS.flatMap(haydenBenchSections);
 assert.ok(plants.length>150&&plants.length<350);
 assert.deepEqual(plants,haydenPlants());
 for(const p of plants){
   assert.ok(HAYDEN_BEDS.slice(0,2).some(b=>Array.from({length:8},(_,i)=>i*Math.PI/4).every(a=>inside(p.x+p.r*Math.cos(a),p.z+p.r*Math.sin(a),b))));
   assert.ok(s.every(e=>Math.hypot(p.x-e.x,p.z-e.z)>p.r+.35));
 }
});
test('prepare replaces original mapped grass only, once, without changing road or area arrays',()=>{
 const d=structuredClone(data),A=structuredClone(d.A),R=structuredClone(d.R),t=d.T.length,n=d.G.length;
 prepareHaydenGarden(d);prepareHaydenGarden(d);
 assert.equal(d.G.length,n+HAYDEN_BEDS.length-1);assert.equal(d.T.length,t+18);
 for(const b of HAYDEN_BEDS)assert.ok(d.G.some(r=>JSON.stringify(r)===JSON.stringify(b)));
 assert.deepEqual(d.A,A);assert.deepEqual(d.R,R);
 const missing={A:[],G:[],T:[]};prepareHaydenGarden(missing);assert.deepEqual(missing.T,[]);
});
test('active renderer shares support mesh and exact bench collision geometry',()=>{
 const s=readFileSync(new URL('../js/hayden-garden.js',import.meta.url),'utf8');
 assert.match(s,/world\.lawnPlacement\.addGround\(pg,true\)/);
 assert.match(s,/world\.addRail\(a\.x,a\.z,b\.x,b\.z,\.02,level,HAYDEN_BENCH_WIDTH\)/);
 assert.match(s,/Hayden courtyard curved slatted benches/);
});
