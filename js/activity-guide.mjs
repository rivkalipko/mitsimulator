// An activity bearing is a direct hint, not a navigable road route.
export function activityBearingText(bearing, inside) {
  if (inside || !bearing || !Number.isFinite(bearing.metres) || bearing.metres < 0) return '';
  return `${Math.round(bearing.metres)} m direct · ${bearing.direction} (view)`;
}
export function circuitMapStops(route, next) {
  return Array.isArray(route) ? route.flatMap((p,i) =>
    p && [p.x,p.z].every(Number.isFinite) ? [{
      x:p.x,z:p.z,number:i+1,name:p.name,status:i<next?'done':i===next?'next':'upcoming'
    }] : []) : [];
}

// All timed activities use the same travel gate. Map marking remains free.
export function timedTravelLocked(run) {
  return ['smoot','dome','sprint','food','bikeCircuit'].includes(run?.kind);
}
export function smootRunState(player, station, offset, deckY) {
  if (player.swimming || ![station, offset, player.y, deckY].every(Number.isFinite) ||
      Math.abs(offset) > 14 || station > 372 || Math.abs(player.y-deckY) > 2.5) return 'left';
  return station <= 0 ? 'complete' : 'running';
}
