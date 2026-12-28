// Vassar Street-facing Fairchild Building (36) stair-hall return.
// MIT List Visual Arts Center photograph and description:
// https://listart.mit.edu/art-artists/fairchild-buildings-1971
// https://listart.mit.edu/sites/default/files/media/images/architecture/fairchild_building.jpeg
// Night corroboration: https://commons.wikimedia.org/wiki/File:Sherman_Fairchild_Building_-_MIT_Building_36.jpg
// The actual stair flights are viewed through glazing; this is a shallow
// visual representation against the original solid building, not an interior.
export const FAIRCHILD_STAIR_WALL = [20.8,-208.6,23,-203.4];
export function fairchildStairFace(building,k){
  if(building.ref!=='36'||Math.abs(building.wallTop-32.25)>0.05)return false;
  const p=building.ring,i=k*2,j=(i+2)%p.length;
  return Math.hypot(p[i]-20.8,p[i+1]+208.6)<0.015&&Math.hypot(p[j]-23,p[j+1]+203.4)<0.015;
}
export function stairHallLevels(height){
  const bottom=0.83,top=height-0.30;
  const rows=8,step=(top-bottom)/rows;
  return Array.from({length:rows},(_,i)=>({low:bottom+i*step,high:bottom+(i+1)*step}));
}
