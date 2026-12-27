// Choose a fresh, safe outdoor drop.  Sampling is bounded and each candidate
// is evaluated once; proximity is measured to the actual drop, not the building center.
export function chooseFoodDrop(refs, visited, player, getBuilding, findSpot, random = Math.random) {
  const available = [...new Set(refs)].filter(ref => !visited.has(ref));
  for (let i=available.length-1; i>0; i--) {
    const j=Math.floor(random()*(i+1));
    [available[i],available[j]]=[available[j],available[i]];
  }
  const min = visited.size ? 110 : 60;
  let fallback = null;
  for (const ref of available) {
    const building = getBuilding(ref);
    if (!building || Math.hypot(building.cx-player.x,building.cz-player.z)>390) continue;
    const spot = findSpot(building);
    if (!spot || ![spot.x,spot.z,spot.y].every(Number.isFinite)) continue;
    const distance = Math.hypot(spot.x-player.x,spot.z-player.z);
    if (distance >= min && distance <= 330) return {ref,building,spot,distance};
    // On the edge of campus, allow a closer, still walkable drop rather
    // than spawning an arbitrary inaccessible point. Never place it on
    // top of the player or far outside the usual range.
    if (distance >= 25 && distance <= 330 && (!fallback || distance > fallback.distance))
      fallback = {ref,building,spot,distance};
  }
  return fallback;
}
