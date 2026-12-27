// Bexley Garden's former foundation was reused for a low plinth and
// gently sloped recreation lawn, described by Studio 2112.
// https://landezine-award.com/interim-landscape-at-massachusetts-institute-of-technology/
// https://www.studio2112la.com/projects/education-learning/mit-bexley-park/
// Approximate the landform within its mapped grass patch only, feathered to
// existing path, planting and bench elevations. No reconstruction of hidden walls.
const benches=[[-130.64,116.45],[-128.45,117.85],[-115.18,134.42],[-117.5,135.43],[-120.21,134.47],[-121.25,132.1],[-106.32,130.19]];
const EPS=.001;
function inside(x,z,p){let b=false;for(let i=0,j=p.length-2;i<p.length;j=i,i+=2)if((p[i+1]>z)!==(p[j+1]>z)&&x<(p[j]-p[i])*(z-p[i+1])/(p[j+1]-p[i+1])+p[i])b=!b;return b;}
export function segDist(x,z,ax,az,bx,bz){const dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-ax-t*dx,z-az-t*dz);}
function edgeDist(x,z,p,closed){let d=Infinity;for(let i=0;i+1<p.length-(closed?0:2);i+=2){const j=(i+2)%p.length;d=Math.min(d,segDist(x,z,p[i],p[i+1],p[j],p[j+1]));}return d;}
const near=p=>{let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;for(let i=0;i<p.length;i+=2){x0=Math.min(x0,p[i]);x1=Math.max(x1,p[i]);z0=Math.min(z0,p[i+1]);z1=Math.max(z1,p[i+1]);}return x0< -80&&x1> -180&&z0<165&&z1>65;};
const ramp=(d,lo,hi)=>Math.max(0,Math.min(1,(d-lo)/(hi-lo)));
export function bexleyLandform(data){
 const park=data.A.find(a=>a.n==='Bexley Garden');
 if(!park) return [];
 // The mapped park boundary also appears as a lawn polygon.
 const ring=data.G.find(g=>g.length===park.p.length&&g.every((v,i)=>v===park.p[i]));
 if(!ring)return [];
 const roads=data.R.filter(r=>near(r.p));
 const trees=[];for(let i=0;i+1<data.T.length;i+=2)if(data.T[i]>-160&&data.T[i]<-95&&data.T[i+1]>80&&data.T[i+1]<150)trees.push([data.T[i],data.T[i+1]]);
 // Smooth minimum of clearances by conservative linear envelope; no steep
 // steps or slopes above ~0.12 per meter along either axis.
 const height=(x,z)=>{
  if(!inside(x,z,ring))return 0;
  const d=edgeDist(x,z,ring,true);
  let h=.61*ramp(d,1.8,8);
  for(const r of roads)h=Math.min(h,.61*ramp(edgeDist(x,z,r.p,false)-(r.w??2.4)/2,1.5,7.7));
  for(const [tx,tz] of trees)h=Math.min(h,.61*ramp(Math.hypot(x-tx,z-tz),.8,7));
  for(const [bx,bz] of benches)h=Math.min(h,.61*ramp(Math.hypot(x-bx,z-bz),2,8.2));
  return h;
 };
 const points=[];
 for(let x=-150;x< -100;x++)for(let z=89;z<142;z++){
  const sites=[[x,z],[x,z+1],[x+1,z+1],[x+1,z]];
  if(!sites.every(([x,z])=>inside(x,z,ring)))continue;
  const p=sites.map(([x,z])=>[x,height(x,z),z]);
  if(p.every(v=>v[1]<EPS))continue;
  // Grid cells shared vertex heights match. The feathered flat edges
  // join the original lawn without a new physical boundary.
  points.push([p[0],p[1],p[2]],[p[0],p[2],p[3]]);
 }
 return points;
}
