// MIT Office of Campus Planning, The Meadow at McDermott Court (Sept 30, 2026):
// https://campusplanning.mit.edu/highlights-and-initiatives/the-meadow-at-mcdermott-court/
// The 2026 meadow is still establishing: low concentric native drifts, not a
// surveyed or fully mature 2029 planting plan. Keep the mapped Dot and paths.
export const MEADOW_CENTER=[251.9,-41.2], DOT_RADIUS=20.1;
function inside(x,z,p){let b=false;for(let i=0,j=p.length-2;i<p.length;j=i,i+=2)if((p[i+1]>z)!==(p[j+1]>z)&&x<(p[j]-p[i])*(z-p[i+1])/(p[j+1]-p[i+1])+p[i])b=!b;return b;}
function segmentDistance(x,z,ax,az,bx,bz){const dx=bx-ax,dz=bz-az,dd=dx*dx+dz*dz,t=dd?Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/dd)):0;return Math.hypot(x-ax-t*dx,z-az-t*dz);}
function ringDistance(x,z,p){if(inside(x,z,p))return 0;let d=Infinity;for(let i=0;i<p.length;i+=2){let j=(i+2)%p.length;d=Math.min(d,segmentDistance(x,z,p[i],p[i+1],p[j],p[j+1]));}return d;}
export function meadowClear(data,x,z,r){
  // Existing La Grande Voile steel sculpture stands on the west/north side.
  // Leave a generous sightline and clear space for its full silhouette.
  if(Math.hypot(x-228,z+43)<11+r)return false;
  if(Math.hypot(x-MEADOW_CENTER[0],z-MEADOW_CENTER[1])<DOT_RADIUS+r+.8)return false;
  for(const b of data.B) if(b.p&&ringDistance(x,z,b.p)<r+1.4)return false;
  for(const road of data.R){
    const p=road.p;
    for(let i=0;i+3<p.length;i+=2)
      if(segmentDistance(x,z,p[i],p[i+1],p[i+2],p[i+3])<r+(road.w??2.4)/2+.8)return false;
  }
  return true;
}
export function mcdermottDrifts(data){
  const out=[], [cx,cz]=MEADOW_CENTER;
  const near=p=>{let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;for(let i=0;i<p.length;i+=2){x0=Math.min(x0,p[i]);x1=Math.max(x1,p[i]);z0=Math.min(z0,p[i+1]);z1=Math.max(z1,p[i+1]);}return x0<310&&x1>195&&z0<20&&z1> -100;};
  const local={B:data.B.filter(b=>b.p&&near(b.p)),R:data.R.filter(r=>near(r.p))};
  // A low broken band around the existing mapped circle; leave passages,
  // exterior sculpture and existing walk centerlines entirely unchanged.
  for(const [radius,start,end,row] of [[24,.04,6.24,0],[29,.08,6.20,1]]){
    const step=2.65/radius;
    for(let a=start,k=0;a<=end;a+=step,k++){
      const x=cx+radius*Math.cos(a),z=cz+radius*Math.sin(a),r=1.02+.12*Math.sin(k*1.73+row);
      // Stay inside the central campus court.
      if(x<222||x>285||z< -69||z> -9||!meadowClear(local,x,z,r))continue;
      out.push({x,z,r,kind:Math.floor(k/4)%4,seed:k+row*73});
    }
  }
  return out;
}
