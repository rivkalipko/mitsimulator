// A waypoint is a straight-line bearing, not a routed path. World +Z is
// south; the camera yaw points backward from the viewing direction.
const SECTORS = ['Ahead','Ahead right','Right','Behind right','Behind','Behind left','Left','Ahead left'];
export function waypointBearing(origin, target, cameraYaw) {
  if (!origin || !target || ![origin.x,origin.z,target.x,target.z,cameraYaw].every(Number.isFinite)) return null;
  const dx=target.x-origin.x, dz=target.z-origin.z;
  const metres=Math.hypot(dx,dz);
  const forward=-dx*Math.sin(cameraYaw)-dz*Math.cos(cameraYaw);
  const right=dx*Math.cos(cameraYaw)-dz*Math.sin(cameraYaw);
  const angle=Math.atan2(right,forward);
  const sector=(Math.round(angle/(Math.PI/4))+8)%8;
  return { metres, angle, direction: metres<4 ? 'Here' : SECTORS[sector], near:metres<4 };
}
export function waypointDistance(metres) {
  return metres>=1000 ? (metres/1000).toFixed(1)+' km' : Math.round(metres)+' m';
}
