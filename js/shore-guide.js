// Approximate a nearby dry-land bearing in the simulated world, not a routed
// or real-world shore exit. Bounded sampling avoids scanning the full map.
export function nearbyShore(origin, isDry, maxRadius = 320) {
  if (!origin || ![origin.x, origin.z, maxRadius].every(Number.isFinite) || maxRadius < 1) return null;
  const step = 8;
  let best = null, bestDistance = Infinity;
  const consider = (x,z) => {
    const d = Math.hypot(x-origin.x,z-origin.z);
    if (d < bestDistance && d <= maxRadius && isDry(x,z)) { best={x,z}; bestDistance=d; }
  };
  // Coarse radial samples are spaced at most 10m along each ring.
  for(let r=step; r<=maxRadius && r<=bestDistance+step; r+=step) {
    const count=Math.ceil(2*Math.PI*r/10);
    for(let i=0;i<count;i++) { const a=2*Math.PI*i/count; consider(origin.x+r*Math.cos(a),origin.z+r*Math.sin(a)); }
  }
  if (!best) return null;
  const seed=best;
  for(let dz=-step;dz<=step;dz+=2) for(let dx=-step;dx<=step;dx+=2) consider(seed.x+dx,seed.z+dz);
  return best;
}
export function isShoreLand(world,x,z) {
  const b=world.bounds;
  if(x<b.x0+3 || x>b.x1-3 || z<b.z0+3 || z>b.z1-3 || !world.isLand(x,z) || world.bridge?.onDeck(x,z,1.5)) return false;
  const y=world.groundSurfaceAt(x,z);
  if(!Number.isFinite(y) || world.waterAtHeight(x,z,y)) return false;
  // Footprint samples near the torso prevent targeting a point inside a fence/building.
  for(const [dx,dz] of [[0,0],[.45,0],[-.45,0],[0,.45],[0,-.45]]) {
    if(!world.isLand(x+dx,z+dz) || world.solidAt(x+dx,y+.8,z+dz) || world.solidAt(x+dx,y+1.6,z+dz)) return false;
  }
  return true;
}
