// Schematic 2021 Hayden Library courtyard landscape reconstruction.
// Primary designer photographs (September 2023) show a paved central room,
// low lush planting beds, nine Katsura trees and sinuous dark slatted seating:
// https://www.stimsonstudio.com/mit-hayden-library
// https://www.scup.org/award-winner/mit-hayden-library-lipchitz-courtyard/
// https://betterworld.mit.edu/building-14-courtyard/
// The precise planting/bench geometry below is representative, not a survey.
// Preserve the mapped courtyard outline, nine existing tree positions, and
// clear circulation along all four walls and across the middle.
const local=(u,v)=>[234.5+.912*u+.410*v,42.2-.410*u+.912*v];
const ring=points=>points.flatMap(([u,v])=>local(u,v));
const rowA=[[-8.1,-3.60],[-6.0,-3.15],[-3.2,-3.45],[0,-3.55],[3.25,-3.35],[6.2,-3.15],[8.1,-3.70]];
const rowB=[[-8.1,3.65],[-6.0,3.9],[-3.2,3.45],[0,3.3],[3.3,3.65],[6.3,3.9],[8.1,3.7]];
// Leave ~2m wall walk outside the planted strips and an open central crossway.
export const HAYDEN_BEDS=[
  ring([...rowA,[8.2,-8.2],[4.8,-8.7],[-3.5,-8.7],[-8.4,-8.0]]),
  ring([...rowB,[8.3,8.4],[3.5,9],[-4.4,9],[-8.3,8.2]]),
  ...[-5,0,5].map(u=>ring(Array.from({length:12},(_,i)=>[u+Math.cos(i*Math.PI/6)*.84,Math.sin(i*Math.PI/6)*.84]))),
];
export const HAYDEN_TREES=[-5,0,5].flatMap(v=>[-5,0,5].flatMap(u=>local(u,v)));
export const HAYDEN_BENCH_PATHS=[rowA,rowB].map(ring);
export const HAYDEN_BENCH_WIDTH=.49;
// Smoothly subdivide the source schematic seat centerline in local X/Z.
// Adjacent sections share exact cross-section vertices so there are no gaps.
export function haydenBenchSections(path){
  const p=Array.from({length:path.length/2},(_,i)=>[path[2*i],path[2*i+1]]);
  const nodes=[];
  for(let i=0;i<p.length-1;i++){
    const a=p[i],b=p[i+1],before=p[Math.max(0,i-1)],after=p[Math.min(p.length-1,i+2)],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.27);
    for(let j=0;j<n;j++){
      const t=j/n,t2=t*t,t3=t2*t;
      nodes.push(a.map((v,k)=>.5*((2*v)+(-before[k]+b[k])*t+(2*before[k]-5*v+4*b[k]-after[k])*t2+(-before[k]+3*v-3*b[k]+after[k])*t3)));
    }
  }
  nodes.push(p.at(-1));
  return nodes.map(([x,z],i)=>{
    const a=nodes[Math.max(0,i-1)],b=nodes[Math.min(nodes.length-1,i+1)],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);
    return {x,z,nx:dz/l,nz:-dx/l};
  });
}
const inside=(x,z,p)=>{let yes=false;for(let i=0,j=p.length-2;i<p.length;j=i,i+=2)if((p[i+1]>z)!==(p[j+1]>z)&&x<(p[j]-p[i])*(z-p[i+1])/(p[j+1]-p[i+1])+p[i])yes=!yes;return yes;};
const hash=(n)=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);};
// Low mixed evergreen/fern-like foliage of representative species/forms,
// with no solid collision geometry. Restrict full plant radius to beds
// and retain setbacks from bench edges/trunks.
export function haydenPlants(){
  const plants=[], seats=HAYDEN_BENCH_PATHS.flatMap(haydenBenchSections);
  for(let i=0;i<25;i++)for(let j=0;j<25;j++){
    const k=i*53+j,u=-9+i*.74+(hash(k)-.5)*.3,v=-9+j*.74+(hash(k+23)-.5)*.3;
    const [x,z]=local(u,v),r=.22+hash(k+67)*.19;
    if(!HAYDEN_BEDS.slice(0,2).some(b=>[0,1,2,3,4,5,6,7].every(d=>inside(x+r*Math.cos(d*Math.PI/4),z+r*Math.sin(d*Math.PI/4),b))))continue;
    if(seats.some(s=>Math.hypot(x-s.x,z-s.z)<r+.36))continue;
    if(HAYDEN_TREES.some((t,n)=>n%2===0&&Math.hypot(x-t,z-HAYDEN_TREES[n+1])<r+.38))continue;
    plants.push({x,z,r,kind:hash(k+56)<.58?'groundcover':hash(k+15)<.52?'fern':'shrub',seed:k});
  }
  return plants;
}
export function haydenGarden(data){
 const outer=data.A?.find(a=>a.n==='Lipchitz Courtyard')?.p;
 if(!outer||outer.length!==12||!outer.every(Number.isFinite))return null;
 const same=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
 if(!data.G?.some(r=>same(r,outer)||same(r,HAYDEN_BEDS[0])))return null;
 return {outer,beds:HAYDEN_BEDS};
}
export function prepareHaydenGarden(data){
 const g=haydenGarden(data);if(!g)return;
 const index=data.G.findIndex(r=>r.length===g.outer.length&&r.every((x,i)=>x===g.outer[i]));
 if(index<0)return;
 data.G.splice(index,1,...g.beds.map(r=>[...r]));
 data.T.push(...HAYDEN_TREES);
}
