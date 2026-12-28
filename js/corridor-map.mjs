// Simulator-specific floor diagram; not a surveyed floor plan or safety map.
// MIT documents the 251m corridor and 7–3–10–4–8 building sequence:
// https://web.mit.edu/planning/www/mithenge.html
// Memorial Lobby doors open toward Killian Court:
// https://calendar.mit.edu/memorial_lobby
export const CORRIDOR_ROOMS=Object.freeze([
  {id:'7',x0:-12,x1:58,label:'7'}, {id:'3',x0:58,x1:98,label:'3'},
  {id:'10',x0:98,x1:124,label:'10'}, {id:'4',x0:124,x1:185,label:'4'},
  {id:'8',x0:185,x1:255,label:'8'}
]);
export const CORRIDOR_STOPS=Object.freeze([
  {id:'west',x:-10,z:0,name:'Mass. Ave. exit',detail:'Lobby 7 · press Action/E near the center doors',kind:'exit'},
  {id:'memorial',x:111,z:11.4,name:'Killian Court exit',detail:'Memorial Lobby · Action/E',kind:'exit'},
  {id:'breaker',x:210.5,z:-1.1,name:'Breakerspace exhibit',detail:'Building 8 · Action/E for three science demos',kind:'exhibit'},
  {id:'henge',x:243,z:0,name:'MIThenge viewpoint',detail:'Building 8 · simulated view; use Activities for preview',kind:'view'},
  {id:'east',x:253,z:0,name:'Building 8 exit',detail:'Eastman Court · Action/E',kind:'exit'}
]);
const roomBounds=[[-12,22,-11,11],[98,124,-6,14],[245,255,-5,5],[0,251,-1.85,1.85]];
const within=(p,r,pad=.32)=>p.x>=r[0]+pad&&p.x<=r[1]-pad&&p.z>=r[2]+pad&&p.z<=r[3]-pad;
// Clear the fixed columns at Lobby 7, benches and display case in Lobby 10.
// These are conservative game-model bounds, not real building geometry.
const blockers=[
  ...[-6.75,16.75].flatMap(x=>[-6.6,6.6].map(z=>[x-1.15,x+1.15,z-1.15,z+1.15])),
  [109,113,-4.4,-3.2],
  ...[100.9,106,116,121.1].map(x=>[x-1.85,x+1.85,-6,-5.1])
];
export function corridorGuideWalkable(p){
  if(p.x>=-12&&p.x<=22&&Math.abs(p.z)>7.55){
    const edge=Math.min(p.x+12,22-p.x);
    if(edge+11-Math.abs(p.z)<3.9)return false;
  }
  return roomBounds.some(r=>within(p,r))&&!blockers.some(r=>within(p,r,-.32));
}
const lineClear=(a,b)=>{
  if(Math.abs(a.z)<1.45&&Math.abs(b.z)<1.45&&a.x>=-11.68&&b.x>=-11.68&&a.x<=254.68&&b.x<=254.68)return true;
  const n=Math.max(1,Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/.4));
  for(let i=0;i<=n;i++)if(!corridorGuideWalkable({x:a.x+(b.x-a.x)*i/n,z:a.z+(b.z-a.z)*i/n}))return false;
  return true;
};
export function corridorStop(id){return CORRIDOR_STOPS.find(s=>s.id===id)||null;}
export function corridorRoute(origin,id){
  const target=corridorStop(id);
  if(!origin||!target||![origin.x,origin.z].every(Number.isFinite))return null;
  const start={x:origin.x,z:origin.z};
  if(!corridorGuideWalkable(start))return null;
  // Connect to the clear middle of the existing spine; for a position
  // behind a column, route around it via a nearby clear center approach.
  const candidates=[start.x,5,0,20,-9,103,106,111,116,120,248].filter(x=>Math.abs(x-start.x)<35);
  const bridges=candidates.map(x=>({x,z:0})).filter(p=>lineClear(start,p));
  if(!bridges.length)return null;
  const end={x:target.x,z:target.z},endCenter={x:target.x,z:0};
  let best=null;
  for(const bridge of bridges){
    const raw=[start,bridge,endCenter,end];
    const path=raw.filter((p,i)=>!i||Math.hypot(p.x-raw[i-1].x,p.z-raw[i-1].z)>.01);
    if(!path.slice(1).every((p,i)=>lineClear(path[i],p)))continue;
    let metres=0;for(let i=1;i<path.length;i++)metres+=Math.hypot(path[i].x-path[i-1].x,path[i].z-path[i-1].z);
    if(!best||metres<best.metres)best={target,path,metres};
  }
  // Same room/nearby guide point may be reached diagonally when unobstructed.
  if(lineClear(start,end)){
    const d=Math.hypot(start.x-end.x,start.z-end.z);
    if(!best||d<best.metres)best={target,path:[start,end],metres:d};
  }
  return best;
}
export function corridorGuideStep(origin,id){
  const route=corridorRoute(origin,id);
  if(!route)return null;
  // The direction arrow points to the next meaningful bend, never across
  // a closed wall even when the selected destination is far along the spine.
  const next=route.path.slice(1).find(p=>Math.hypot(p.x-origin.x,p.z-origin.z)>.65)||route.target;
  return {...route,next};
}
export function drawCorridorMap(g,w,h,actor,targetId=null,compact=false){
  g.setTransform(1,0,0,1,0,0);g.fillStyle='#e8e6de';g.fillRect(0,0,w,h);
  const margin=compact?8:30,scale=(w-2*margin)/267,cy=h*.53;
  const zScale=scale*(compact?1.7:1.3);
  const X=x=>margin+(x+12)*scale,Z=z=>cy+z*zScale;
  const rect=(r,fill)=>{g.fillStyle=fill;g.fillRect(X(r[0]),Z(r[2]),(r[1]-r[0])*scale,(r[3]-r[2])*zScale);};
  for(const r of roomBounds)rect(r,'#b4aa96');
  for(const [i,s] of CORRIDOR_ROOMS.entries()){
    g.fillStyle=i%2?'#beb7a8':'#d0c9bb';g.fillRect(X(s.x0),Z(-1.85),(s.x1-s.x0)*scale,3.7*zScale);
    g.fillStyle='#343e40';g.font='600 '+(compact?9:17)+'px sans-serif';g.textAlign='center';g.fillText(s.label,X((s.x0+s.x1)/2),cy-(compact?33:50));
  }
  const route=targetId&&corridorRoute(actor,targetId);
  if(route){
    g.strokeStyle='#276380';g.lineWidth=compact?2:4;g.setLineDash([compact?3:8,compact?2:5]);g.beginPath();
    route.path.forEach((p,i)=>i?g.lineTo(X(p.x),Z(p.z)):g.moveTo(X(p.x),Z(p.z)));g.stroke();g.setLineDash([]);
  }
  for(const stop of CORRIDOR_STOPS){
    g.fillStyle=stop.id===targetId?'#276380':stop.kind==='exit'?'#476e51':'#975d25';
    g.beginPath();g.arc(X(stop.x),Z(stop.z),compact?3.2:5.5,0,Math.PI*2);g.fill();
    if(!compact){
      g.font='13px sans-serif';g.textBaseline='middle';g.textAlign=stop.id==='west'?'left':stop.id==='east'?'right':'center';
      const offset=stop.id==='memorial'?25:stop.id==='breaker'?-27:stop.id==='henge'?-47:32;
      g.fillText(stop.id==='henge'?'MIThenge':stop.id==='breaker'?'Breakerspace':stop.id==='west'?'Mass. Ave.':stop.id==='east'?'Eastman Ct.':'Killian Ct.',X(stop.x),Z(stop.z)+offset);
    }
  }
  g.save();g.translate(X(actor.x),Z(actor.z));g.rotate(-actor.heading);g.fillStyle='#a31f34';g.strokeStyle='#fff';g.lineWidth=1.2;
  const a=compact?5:8;g.beginPath();g.moveTo(0,a);g.lineTo(-a*.7,-a*.7);g.lineTo(0,-a*.3);g.lineTo(a*.7,-a*.7);g.closePath();g.fill();g.stroke();g.restore();
  g.textAlign='left';g.textBaseline='middle';g.fillStyle='#263238';g.font='600 '+(compact?9:15)+'px sans-serif';
  g.fillText('WEST',margin,compact?12:19);g.textAlign='right';g.fillText('EAST',w-margin,compact?12:19);
  g.textAlign='center';g.font='600 '+(compact?9:14)+'px sans-serif';g.fillText(compact?'M · Indoor map':'Game layout · 251 m spine',w/2,h-(compact?13:20));
}
