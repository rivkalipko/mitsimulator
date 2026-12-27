// MIT documents McCormick Hall's glass/limestone facade and vertical limestone fins:
// https://capitalprojects.mit.edu/projects/mccormick-hall
// Map-derived tower footprints; nominal fin projection and width are illustrative, not surveyed.
// Match the FacadeAcc.walls near-straight-run layout so actual fins align with opaque bay boundaries.
export function mccormickFins(ring, base, top, bayW=2.29) {
  if (!Array.isArray(ring) && !ArrayBuffer.isView(ring)) return [];
  if (top-base<20 || base>0.5 || ring.length<6 || !(bayW>0)) return [];
  const n=ring.length/2, angles=[], lens=[];
  let area=0;
  for(let k=0;k<n;k++){
    const i=k*2,j=((k+1)%n)*2,dx=ring[j]-ring[i],dz=ring[j+1]-ring[i+1];
    area+=ring[i]*ring[j+1]-ring[j]*ring[i+1];
    angles.push(Math.atan2(dz,dx));lens.push(Math.hypot(dx,dz));
  }
  if(!Number.isFinite(area)||Math.abs(area)<0.1)return [];
  const sg=Math.sign(area), breaks=[];
  for(let k=0;k<n;k++){
    const t=angles[k]-angles[(k+n-1)%n];
    if(lens[k]>.01 && Math.abs(Math.atan2(Math.sin(t),Math.cos(t)))>=.12)breaks.push(k);
  }
  const runs=[];
  if(!breaks.length)runs.push(Array.from({length:n},(_,i)=>i));
  else for(let i=0;i<breaks.length;i++){
    const run=[],end=breaks[(i+1)%breaks.length];
    for(let k=breaks[i];;k=(k+1)%n){run.push(k);if((k+1)%n===end)break;}
    runs.push(run);
  }
  const low=Math.max(4.2,base), high=top-.8, depth=.23, width=.17, result=[];
  if(high<=low) return [];
  for(const run of runs){
    const L=run.reduce((a,k)=>a+lens[k],0), count=Math.max(1,Math.round(L/bayW));
    if(L<bayW*.55 || count<2)continue;
    const pitch=L/count;
    let kidx=0,offset=0;
    for(let f=1;f<count;f++){
      const dist=f*pitch;
      while(kidx<run.length-1&&offset+lens[run[kidx]]<=dist)offset+=lens[run[kidx++]];
      const k=run[kidx],len=lens[k];if(len<.01)continue;
      const i=k*2,j=((k+1)%n)*2,tx=(ring[j]-ring[i])/len,tz=(ring[j+1]-ring[i+1])/len;
      const nx=sg*tz,nz=-sg*tx,t=dist-offset;
      // Half the fin overlaps the facade slightly to avoid a floating seam.
      const d=depth/2-.015;
      result.push({x:ring[i]+tx*t+nx*d,z:ring[i+1]+tz*t+nz*d,y:(low+high)/2,height:high-low,yaw:Math.atan2(-tz,tx),width,depth});
    }
  }
  return result;
}
