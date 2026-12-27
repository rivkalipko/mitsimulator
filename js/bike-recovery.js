// Bike recovery is only engaged after an obstruction, preserving normal
// camera-relative steering (including turning around in open space).
export function bikeDrive({speed, blocked, reversing}, {magnitude, backward, maxSpeed, dt}) {
  const hasInput = magnitude > 0.1;
  const reverse = hasInput ? !!(blocked && backward) : !!reversing;
  // Brake before changing rolling direction instead of instantly flipping speed.
  if (reverse !== !!reversing && speed > 0.08) {
    return {speed: Math.max(0, speed - dt * 13), reversing: !!reversing, steering: false};
  }
  const target = magnitude * (reverse ? 2.8 : maxSpeed);
  speed += (target - speed) * Math.min(1, dt * (target > speed ? 1.5 : 2.8));
  return {speed, reversing: reverse, steering: hasInput && !reverse};
}

// Retain the recovery latch while paused/reversing. It resets only when
// actively driving forward without another obstruction.
export function bikeRecovery(blocked, contact, magnitude, reversing, steering) {
  return !!(contact || (blocked && (magnitude <= 0.1 || reversing || !steering)));
}

// Wheel speed is actual body-axis travel, not commanded motor speed. Do not
// animate a forward-spinning wheel when resting against a wall.
export function bikeWheelSpeed(dx, dz, heading, dt, speed) {
  if (!(dt > 0)) return 0;
  const actual = (dx * Math.sin(heading) + dz * Math.cos(heading)) / dt;
  return Math.max(-speed, Math.min(speed, actual));
}
