// MIT Facilities identifies rhododendron, hosta, daylily and astilbe in
// President's Garden. https://web.mit.edu/Facilities/environmental/gardens/presidents.html
// These are schematic decorative clusters, not surveyed individual plants.
export function segmentDistance(x,z,ax,az,bx,bz) {
  const dx=bx-ax,dz=bz-az, t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));
  return Math.hypot(x-ax-t*dx,z-az-t*dz);
}
export function ringContains(x,z,p) {
  let yes=false;
  for(let i=0,j=p.length-2;i<p.length;j=i,i+=2) {
    if((p[i+1]>z)!==(p[j+1]>z) && x<(p[j]-p[i])*(z-p[i+1])/(p[j+1]-p[i+1])+p[i])yes=!yes;
  }
  return yes;
}
export function ringEdgeDistance(x,z,p) {
  let d=Infinity;
  for(let i=0;i<p.length;i+=2) {
    const j=(i+2)%p.length;
    d=Math.min(d,segmentDistance(x,z,p[i],p[i+1],p[j],p[j+1]));
  }
  return d;
}
export function presidentsGardenPlants(data) {
  const p=data.A?.find(x=>x.n==="President's Garden")?.p;
  if(!p||p.length<6||p.some(v=>!Number.isFinite(v)))return [];
  const x0=Math.min(...p.filter((_,i)=>i%2===0)),x1=Math.max(...p.filter((_,i)=>i%2===0));
  const z0=Math.min(...p.filter((_,i)=>i%2===1)),z1=Math.max(...p.filter((_,i)=>i%2===1));
  const paths=(data.R||[]).filter(r=>r.p.some((v,i)=>i%2===0&&v>=x0-50&&v<=x1+50&&r.p[i+1]>=z0-50&&r.p[i+1]<=z1+50));
  const buildings=(data.B||[]).filter(b=>b.p.some((v,i)=>i%2===0&&v>=x0-50&&v<=x1+50&&b.p[i+1]>=z0-50&&b.p[i+1]<=z1+50));
  const out=[];
  // Loose mixed planting groups, preserving a broad central lawn and walkway.
  for(let z=z0+1.5;z<z1-1;z+=2.3)for(let x=x0+1.5;x<x1-1;x+=2.3) {
    const edge=ringEdgeDistance(x,z,p);
    if(!ringContains(x,z,p)||edge<1.1||edge>5.0)continue;
    const kind=out.length%5===0?'shrub':out.length%2===0?'hosta':'flower';
    const r=kind==='shrub'?.65:.43;
    if(buildings.some(b=>ringContains(x,z,b.p)||ringEdgeDistance(x,z,b.p)<r+.65))continue;
    if(paths.some(road=> {
      for(let i=0;i<road.p.length-2;i+=2)if(segmentDistance(x,z,...road.p.slice(i,i+4))<(road.w||2)/2+r+.55)return true;
      return false;
    }))continue;
    let nearTree=false;
    for(let i=0;i<(data.T||[]).length;i+=2)if(Math.hypot(x-data.T[i],z-data.T[i+1])<r+.7){nearTree=true;break}
    if(!nearTree)out.push({x,z,r,kind});
    if(out.length===55)return out;
  }
  return out;
}

// Schematic continuous mulch under existing accepted planting clusters. The 
// photographs show brown mulch and large hostas; the exact bed boundary is 
// not surveyed. Conservative triangular tiles remain outside paved routes.
export function presidentsGardenMulch(data,plants=presidentsGardenPlants(data)) {
  const p=data.A?.find(a=>a.n==="President's Garden")?.p;
  if(!p||!plants.length)return [];
  const xs=p.filter((_,i)=>i%2===0),zs=p.filter((_,i)=>i%2);
  const x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs);
  const nearby=r=>r.p.some((v,i)=>i%2===0&&v>=x0-50&&v<=x1+50&&r.p[i+1]>=z0-50&&r.p[i+1]<=z1+50);
  const roads=(data.R||[]).filter(nearby),buildings=(data.B||[]).filter(nearby);
  const centers=plants.map(a=>[a.x,a.z,1.72]);
  for(let i=0;i<(data.T||[]).length;i+=2){
    const x=data.T[i],z=data.T[i+1];
    if(ringContains(x,z,p)&&plants.some(a=>Math.hypot(a.x-x,a.z-z)<2.3))centers.push([x,z,1.46]);
  }
  function field(x,z){
    let margin=(ringContains(x,z,p)?1:-1)*ringEdgeDistance(x,z,p)-.40;
    if(margin<=-.9)return margin;
    let bed=-Infinity;
    for(const [a,b,r] of centers)bed=Math.max(bed,r-Math.hypot(x-a,z-b));
    margin=Math.min(margin,bed);
    if(margin<=-.9)return margin;
    for(const r of roads)for(let i=0;i<r.p.length-2;i+=2)
      margin=Math.min(margin,segmentDistance(x,z,...r.p.slice(i,i+4))-(r.w||2)/2-.40);
    for(const b of buildings)margin=Math.min(margin,(ringContains(x,z,b.p)?-1:1)*ringEdgeDistance(x,z,b.p)-.40);
    return margin;
  }
  const result=[],s=.45,nx=Math.ceil((x1-x0)/s),nz=Math.ceil((z1-z0)/s);
  const grid=Array.from({length:nz+1},(_,j)=>Array.from({length:nx+1},(_,i)=>{
    const x=x0+i*s,z=z0+j*s;return [x,z,field(x,z)];
  }));
  const clip=tri=>{
    const out=[];
    for(let i=0;i<tri.length;i++){
      const a=tri[i],b=tri[(i+1)%tri.length];
      if(a[2]>=0)out.push(a.slice(0,2));
      if((a[2]>=0)!==(b[2]>=0)){
        const f=a[2]/(a[2]-b[2]);
        out.push([a[0]+f*(b[0]-a[0]),a[1]+f*(b[1]-a[1])]);
      }
    }
    for(let i=1;i<out.length-1;i++)result.push([out[0],out[i],out[i+1]]);
  };
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
    const a=grid[j][i],b=grid[j][i+1],c=grid[j+1][i+1],d=grid[j+1][i];
    clip([a,b,c]);clip([a,c,d]);
  }
  return result;
}
