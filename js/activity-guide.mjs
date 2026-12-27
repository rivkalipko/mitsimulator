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
