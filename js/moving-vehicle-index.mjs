// Broadphase uses exactly the existing vehicle-contact AABB limit. The grid
// indexes centres, not geometry; preserving original vehicle array order is
// important because each sweep correction can move the actor before the next.
export const MOVING_CELL = 16;
const key = (x,z) => x * 100003 + z;
export function rebuildMovingCells(cells, cars) {
  cells.clear();
  for (let i=0;i<cars.length;i++) {
    const car=cars[i];
    if(!Number.isFinite(car.x)||!Number.isFinite(car.z)) continue;
    const k=key(Math.floor(car.x/MOVING_CELL),Math.floor(car.z/MOVING_CELL));
    let list=cells.get(k);
    if(!list) cells.set(k,list=[]);
    list.push(i);
  }
}
export function movingCandidates(cells,start,end,reach,after=-1) {
  const pad=6.5+reach;
  const x0=Math.floor((Math.min(start.x,end.x)-pad)/MOVING_CELL);
  const x1=Math.floor((Math.max(start.x,end.x)+pad)/MOVING_CELL);
  const z0=Math.floor((Math.min(start.z,end.z)-pad)/MOVING_CELL);
  const z1=Math.floor((Math.max(start.z,end.z)+pad)/MOVING_CELL);
  const ids=[];
  for(let x=x0;x<=x1;x++) for(let z=z0;z<=z1;z++)
    for(const i of cells.get(key(x,z))||[]) if(i>after) ids.push(i);
  ids.sort((a,b)=>a-b);
  return ids;
}
export function sweepMoving(cells,cars,pos,prev,reach,contact) {
  let hit=null, after=-1;
  // Restart only after a contact correction, restricting to later cars.
  // Earlier skipped cars could not have contacted the previous position.
  for(;;) {
    let corrected=false;
    for(const i of movingCandidates(cells,prev,pos,reach,after)) {
      const result=contact(cars[i]);
      if(!result) continue;
      hit=result; after=i; corrected=true;
      break;
    }
    if(!corrected) return hit;
  }
}
