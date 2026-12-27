// Distances are along the road's centreline, within one directional bike lane.
// Keep a modest 2.4 m centre-to-centre spacing (bike length + clearance).
export const CYCLE_SPACING = 2.4;
export function cycleGap(c, list) {
  let gap = Infinity;
  for (const o of list) {
    if (c === o || c.road !== o.road || c.dir !== o.dir) continue;
    const ahead = (o.t - c.t) * c.dir;
    if (ahead > 0) gap = Math.min(gap, Math.max(0, ahead - CYCLE_SPACING));
  }
  return gap;
}
export function cycleSlotFree(c, list, self = c) {
  return !list.some(o => o !== self && o.road === c.road &&
    o.dir === c.dir && Math.abs(o.t - c.t) < CYCLE_SPACING);
}
export function cycleSpeed(v, vmax, gap, dt) {
  const target = Math.min(vmax, Math.max(0, gap * 1.15));
  const next = v + (target-v) * Math.min(1, dt * (target < v ? 3 : 0.7));
  return dt > 0 ? Math.min(next, gap / dt) : next;
}
