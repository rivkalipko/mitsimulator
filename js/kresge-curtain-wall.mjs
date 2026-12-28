// Continuous curved curtain wall fitted to the *existing* 24 chord outline
// of each Kresge opening, preserving the old enclosed collision volume.
// MIT restoration replicated original stainless-sash dimensions:
// https://capitalprojects.mit.edu/projects/kresge-building-w16
// https://news.mit.edu/2016/mit-receives-six-historical-preservation-awards-0527
// Photo: https://www.pagethink.com/projects/kresge-auditorium-and-mit-chapel
// Profiles below are visually approximated, not from the restoration survey.
export const KRESGE_GLASS_SEGMENTS=24;
export const KRESGE_TRANSOMS=[3.05,6.05,9.05];
export const KRESGE_GRID_NEAR=28,KRESGE_GRID_FAR=74;
export function kresgeGridOpacity(distance) {
  const t=Math.max(0,Math.min(1,(distance-KRESGE_GRID_NEAR)/(KRESGE_GRID_FAR-KRESGE_GRID_NEAR)));
  return 1-.92*t*t*(3-2*t);
}
export function kresgeCurtainPlan(P,roofHeight) {
  const gx=(P[0][0]+P[1][0]+P[2][0])/3,gz=(P[0][1]+P[1][1]+P[2][1])/3;
  const ring=[],faces=[],bars=[],doors=[];
  const N=KRESGE_GLASS_SEGMENTS;
  let front=-1,best=-Infinity;
  for(let e=0;e<3;e++){
    const a=P[e],b=P[(e+1)%3];
    const dx=(a[0]+b[0])/2-gx,dz=(a[1]+b[1])/2-gz,l=Math.hypot(dx,dz);
    const score=(dx*.913-dz*.408)/l;
    if(score>best){best=score;front=e;}
  }
  for(let e=0;e<3;e++){
    const a=P[e],b=P[(e+1)%3],points=[];
    for(let k=0;k<=N;k++){
      const t=k/N,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;
      const dx=gx-x,dz=gz-z,l=Math.hypot(dx,dz);
      const q=[x+dx/l*1.8,z+dz/l*1.8];
      const h=roofHeight(...q)-.18*.55;
      points.push({x:q[0],z:q[1],h});
      if(k<N) ring.push(...q);
    }
    // Preserve every chord's exact original face vertices/height.
    for(let k=0;k<N;k++){
      const a=points[k],b=points[k+1],len=Math.hypot(b.x-a.x,b.z-a.z);
      const tx=(b.x-a.x)/len,tz=(b.z-a.z)/len;
      let nx=-tz,nz=tx;
      if((gx-a.x)*nx+(gz-a.z)*nz>0){nx=-nx;nz=-nz}
      const sign=(tx*nz-tz*nx)>0?1:-1;
      if(a.h<.3&&b.h<.3)continue;
      faces.push({e,k,a,b,nx,nz,sign});
      // Clip horizontal members on the continuously changing arch edge.
      const p=(t,y)=>[a.x+(b.x-a.x)*t+nx*.035,y,a.z+(b.z-a.z)*t+nz*.035];
      const norm={nx,nz};
      if(a.h>.16)bars.push({a:p(0,.04),b:p(0,Math.max(.04,a.h-.04)),width:.037,...norm});
      if(k===N-1&&b.h>.16)bars.push({a:p(1,.04),b:p(1,b.h-.04),width:.037,...norm});
      for(const y of KRESGE_TRANSOMS){
        const maxA=a.h-.055,maxB=b.h-.055;
        if(maxA<y&&maxB<y)continue;
        let lo=0,hi=1;
        if(maxA<y)lo=(y-maxA)/(maxB-maxA);
        if(maxB<y)hi=(maxA-y)/(maxA-maxB);
        if(hi-lo>.01)bars.push({a:p(lo,y),b:p(hi,y),width:.032,...norm});
      }
      // Door cluster is off center toward the Chapel axis (photographic
      // reference and campus map); approximate on this existing chord set.
      // The visible leaves do not create a new traversable opening.
      if(e===front && (k===5||k===6) && a.h>3.15&&b.h>3.15){
        doors.push({a,b,nx,nz,sign,e,k});
      }
    }
  }
  return {ring,faces,bars,doors,front};
}

// Original schematic low-frequency glass appearance, not a photographic
// plate or a fabricated architectural interior. Real restoration photos
// show sky blue-gray upper reflections and warmer lower visible foyer
// patches. Use restrained color variation only, without fake blinds.
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
export function kresgeGlassTone(edge, distanceAlong, height) {
  const u=distanceAlong, v=Math.max(0,height);
  const sky=smooth(1.7,10.8,v);
  const broad=.5+.5*Math.sin(u*.29+edge*1.65+.55*Math.sin(v*.18));
  const vertical=.5+.5*Math.sin(u*.76+edge*2.0);
  const foyer=(1-smooth(2.9,6.2,v))*(.50+.50*broad);
  const slate=.18+.10*sky+.075*broad+.024*vertical;
  return [slate+.10*foyer,slate+.026+.052*foyer,slate+.050-.019*foyer];
}
