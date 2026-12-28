// Local ambient contact patches for the low graphics preset only.
// These represent short-range occlusion at feet/trunk/bench supports, not
// cast sun shadows. Keep selection and terrain checks deterministic.
export const CONTACT_LIMIT=32;
export const CONTACT_RADIUS=34;
export const CONTACT_CELL=12;
export function contactGrid(items,cell=CONTACT_CELL){
  const map=new Map();
  for(const item of items){
    if(![item.x,item.z,item.feet,item.width,item.depth,item.yaw].every(Number.isFinite))continue;
    const key=Math.floor(item.x/cell)+','+Math.floor(item.z/cell);
    if(!map.has(key))map.set(key,[]);
    map.get(key).push(item);
  }
  return {map,cell};
}
export function nearbyContacts(grid,center,radius=CONTACT_RADIUS){
  const found=[];
  for(let i=Math.floor((center.x-radius)/grid.cell);i<=Math.floor((center.x+radius)/grid.cell);i++)
    for(let j=Math.floor((center.z-radius)/grid.cell);j<=Math.floor((center.z+radius)/grid.cell);j++){
      for(const item of grid.map.get(i+','+j)||[]){
        const d=Math.hypot(item.x-center.x,item.z-center.z);
        if(d<=radius)found.push({item,d});
      }
    }
  return found;
}
// Sample center and corners/midpoints against actual walkable terrain.
// Refuse a patch rather than draw it hovering above a curb or clipped in a
// wall; the underlying shape cannot bridge water or height discontinuities.
export function contactSupport(item,ground,water,solid){
  if(!item||![item.x,item.z,item.feet,item.width,item.depth,item.yaw].every(Number.isFinite)||
    item.width<=0||item.depth<=0)return null;
  const c=Math.cos(item.yaw),s=Math.sin(item.yaw),samples=[];
  for(const u of [-.5,0,.5])for(const v of [-.5,0,.5]){
    const x=item.x+u*item.width*c+v*item.depth*s,z=item.z-u*item.width*s+v*item.depth*c;
    const g=ground(x,z);
    if(!Number.isFinite(g)||water(x,z,g))return null;
    // Existing trunk/bench posts legitimately occupy their own centers.
    // At the outer perimeter reject other solid objects.
    if((u||v)&&solid(x,g+.06,z))return null;
    samples.push(g);
  }
  const low=Math.min(...samples),high=Math.max(...samples);
  if(high-low>.045||Math.abs(samples[4]-item.feet)>.10)return null;
  return high+.008;
}
export function contactStrength(distance,night,wet){
  const fade=Math.max(0,Math.min(1,(CONTACT_RADIUS-distance)/8));
  return fade*(1-.75*Math.max(0,Math.min(1,night)))*(1-.30*Math.max(0,Math.min(1,wet)));
}
