// Photo-grounded relief for the two long Killian Court wings of the 1916
// Maclaurin Buildings. STIMSON's ground photographs show recessed multi-
// story sash, projecting flat pilasters, stepped base/cap profiles and a
// dentil cornice: https://www.stimsonstudio.com/mit-killian-court
// MIT identifies the Indiana limestone and historic steel sash:
// https://news.mit.edu/1997/windows-0129
// Sizes below are approximate visual proportions on the mapped geometry,
// not survey measurements. This adds relief only; no collision is changed.
export function killianWingRelief(b, spec) {
  if (!['3', '4'].includes(b.ref) || b.base > .1 || Math.abs(b.top - 21.9) > .15
      || !(b.ring?.length>=8 && b.ring.length%2===0) || spec.type !== 3) return [];
  const r = b.ring, n = r.length;
  let area = 0;
  for (let i=0; i<n; i+=2) {
    const j = (i+2)%n;
    area += r[i]*r[j+1]-r[j]*r[i+1];
  }
  if (Math.abs(area)<.01) return [];
  const sg = Math.sign(area), result=[];
  for (let i=0;i<n;i+=2) {
    const j=(i+2)%n, ax=r[i], az=r[i+1], dx=r[j]-ax, dz=r[j+1]-az;
    const L=Math.hypot(dx,dz);
    if (L<80 || L>100) continue;
    const nx=sg*dz/L, nz=-sg*dx/L;
    // The court-facing long edges of these specific parts have opposed
    // normals; skip outer elevations, pavilion ends, and portico surfaces.
    const target = b.ref==='3' ? [0.912,-0.410] : [-0.912,0.410];
    if (nx*target[0]+nz*target[1]<.995) continue;
    // The facade shader's run breaks at turns of >= .12 radians. This
    // long straight segment is its own run; don't guess if data changes.
    const turn=(a,c)=>Math.acos(Math.max(-1,Math.min(1,(a[0]*c[0]+a[1]*c[1])/(Math.hypot(...a)*Math.hypot(...c)))));
    const prev=(i+n-2)%n,next=(j+2)%n;
    if (!(turn([ax-r[prev],az-r[prev+1]],[dx,dz])>=.12
       && turn([dx,dz],[r[next]-r[j],r[next+1]-r[j+1]])>=.12)) continue;
    const bays=Math.max(1,Math.round(L/spec.bayW)), pitch=L/bays;
    const low=Math.max(spec.plinth,b.base+.1), top=Math.min(spec.top,b.wallTop);
    const high=top-Math.abs(spec.attic)-2;
    if (!(high-low>8 && pitch>2.4 && pitch<7)) continue;
    const clearWidth=pitch*(1-spec.winW), shaft=Math.min((spec.pil??.24)*pitch,clearWidth*.72);
    const width=Math.min(.34*pitch,clearWidth*.92);
    const yaw=Math.atan2(nx,nz);
    const box=(t,y,w,h,d,tone,kind)=>{
      if (!(w>0&&h>0&&d>0)) return;
      result.push({x:ax+dx/L*t+nx*(d/2-.012),z:az+dz/L*t+nz*(d/2-.012),
        y,w,h,d,yaw,tone,kind,edge:i/2,u:t,pitch});
    };
    // Window masks are centred at .5 pitch. All pilasters sit on interior
    // bay boundaries and keep even the wider mouldings inside the stone gap.
    for (let k=1;k<bays;k++) {
      const t=k*pitch;
      box(t,low+.11,width,.22,.28,'base','pilaster base');
      box(t,low+.32,shaft*1.16,.20,.22,'stone','pilaster base');
      box(t,(low+.42+high-.36)/2,shaft,high-.36-(low+.42),.19,'stone','pilaster shaft');
      box(t,high-.27,shaft*1.14,.18,.24,'stone','pilaster cap');
      box(t,high-.10,width,.18,.32,'light','pilaster cap');
    }
    // The actual sill is within the mapped plinth; continuous stepped
    // limestone bands sit below/above the tall sash, not across the glass.
    box(L/2,low-.19,L-.12,.19,.15,'base','plinth moulding');
    box(L/2,low-.035,L-.12,.07,.22,'light','plinth moulding');
    box(L/2,high+.14,L-.12,.26,.13,'stone','architrave');
    box(L/2,high+.32,L-.12,.10,.24,'light','architrave');
    box(L/2,high+1.26,L-.12,.11,.15,'base','frieze band');
    box(L/2,high+1.43,L-.12,.22,.31,'light','frieze band');
    // Dentils beneath the existing projecting roof cornice, clear of
    // attic windows (shader's top 28% of attic is opaque).
    const dentilY=top-.98;
    if (Math.abs(spec.attic)*.28>1.12) {
      box(L/2,dentilY+.10,L-.12,.08,.24,'base','dentil backing');
      for(let t=.30;t<L-.28;t+=.55) box(t,dentilY,.24,.17,.25,'light','dentil');
    }
  }
  return result;
}
