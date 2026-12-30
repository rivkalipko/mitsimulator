// Existing B37 north canopy, from HGA/Reed Hilderbrand scaled plan p6
// https://www.cambridgema.gov/-/media/files/historicalcommission/pdf/chcmeetingfiles/d1802_plans1.pdf#page=6
// Clear height estimated from adjacent existing north elevation p11;
// no new entrance, southern recess, or proposed B39 construction is modelled.
export const MCNAIR_SOFFIT=3.55;
export const MCNAIR_RING=[-117.4,-118.6,-113.7,-110.4,-112.9,-108.5,-112.2,-106.8,-107.9,-96.9,-56.3,-119.3,-65.8,-140.9];
export function mcnairPlan(ref, ring, top, base) {
  if(ref!=='37'||top!==25.3||base!==0||ring.length!==MCNAIR_RING.length||
    !MCNAIR_RING.every((v,i)=>Math.abs(v-ring[i])<.001))return null;
  const x=ring[0],z=ring[1],dx=ring.at(-2)-x,dz=ring.at(-1)-z,L=Math.hypot(dx,dz);
  const ux=dx/L,uz=dz/L,vx=-uz,vz=ux;
  const point=(u,d)=>[x+ux*u+vx*d,z+uz*u+vz*d];
  // Map outer roof is ~56.2m; scaled plan centers are nearly 11.4m apart.
  // Fit the six centers inside the mapped envelope and preserve the roof edge.
  const columns=Array.from({length:6},(_,i)=>.68+(L-1.36)*i/5);
  const postDepth=.65,postWidth=1.3,postThickness=.95,wallDepth=3.0;
  const shift=(a,b)=>{
    const ddx=b[0]-a[0],ddz=b[1]-a[1],t=wallDepth/(ddx*vx+ddz*vz);
    return [a[0]+ddx*t,a[1]+ddz*t];
  };
  const lower=[...shift([x,z],[ring[2],ring[3]]),...Array.from(ring).slice(2,-2),
    ...shift([ring.at(-2),ring.at(-1)],[ring.at(-4),ring.at(-3)])];
  const postRings=columns.map(u=>[...point(u-postWidth/2,postDepth-postThickness/2),
    ...point(u+postWidth/2,postDepth-postThickness/2),...point(u+postWidth/2,postDepth+postThickness/2),
    ...point(u-postWidth/2,postDepth+postThickness/2)]);
  return {L,point,columns,postRings,wallDepth,lower,angle:Math.atan2(-uz,ux)};
}
