// Plant types documented by MIT Facilities: https://web.mit.edu/Facilities/environmental/gardens/stata.html
// The mapped bioswale is real; individual plants and arrangement are illustrative.
import { segmentDistance, ringContains, ringEdgeDistance } from './presidents-garden-layout.mjs';

export function swalePlants(data) {
  const p=data.A?.find(a=>a.n==='Stata Center Swale')?.p;
  if(!p||p.length<6||p.some(v=>!Number.isFinite(v)))return [];
  const xs=p.filter((_,i)=>!(i%2)),zs=p.filter((_,i)=>i%2);
  const xmin=Math.min(...xs),xmax=Math.max(...xs),zmin=Math.min(...zs),zmax=Math.max(...zs);
  const roadSegments=[];
  for(const road of data.R||[])for(let i=0;i<road.p.length-2;i+=2){
    const [ax,az,bx,bz]=road.p.slice(i,i+4), clearance=(road.w||2.4)/2+1.1;
    if(Math.max(ax,bx)+clearance<xmin||Math.min(ax,bx)-clearance>xmax||Math.max(az,bz)+clearance<zmin||Math.min(az,bz)-clearance>zmax)continue;
    roadSegments.push([ax,az,bx,bz,clearance]);
  }
  const nearBuildings=(data.B||[]).filter(b=>{
    const bx=b.p.filter((_,i)=>!(i%2)),bz=b.p.filter((_,i)=>i%2);
    return Math.max(...bx)>=xmin-2&&Math.min(...bx)<=xmax+2&&Math.max(...bz)>=zmin-2&&Math.min(...bz)<=zmax+2;
  });
  const out=[];
  for(let z=zmin+1.3,j=0;z<zmax-1;z+=3.2,j++)for(let x=xmin+1.3+(j%2)*.95;x<xmax-1;x+=3.2) {
    if(!ringContains(x,z,p)||ringEdgeDistance(x,z,p)<1.0)continue;
    if(roadSegments.some(([ax,az,bx,bz,r])=>segmentDistance(x,z,ax,az,bx,bz)<r))continue;
    if(nearBuildings.some(b=>ringContains(x,z,b.p)||ringEdgeDistance(x,z,b.p)<1.1))continue;
    let tree=false;for(let i=0;i<(data.T||[]).length;i+=2)if(Math.hypot(x-data.T[i],z-data.T[i+1])<1.25){tree=true;break;}
    if(tree)continue;
    const k=out.length%8;
    out.push({x,z,r:k===0?.55:.44,kind:k===0?'inkberry':k===3||k===6?'iris':k===5?'fern':'oats'});
    if(out.length===110)return out;
  }
  return out;
}