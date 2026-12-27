// Small pure helpers for an eight-person sweep rowing shell. Local +Z
// points toward the bow; the athletes face the stern (local -Z).
export const CREW_LENGTH = 17, CREW_SEATS = 8, SEAT_SPACE = 1.6;
export const seatZ = i => -6 + i * SEAT_SPACE;
export const oarSide = i => i % 2 ? 1 : -1;
export const OAR_LOCK_X = .82, OAR_LOCK_Y = .37, OAR_BLADE_X = 2.5;
export const DRIVE_FRACTION = .36;

export function shellHalfWidth(z) {
  const u = Math.abs(z) / (CREW_LENGTH / 2);
  if (u >= 1) return .015;
  // Broad central cockpit, fine tapered ends.
  return .015 + .265 * Math.pow(Math.cos(u * Math.PI / 2), .65);
}
const ease = t => .5 - .5 * Math.cos(Math.PI * t);
const ramp = (x, a, b) => Math.max(0, Math.min(1, (x-a)/(b-a)));
export function crewPose(seconds, out) {
  // ~30 strokes/min, brief powerful drive and slower recovery.
  const p = ((seconds / 2.0) % 1 + 1) % 1;
  const drive = p < DRIVE_FRACTION;
  const u = drive ? p / DRIVE_FRACTION : (p-DRIVE_FRACTION)/(1-DRIVE_FRACTION);
  const sweep = drive ? ease(u) : 1 - ease(u);
  // The blade travels sternward during the propulsive drive.
  out.sweep = .72 * (1 - 2*sweep);
  // Square blade at catch, clear the water and feather on recovery.
  const engaged = drive ? Math.min(ramp(u,0,.10), 1-ramp(u,.84,1)) : 0;
  out.elevation = .055 - .25 * engaged;
  out.feather = drive ? 0 : Math.PI/2 * Math.min(ramp(u,0,.15),1-ramp(u,.80,1));
  // Sliding seat moves bowward on drive; body opens late in the stroke.
  out.slide = -.21 + .42*sweep;
  const bodyOpen = drive ? ease(ramp(u,.21,.9)) : 1-ease(ramp(u,.10,.80));
  out.lean = -.32 + .60*bodyOpen;
  return out;
}
