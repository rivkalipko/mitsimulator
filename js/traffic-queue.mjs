// Distances use road arclength, increasing or decreasing with lane direction.
// Keep a two-metre bumper gap, matching the existing following-speed controller.
export const QUEUE_GAP = 2;
export function forwardGap(car, lane) {
  let gap = Infinity;
  for (const other of lane) {
    if (other === car) continue;
    const d = (other.t - car.t) * car.dir;
    if (d >= 0) gap = Math.min(gap, d - (car.len + other.len) / 2);
  }
  return gap;
}

// The speed controller is deliberately gradual; bound the actual travel too
// so a follower cannot cross its safe stopping position in a slow frame.
export function safeTravel(distance, gap) {
  return Math.max(0, Math.min(distance, gap - QUEUE_GAP));
}

// An outgoing lane starts at either endpoint. Allow enough room for both
// bodies before inserting, irrespective of the direction of travel.
export function entryClear(car, lane, length, end) {
  const at = end ? length - .01 : .01;
  for (const other of lane) {
    if (other === car) continue;
    if (Math.abs(other.t - at) < (other.len + car.len) / 2 + QUEUE_GAP) return false;
  }
  return true;
}
