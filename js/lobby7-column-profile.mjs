// The exterior Ionic shafts at MIT's 77 Massachusetts Ave entrance.
// MIT News close views show concave, rounded flute channels and a rounded
// torus/scotia base, not sawtooth longitudinal grooves:
// https://news.mit.edu/2016/administration-addresses-student-recommendations-inclusiveness-0316
// https://news.mit.edu/2018/school-engineering-awards-0621
// The photographed proportions here are illustrative; the existing outer
// radius, shaft height and collision envelope remain unchanged. Interior
// columns are independently modeled smooth in corridor-lobbies.js.
export const LOBBY7_FLUTES = 24;
export const LOBBY7_PROFILE = [
  [.34,1.28],[.355,1.28],[.38,1.275],[.418,1.26],[.456,1.231],
  [.483,1.19],[.50,1.14],[.518,1.115],[.54,1.10],[.56,1.10],
  [.584,1.12],[.607,1.155],[.632,1.16],[.656,1.145],
  [.68,1.12],[.715,1.06],[.75,1]
];
const TAU=2*Math.PI;
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};

// A flute's groove is deepest at the middle of its angular sector;
// leave a narrow arris between adjacent grooves. Cosine curve keeps
// the normal continuous at the edges without flattening the groove.
export function lobby7FluteRadius(theta, strength=1) {
  const cycle=theta/TAU*LOBBY7_FLUTES;
  const p=cycle-Math.floor(cycle);
  const wave=.5-.5*Math.cos(TAU*p);
  const c=.065*clamp(strength);
  return {radius:1-c*wave,derivative:-c*Math.PI*Math.sin(TAU*p)*LOBBY7_FLUTES/TAU};
}

// Rounded termination at collar/base avoids a sawtooth ring on top of
// the torus. Segment count is constant and intentionally bounded.
export function lobby7ShaftRings(height, quality='high') {
  const n=quality==='low'?96:144;
  const end=.22, shaft=height-.75-1.05;
  if (!(shaft>2*end)) return [];
  const levels=[0,.07,.14,end];
  for(let k=1;k<5;k++) levels.push(end+(shaft-2*end)*k/5);
  levels.push(shaft-end,shaft-.14,shaft-.07,shaft);
  const rings=[];
  for(const y of levels) {
    const t=y/shaft, rad=1-.13*t**1.4;
    const flute=smooth(y/end)*smooth((shaft-y)/end);
    const ring=[];
    for(let i=0;i<n;i++) {
      const q=i/n*TAU, c=Math.cos(q),s=Math.sin(q);
      const {radius,derivative}=lobby7FluteRadius(q,flute);
      const rho=rad*radius, rhoTheta=rad*derivative;
      ring.push([rho*c,y+.75,rho*s,rhoTheta]);
    }
    rings.push(ring);
  }
  return rings;
}

// Finite height-differencing of position and exact angular derivative.
// The resulting vertex normal follows the concave groove and the shaft
// taper/rounded endings and is normalized once before Acc.v emission.
export function lobby7ShaftNormal(rings,k,i,r=1) {
  const row=rings[k],p=row[i],a=rings[Math.max(0,k-1)][i],b=rings[Math.min(rings.length-1,k+1)][i];
  const q=i/row.length*TAU,c=Math.cos(q),s=Math.sin(q),rho=Math.hypot(p[0],p[2]);
  const d=p[3],tx=d*c-rho*s,tz=d*s+rho*c;
  const vx=b[0]-a[0],vy=b[1]-a[1],vz=b[2]-a[2];
  // v_y cross v_theta points outwards.
  const x=vy*tz,y=r*(vz*tx-vx*tz),z=-vy*tx, len=Math.hypot(x,y,z)||1;
  return [x/len,y/len,z/len];
}

// Rounded base rings use the same azimuths, meeting the shaft with no seam.
export function lobby7BaseRings(quality='high') {
  const n=quality==='low'?96:144;
  return LOBBY7_PROFILE.map(([y,r])=>Array.from({length:n},(_,i)=>{
    const q=TAU*i/n;
    return [r*Math.cos(q),y,r*Math.sin(q),0];
  }));
}
