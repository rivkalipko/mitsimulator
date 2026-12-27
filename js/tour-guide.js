// Optional navigation for the existing campus tour; visit rules and saved
// flags belong to checkTour(), not to this display helper.
const HINTS = {
  killian: 'Walk into Killian Court at ground level.',
  lobby7: 'Approach the entrance at 77 Massachusetts Avenue.',
  stata: 'Walk within 12 m of the Stata Center.',
  green: 'Get close to Building 54; the roof is not needed.',
  kresge: 'Approach Kresge Auditorium from the surrounding paths.',
  chapel: 'Walk up to the circular MIT Chapel.',
  stud: 'Approach the Stratton Student Center.',
  baker: 'Walk beside Baker House on the river side of campus.',
  simmons: 'Walk up to Simmons Hall on Vassar Street.',
  briggs: 'Walk into Briggs Field, not just past its edge.',
  media: 'Approach the Media Lab in Building E14.',
  koch: 'Walk up to the Koch Institute (Building 76).',
  bridge: 'Reach the middle of Harvard Bridge on its deck.',
  dome: 'Climb the Great Dome to the top; the map marks an outdoor approach.',
  corridor: 'Enter via Lobby 7 using Action / E; the map marks its outdoor entrance.'
};

export function tourGuideRows(tour, visited, places, inside = false) {
  const rows = tour.map(stop => {
    // These two objectives aren't ordinary outdoor destinations: guide
    // toward an approach, never directly to a roof or interior.
    const ref = stop.id === 'dome' ? '10' : stop.id === 'corridor' ? '7' : stop.ref;
    const name = stop.area || stop.name;
    const place = places.find(p => ref ? p.ref === ref : !p.ref && p.name === name);
    return { id: stop.id, name: stop.name, done: !!visited?.[stop.id],
      hint: HINTS[stop.id] || 'Visit this landmark.',
      place: place || null, canMark: !!place && !inside,
      button: stop.id === 'dome' || stop.id === 'corridor' ? 'Mark approach' : 'Mark on map' };
  });
  return { count: rows.filter(row => row.done).length, total: rows.length,
    // Incomplete stops first, preserving the original tour order within both groups.
    rows: [...rows.filter(row => !row.done), ...rows.filter(row => row.done)] };
}

// Choose an optional nearby approach, not a shortest walkable route.
export function nearbyTourStop(journal, position) {
  if (!Number.isFinite(position?.x) || !Number.isFinite(position?.z)) return null;
  let best = null;
  for (const row of journal.rows) {
    if (row.done || !row.canMark || !Number.isFinite(row.place?.x) || !Number.isFinite(row.place?.z)) continue;
    const distance = Math.hypot(position.x - row.place.x, position.z - row.place.z);
    if (!best || distance < best.distance) best = { row, distance };
  }
  return best;
}

// Normal outdoor visits require the avatar close to ground level, not on
// an unrelated roof or swimming beneath an attraction. A little tolerance
// permits small steps and jumps. Bridge and dome have their own rules.
export function groundTourVisit(player, groundY) {
  return !player.swimming && Number.isFinite(groundY) &&
    Number.isFinite(player.y) && Math.abs(player.y - groundY) <= 2;
}
