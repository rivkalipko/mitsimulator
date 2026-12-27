// MIT documents Lobby 10 access directly from Killian Court:
// https://calendar.mit.edu/memorial_lobby
// Coordinates below follow the existing modeled central southern glazed bay
// and the exterior portico landmark, not a surveyed real-world doorway.
export const LOBBY10_INTERIOR_START=Object.freeze([111,9.75,Math.PI]);
export function lobby10InteriorDoorNear(p) {
  return !!p && p.y>=-.08 && p.y<=.65 && Math.abs(p.x-111)<=1.7 && p.z>=10.65 && p.z<=14;
}
export function lobby10ExteriorDoorNear(p,door) {
  if(!p || !door || p.y<-.08 || p.y>1.45)return false;
  const dx=p.x-door.x,dz=p.z-door.z;
  const across=-dx*door.uz+dz*door.ux,depth=dx*door.ux+dz*door.uz;
  // Stay between the central pair of column bases; never trigger at the
  // adjacent exterior bays or from airborne/roof levels.
  return Math.abs(across)<=1.7 && depth>=-1.25 && depth<=3.6;
}
export function lobby10ExteriorArrival(door) {
  return {x:door.x+door.ux*3.5,z:door.z+door.uz*3.5,heading:Math.atan2(door.ux,door.uz)};
}
