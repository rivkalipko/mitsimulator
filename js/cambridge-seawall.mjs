// DCR documents the historic Cambridge granite seawall and its granite coping:
// https://www.mass.gov/info-details/memorial-drive-demonstration-project-phase-ii
// https://www.mass.gov/doc/07pp108112cambesppdf/download
// Schematic masonry on mapped MIT riverbank, not a surveyed block inventory.
// The existing continuous wall and ground remain the collision/water surfaces.
const spans = [[-320,-75],[10,320],[420,740]];
const tones = ['#98968d','#aaa69c','#aaa49a','#a19f94','#b2afa4','#96958d'];
function area(r) {
  let a=0; for(let i=0;i<r.length;i+=2){const j=(i+2)%r.length;a+=r[i]*r[j+1]-r[j]*r[i+1];}
  return a;
}
export function seawallPanels(ring) {
  if(!ring || ring.length<6) return [];
  const sign=Math.sign(area(ring)); if(!sign) return [];
  const panels=[];
  for(let i=0;i<ring.length;i+=2){
    const j=(i+2)%ring.length, ax=ring[i], az=ring[i+1], dx=ring[j]-ax,dz=ring[j+1]-az;
    const len=Math.hypot(dx,dz);
    // The north-bank frontage is eastward/upward in this projection.
    // Signed normal test rejects the Boston bank and riverside cutoff edges.
    if(len<.5 || sign*dx/len < .8 || Math.abs(dz/len + sign*.41) > .18) continue;
    const nx=-sign*dz/len,nz=sign*dx/len; // toward water
    for(const [minX,maxX] of spans){
      let lo=Math.max(0,Math.min((minX-ax)/dx,(maxX-ax)/dx)), hi=Math.min(1,Math.max((minX-ax)/dx,(maxX-ax)/dx));
      if(hi<=lo) continue;
      // Only the mapped northern bank; exclude similarly oriented distant shoreline.
      const mid=(lo+hi)/2, mz=az+dz*mid,mx=ax+dx*mid;
      if(Math.abs(mz-(280-.452*mx))>24) continue;
      const l=(hi-lo)*len; if(l<.15) continue;
      const point=(s,y,o)=>[ax+dx*(lo+s/len)+nx*o,y,az+dz*(lo+s/len)+nz*o];
      const face=(a,b,y0,y1,col)=>{
        if(b-a<.025) return;
        // Winding faces water independent of polygon orientation.
        const p=[point(a,y0,.019),point(b,y0,.019),point(b,y1,.019),point(a,y1,.019)];
        if(sign<0) p.reverse();
        panels.push({kind:'block',points:p,col});
      };
      // Grey joints reveal staggered seams; entirely above the old backing wall.
      for(let row=0;row<3;row++){
        const y0=-1.55+row*.49,y1=y0+.465;
        const pitch=1.25;
        for(let s=-(row%2)*pitch/2,k=0;s<l;s+=pitch,k++){
          face(Math.max(.012,s+.012),Math.min(l-.012,s+pitch-.012),y0,y1,tones[(i+3*row+k*5)%tones.length]);
        }
      }
      // Granite coping: 0.92 m landward, almost level with the walkway.
      // Tiny seam gaps and end bevels avoid hidden overlaps at shoreline turns.
      for(let s=0,k=0;s<l;s+=1.4,k++){
        const a=s+.014,b=Math.min(l-.014,s+1.386); if(b-a<.025)continue;
        face(a,b,-.08,.06,'#b6b2a7');
        const p=[point(a,.074,-.92),point(a,.074,.019),point(b,.074,.019),point(b,.074,-.92)];
        if(sign<0)p.reverse();
        panels.push({kind:'coping',points:p,col:tones[(i+k*5)%tones.length]});
      }
    }
  }
  return panels;
}
