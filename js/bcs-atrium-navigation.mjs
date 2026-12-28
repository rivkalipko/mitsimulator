// Navigation for the simulator's modeled Building 46, not an accessibility map.
// Actual third-floor atrium at 43 Vassar St is documented by MIT:
// https://cbmm.mit.edu/face-id-challenge/logistics
export const LIFT_LOBBY=Object.freeze([-11.1,-6.9,-11.9,-6.2]);
export const LIFT_APPROACH=Object.freeze([-9,-10.6]);
export const EXIT_APPROACH=Object.freeze([0,10.7]);
export const GALLERY_Y=4.95;
export const GALLERY_WALK=Object.freeze([[-17,17,-13,-5.4],[12,17,-5.4,12],[-14,-12,-5.4,12],[-17,-14,6.1,12]]);
const inside=(x,z,r,pad=0)=>x>=r[0]+pad&&x<=r[1]-pad&&z>=r[2]+pad&&z<=r[3]-pad;
export function atriumLiftNear(x,y,z){
  return (Math.abs(y)<.28||Math.abs(y-GALLERY_Y)<.28)&&inside(x,z,LIFT_LOBBY);
}
export function atriumExitNear(x,y,z){
  return Math.abs(y)<.28&&Math.abs(x)<3.4&&z>8&&z<12;
}
// Match obstacles already used by buildAtrium. Conservative padding keeps
// the display route out of rails, tables/chairs, pillars, and the north pier.
function cafeSolids(x,z){
  const r=[[x-.655,x+.655,z-.655,z+.655]];
  for(let i=0;i<4;i++){const a=i*1.571+.34,cx=x+Math.sin(a)*1.03,cz=z+Math.cos(a)*1.03;r.push([cx-.23,cx+.23,cz-.23,cz+.23]);}
  return r;
}
const groundObstacles=[
  [-3.5,1.5,-8.5,-7.9],
  ...[-1,1].flatMap(side=>[
    ...[-7.48,6.4].map(z=>[13*side-.4,13*side+.4,z-.4,z+.4]),
    [11.2*side-.52,11.2*side+.52,-3.84,-2.8],
    [14.5*side-.52,14.5*side+.52,9.28,10.32],
    ...[1.1,5.45].flatMap(z=>cafeSolids(8.1*side,z))
  ]),
  [-17,-14,-5.4,6.1],[-10.56,-7.44,-13,-12.42]
];
const galleryObstacles=[
  [-12,12,-5.41,-5.29],[-12.08,-11.92,-5.35,12],[11.92,12.08,-5.35,12],[-14.08,-13.92,-5.4,6.10],[-17,-14,6.04,6.16],
  ...[-1,1].flatMap(side=>[-7.48,6.4].map(z=>[13*side-.4,13*side+.4,z-.4,z+.4])),
  [1.985,10.715,-7.8,-7.02], ...cafeSolids(14.68,2.2),
  ...[-1,1].map(side=>[14.6*side-.52,14.6*side+.52,9.08,10.12]),
  [-3.5,1.5,-8.5,-7.9],[-10.56,-7.44,-13,-12.42]
];
export function floorWalkable(x,z,floor,pad=.42){
  if(!inside(x,z,[-17,17,-13,12],pad))return false;
  if(floor===4&&[[-pad,-pad],[-pad,pad],[pad,-pad],[pad,pad]].some(([dx,dz])=>!GALLERY_WALK.some(r=>inside(x+dx,z+dz,r))))return false;
  return !(floor===4?galleryObstacles:groundObstacles).some(r=>inside(x,z,r,-pad));
}
// A local half-metre grid, breadth-first with deterministic neighbor order.
// The compact minimap draws only safe route segments, never a straight
// line through an obstacle. No route returned for off-floor/stair positions.
const step=.5, key=(i,j)=>i+','+j, point=(i,j)=>[i*step,j*step];
const cache=new Map();
export function atriumRoute(x,z,floor,target){
  const start=[Math.round(x/step),Math.round(z/step)];
  const goal=target.map(v=>Math.round(v/step));
  const id=[floor,...start,...goal].join(',');
  if(cache.has(id))return cache.get(id);
  if(!floorWalkable(...point(...start),floor)||!floorWalkable(...point(...goal),floor))return [];
  const q=[start],seen=new Map([[key(...start),null]]);
  let found=false;
  for(let head=0;head<q.length;head++){
    const [i,j]=q[head];
    if(i===goal[0]&&j===goal[1]){found=true;break;}
    for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const a=i+di,b=j+dj,k=key(a,b);
      if(seen.has(k)||!floorWalkable(...point(a,b),floor)||!floorWalkable(...point(i+di/2,j+dj/2),floor))continue;
      seen.set(k,[i,j]);q.push([a,b]);
    }
  }
  if(!found)return [];
  const path=[];
  for(let at=goal;at;at=seen.get(key(...at)))path.push(point(...at));
  path.reverse();
  // Compress collinear segments, preserving every obstacle-clearing turn.
  const simplified=path.filter((p,i)=>!i||i===path.length-1||(p[0]-path[i-1][0])*(path[i+1][1]-p[1])!==(p[1]-path[i-1][1])*(path[i+1][0]-p[0]));
  if(cache.size>=120)cache.clear();cache.set(id,simplified);return simplified;
}
