// Local diagram uses the existing simulator model, not a surveyed floor plan.
// MIT confirms the multi-level central atrium and gathering spaces:
// https://capitalprojects.mit.edu/node/24
import { atriumRoute, LIFT_APPROACH, EXIT_APPROACH, LIFT_LOBBY, atriumLiftNear, atriumExitNear } from './bcs-atrium-navigation.mjs';
export const ATRIUM_BOUNDS=Object.freeze([-17,17,-13,12]);
export const ATRIUM_MAP_GALLERY=4.95;
export const ATRIUM_GALLERY_DECKS=Object.freeze([
  [-17,17,-13,-5.4], [12,17,-5.4,12], [-14,-12,-5.4,12], [-17,-14,6.10,12]
]);
export const ATRIUM_STAIRS=Object.freeze([-17,-14,-5.4,6.10]);
export const ATRIUM_LIFT=Object.freeze([-9,-11.6]);
export const ATRIUM_EXIT=Object.freeze([0,11.4]);
export function atriumMapLevel(y) {
  return y >= ATRIUM_MAP_GALLERY-.05 ? 4 : 3;
}
export function atriumMapLayout(w,h) {
  const unit=Math.min(w,h)/176;
  const s=Math.min((w-18*unit)/34,(h-49*unit)/25);
  return {unit,s,ox:w/2,oy:(h-25*s)/2+13*s+5*unit};
}
export function atriumMapHeading(heading,theta) {
  return heading-theta;
}
export function drawAtriumMap(g,w,h,actor) {
  const {unit:u,s,ox,oy}=atriumMapLayout(w,h);
  const X=x=>ox+x*s,Z=z=>oy+z*s;
  const level=atriumMapLevel(actor.y);
  const rect=(r,fill,stroke)=>{g.fillStyle=fill;g.fillRect(X(r[0]),Z(r[2]),(r[1]-r[0])*s,(r[3]-r[2])*s);
    if(stroke){g.strokeStyle=stroke;g.lineWidth=u;g.strokeRect(X(r[0]),Z(r[2]),(r[1]-r[0])*s,(r[3]-r[2])*s);}};
  const text=(value,x,z,color='#263238',size=9)=>{g.fillStyle=color;g.textAlign='center';g.textBaseline='middle';g.font='600 '+size*u+'px sans-serif';g.fillText(value,x,z);};
  g.setTransform(1,0,0,1,0,0);g.fillStyle='#e9e7df';g.fillRect(0,0,w,h);
  text(level===4?'46 · FLOOR 4':'46 · FLOOR 3',w/2,12*u,'#263238',11);
  rect(ATRIUM_BOUNDS,level===4?'#d7d8d2':'#d6c3a2','#67777b');
  if(level===4) {
    for(const r of ATRIUM_GALLERY_DECKS)rect(r,'#d6c3a2','#9f927b');
    text('OPEN',X(0),Z(1),'#617075',10);
    text('ATRIUM',X(0),Z(4),'#617075',10);
  } else {
    // The four modeled table groups are outside the central crosswalk.
    for(const x of [-8.1,8.1])for(const z of [1.1,5.45]){
      g.fillStyle='#ab9069';g.beginPath();g.arc(X(x),Z(z),1.4*s,0,Math.PI*2);g.fill();
    }
    text('ATRIUM',X(0),Z(0),'#615747',10);
  }
  rect(ATRIUM_STAIRS,'#8b9ca1','#67777b');
  g.strokeStyle='#d7dfdf';g.lineWidth=u*.7;
  for(let i=1;i<10;i++){const z=Z(-5.4+i*11.5/10);g.beginPath();g.moveTo(X(-17),z);g.lineTo(X(-14),z);g.stroke();}
  // Model-specific lift/exit areas and conservative obstacle-avoiding path.
  rect(LIFT_LOBBY,'rgba(52,95,117,.22)','#345f75');
  const target=level===4||actor.guideTarget!=='exit'?LIFT_APPROACH:EXIT_APPROACH;
  const atLift=atriumLiftNear(actor.x,actor.y,actor.z), atExit=atriumExitNear(actor.x,actor.y,actor.z);
  const route=Math.abs(actor.y-(level===4?ATRIUM_MAP_GALLERY:0))<.28&&!atLift&&!atExit?atriumRoute(actor.x,actor.z,level,target):[];
  if(route.length>1){
    g.save();g.strokeStyle=target===LIFT_APPROACH?'#345f75':'#436f52';g.lineWidth=1.4*u;g.setLineDash([3*u,2*u]);g.beginPath();
    route.forEach(([x,z],i)=>i?g.lineTo(X(x),Z(z)):g.moveTo(X(x),Z(z)));g.stroke();g.restore();
  }
  // Symbols are intentionally high contrast in the compact/mobile minimap.
  const [lx,lz]=ATRIUM_LIFT;
  g.fillStyle='#345f75';g.fillRect(X(lx)-5*u,Z(lz)-5*u,10*u,10*u);text('L',X(lx),Z(lz),'#ffffff',8);
  if(level===3){const [ex,ez]=ATRIUM_EXIT;g.fillStyle='#436f52';g.fillRect(X(ex)-5*u,Z(ez)-4*u,10*u,8*u);text('E',X(ex),Z(ez),'#ffffff',7);}
  const x=X(Math.max(-17,Math.min(17,actor.x))),z=Z(Math.max(-13,Math.min(12,actor.z)));
  g.save();g.translate(x,z);g.rotate(-actor.heading);g.fillStyle='#a31f34';g.strokeStyle='#fff';g.lineWidth=1.4*u;
  g.beginPath();g.moveTo(0,7*u);g.lineTo(4.7*u,-5*u);g.lineTo(0,-2*u);g.lineTo(-4.7*u,-5*u);g.closePath();g.fill();g.stroke();g.restore();
  text(atLift?'E · Use lift':atExit?'E · Exit to Vassar':level===4?'L Lift   ▧ Stairs':target===LIFT_APPROACH?'L Lift   E Vassar exit':'E Vassar exit   L Lift',w/2,h-10*u,'#263238',9);
}
