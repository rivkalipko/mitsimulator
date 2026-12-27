// Kresge's standing-seam copper is distinct from the concrete soffit.
// MIT List: https://listart.mit.edu/art-artists/kresge-auditorium-1955
// MIT's 2016 restoration report, p.23:
// https://www.cambridgema.gov/-/media/files/cdd/planning/towngown/tg2016/town_gown_2016_mit.pdf
// Restoration engineers describe curved copper and a flat-seam peak:
// https://www.sgh.com/project/massachusetts-institute-of-technology-kresge-auditorium-building-w16/
// OCW exterior photo shows light gray-green ribbed surface:
// https://ocw.mit.edu/courses/4-401-introduction-to-building-technology-spring-2006/00899cc1569d8a8543245e104dff6000_kresge.pdf
// Plan projection, sector directions and seam pitch are visual approximations,
// not a surveyed roofing plan. No photography or external texture is used.
export function kresgeCopperPlan(points) {
  const x = points.map(p=>p[0]), z=points.map(p=>p[1]);
  const size = Math.max(Math.max(...x)-Math.min(...x), Math.max(...z)-Math.min(...z))+2;
  const minX=(Math.min(...x)+Math.max(...x)-size)/2;
  const minZ=(Math.min(...z)+Math.max(...z)-size)/2;
  const center=[x.reduce((a,b)=>a+b,0)/3,z.reduce((a,b)=>a+b,0)/3];
  const sectors=points.map((a,i)=>{
    const b=points[(i+1)%3], dx=b[0]-a[0], dz=b[1]-a[1], length=Math.hypot(dx,dz);
    return {a,b,tx:dx/length,tz:dz/length,length};
  });
  return {size,minX,minZ,center,sectors};
}

export function kresgeCopperUV(plan,x,z) {
  return [(x-plan.minX)/plan.size,1-(z-plan.minZ)/plan.size];
}

export function kresgeCopperSize(quality) { return quality==='low'?512:1024; }

export function drawKresgeCopper(canvas,plan) {
  const g=canvas.getContext('2d'), px=canvas.width/plan.size;
  const xy=p=>[(p[0]-plan.minX)*px,(p[1]-plan.minZ)*px];
  const line=(a,b)=>{g.beginPath();g.moveTo(...xy(a));g.lineTo(...xy(b));g.stroke();};
  let seed=431;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  g.fillStyle='#748580';g.fillRect(0,0,canvas.width,canvas.height);
  // Soft weathering, much lower chroma than bright verdigris.
  for(let i=0;i<85;i++){
    const x=rand()*canvas.width,y=rand()*canvas.height,r=(2+rand()*6)*px;
    const grad=g.createRadialGradient(x,y,0,x,y,r);
    grad.addColorStop(0,i%2?'rgba(124,139,126,.16)':'rgba(65,79,75,.13)');
    grad.addColorStop(1,'rgba(112,127,119,0)');
    g.fillStyle=grad;g.fillRect(x-r,y-r,2*r,2*r);
  }
  for(const {a,b,tx,tz,length} of plan.sectors){
    g.save();g.beginPath();g.moveTo(...xy(a));g.lineTo(...xy(b));g.lineTo(...xy(plan.center));g.closePath();g.clip();
    // Parallel standing seams in each of the three roof sectors. Texture
    // strokes straddle pixel boundaries to remain visible under mipmapping.
    const nx=-tz,nz=tx;
    for(let t=.31;t<length;t+=.62){
      const p=[a[0]+t*tx,a[1]+t*tz];
      const q=[p[0]+nx*plan.size,p[1]+nz*plan.size];
      const r=[p[0]-nx*plan.size,p[1]-nz*plan.size];
      g.lineWidth=Math.max(.8,.065*px);g.strokeStyle='rgba(44,60,54,.54)';line(q,r);
      const off=.07;
      g.lineWidth=Math.max(.7,.04*px);g.strokeStyle='rgba(183,193,181,.32)';
      line([q[0]+tx*off,q[1]+tz*off],[r[0]+tx*off,r[1]+tz*off]);
    }
    g.restore();
  }
  // Sector joints, faint rather than black. The peak has short flat seams
  // in the actual roof; the central copper patch reads softly at game scale.
  for(const {a} of plan.sectors){
    g.lineWidth=Math.max(1,.105*px);g.strokeStyle='rgba(49,63,56,.46)';line(a,plan.center);
  }
}
