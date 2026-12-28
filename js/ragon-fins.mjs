// PAYETTE documents N20's continuous tapered, scalloped aluminum sunshades:
// https://www.payette.com/project/ragoninstitute/
// https://www.payette.com/people/ydc-ragon-tour/
// The existing mapped outline and height are retained; section dimensions
// and the orientation-dependent taper below are representative, not surveyed.
export function ragonFins(ring, base, top, pitch=.9) {
  if ((!Array.isArray(ring) && !ArrayBuffer.isView(ring)) ||
      ring.length<6 || ring.length%2 || !Number.isFinite(top) ||
      !Number.isFinite(base) || top-base<8 || !(pitch>=.65)) return [];
  let signed=0;
  const edges=[];
  for(let i=0;i<ring.length;i+=2){
    const j=(i+2)%ring.length, x=ring[i], z=ring[i+1], dx=ring[j]-x,dz=ring[j+1]-z;
    const length=Math.hypot(dx,dz);
    if(![x,z,length].every(Number.isFinite)) return [];
    signed+=x*ring[j+1]-ring[j]*z;
    if(length>.02)edges.push({x,z,tx:dx/length,tz:dz/length,length});
  }
  if(Math.abs(signed)<.1)return [];
  const sg=Math.sign(signed), perimeter=edges.reduce((n,e)=>n+e.length,0);
  const count=Math.max(1,Math.round(perimeter/pitch)), stride=perimeter/count;
  const low=Math.max(base,4.55), high=top-.48, fins=[];
  if(high-low<3)return [];
  let index=0, offset=0;
  for(let i=0;i<count;i++){
    const distance=(i+.5)*stride;
    while(index<edges.length-1 && offset+edges[index].length<=distance)offset+=edges[index++].length;
    const e=edges[index], u=distance-offset, nx=sg*e.tz,nz=-sg*e.tx;
    // Avoid projecting any fin across a mapped corner. Small rounded
    // survey edges retain their natural spacing instead of resetting bays.
    const width=Math.min(.50,.25+.24*Math.max(0,nz*.8-nx*.6),1.8*Math.min(u,e.length-u));
    if(width<.16)continue;
    const x=e.x+e.tx*u,z=e.z+e.tz*u;
    const sections=[0,.5,1].map((t)=>{
      const w=width*(.64+.36*Math.sin(Math.PI*t)), d=.17+.12*Math.sin(Math.PI*t);
      let shell=[[-w/2,-.014],[w/2,-.014],[w/2,.09],[0,d],[-w/2,.09]];
      if(sg>0)shell=shell.reverse();
      return shell.map(([a,b])=>[x+e.tx*a+nx*b,low+(high-low)*t,z+e.tz*a+nz*b]);
    });
    fins.push({x,z,nx,nz,width,low,high,sections});
  }
  return fins;
}
