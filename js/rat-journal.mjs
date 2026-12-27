// Local collection journal; only built spots are listed.
export function ratJournal(list) {
  return list.map((spot, index) => ({
    id: spot.id, index: index + 1, found: Boolean(spot.got),
    category: spot.inside ? 'Interior' : ['bridge', 'briggs'].includes(spot.id) ? 'Ground level' : 'Rooftop',
    clue: spot.hint,
  }));
}

// Interior coordinates use a separate coordinate system. Prefer a clue in
// the current space, and never imply straight-line distance is a route.
export function nearestRatClue(list, player, inside) {
  const left = list.filter(spot => !spot.got);
  if (!left.length) return null;
  const same = left.filter(spot => Boolean(spot.inside) === Boolean(inside));
  if (!same.length) return inside ? 'outside on campus' : 'inside the Infinite Corridor';
  if (![player?.x, player?.y, player?.z].every(Number.isFinite)) return same[0].hint;
  let best = same[0], distance = Infinity;
  for (const spot of same) {
    const d = Math.hypot(spot.x - player.x, spot.y - player.y, spot.z - player.z);
    if (d < distance) { distance = d; best = spot; }
  }
  return best.hint;
}
