// These are game interaction targets, not real-world accessibility guidance.
export function modeledEntry(ref, landmarks, world) {
  if (ref === '7' && landmarks.lobby7) {
    const {x,z} = landmarks.lobby7;
    return { x,z, radius:4.5, maxY:3, title:'Lobby 7 entrance', action:'Enter the Infinite Corridor' };
  }
  if (ref === '46' && world.bcsAtrium?.entrance) {
    const {x,z,level} = world.bcsAtrium.entrance;
    return { x,z, radius:3.35, level, tolerance:.7, title:'Vassar Street entrance', action:'Enter the Building 46 atrium' };
  }
  return null;
}
export function atModeledEntry(point, entry) {
  return !!(entry && point && Number.isFinite(point.y) &&
    Math.hypot(point.x-entry.x,point.z-entry.z)<entry.radius &&
    (entry.maxY == null || point.y<entry.maxY) &&
    (entry.level == null || Math.abs(point.y-entry.level)<entry.tolerance));
}
export function landingDescription(point, entry, ref, canEnter = false) {
  if (atModeledEntry(point,entry)) return canEnter ? entry.title+' · Use Action / E to '+entry.action : entry.title+' · Modeled entrance; check the Action prompt.';
  if (entry) return 'Outdoor stop near '+entry.title+'; walk closer to use the entrance.';
  if (ref) return 'Outdoor viewing point near Building '+ref+'; interior access not implied.';
  return 'Outdoor waypoint.';
}

// Arrival may be relocated by teleport's final parked-car/traffic guard.
// Keep the selected target and describe the actual ground position instead.
export function waypointArrivalDescription(player, waypoint, interaction, compatible) {
  const expectedPrompt = waypoint.ref === '7' ? 'Enter Lobby 7 and the Infinite Corridor' :
    waypoint.ref === '46' ? 'Enter the Building 46 atrium' : null;
  const canEnter = compatible && interaction?.key === 'E' && expectedPrompt && interaction.text === expectedPrompt;
  const moved = Math.hypot(player.x-waypoint.x,player.z-waypoint.z) > .5;
  if (moved && !atModeledEntry(player,waypoint.entry)) return 'Arrived nearby; follow your waypoint to the selected spot.';
  return landingDescription(player,waypoint.entry,waypoint.ref,canEnter);
}
