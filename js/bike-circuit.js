// Four fixed mapped MIT landmarks, west-to-east. Use the game's existing
// ground resolver rather than inventing coordinates or assuming bike access
// from building centroids. The circuit is a game challenge, not a road route.
export const BIKE_CIRCUIT = [
  {ref:'W79',name:'Simmons Hall'},
  {ref:'W20',name:'Stratton Student Center'},
  {ref:'32',name:'Stata Center'},
  {ref:'E14',name:'Media Lab'}
];
export function resolveBikeCircuit(directory, landing) {
  const points = [];
  for (const stop of BIKE_CIRCUIT) {
    const place = directory.find(p => p.ref === stop.ref);
    if (!place) return null;
    const pos = landing(place);
    if (!pos || ![pos.x,pos.y,pos.z].every(Number.isFinite)) return null;
    if (points.some(p => Math.hypot(p.x-pos.x,p.z-pos.z) < 30)) return null;
    points.push({...stop,x:pos.x,y:pos.y,z:pos.z});
  }
  return points;
}
export function bikeCheckpointReached(player,point) {
  return !!(point && player.riding && player.speed > .2 && player.onGround && !player.swimming &&
    Math.abs(player.y-point.y)<1.2 &&
    Math.hypot(player.x-point.x,player.z-point.z)<5);
}
