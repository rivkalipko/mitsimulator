// Approximate camera geometry challenge, not pixel/image recognition.
export const PHOTO_STOPS=[
  {id:'dome',name:'Great Dome',ref:'10',roof:'dome',hint:'Frame the Great Dome from Killian Court.'},
  {id:'kresge',name:'Kresge Auditorium',ref:'W16',roof:'shell',hint:'Step back and frame the curved roof from Kresge Oval.'},
  {id:'lobby7',name:'Small Dome',ref:'7',roof:'dome',hint:'Frame the dome above Lobby 7 from Massachusetts Avenue.'},
];
export function photoCount(stamps){return PHOTO_STOPS.filter(s=>stamps?.[s.id]===true).length;}
export function photoAnchor(stop,world){
  const roof=stop.id==='dome'?world.greatDome:world.byRef.get(stop.ref)?.parts
    .filter(p=>p.roof===stop.roof).sort((a,b)=>b.top-a.top)[0];
  if(!roof||![roof.cx,roof.cz,roof.top].every(Number.isFinite))return null;
  return {x:roof.cx,y:world.roofAt(roof,roof.cx,roof.cz)+.35,z:roof.cz};
}
// Point projected into the actual rendered frame; require proximity to the
// center and a clear sampled line toward the roof apex, excluding the last .8m.
export function challengeFrame(anchor,origin,projected,blocked){
  if(!anchor||![anchor.x,anchor.y,anchor.z,origin.x,origin.y,origin.z,
    projected.x,projected.y,projected.z].every(Number.isFinite))return false;
  const dx=anchor.x-origin.x,dy=anchor.y-origin.y,dz=anchor.z-origin.z;
  const dist=Math.hypot(dx,dy,dz);
  if(dist<12||dist>155||Math.abs(projected.x)>.7||Math.abs(projected.y)>.7||projected.z< -1||projected.z>1)return false;
  const n=Math.ceil(dist/.75);
  for(let i=1;i<n;i++){
    const t=i/n;if((1-t)*dist<.8)break;
    if(blocked(origin.x+t*dx,origin.y+t*dy,origin.z+t*dz))return false;
  }
  return true;
}
export function stampPhoto(stamps,id){
  if(!PHOTO_STOPS.some(s=>s.id===id)||stamps[id]===true)return 'none';
  stamps[id]=true;
  return photoCount(stamps)===PHOTO_STOPS.length?'complete':'stamped';
}
