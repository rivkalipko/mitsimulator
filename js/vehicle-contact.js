// Ground footprints in metres. Length includes the modeled bumpers and braking pitch.
const BODY = {
  sedan: [1.04, 2.45, 1.51],
  suv: [1.04, 2.55, 1.89],
  van: [1.04, 2.75, 2.17],
  bus: [1.34, 6.15, 3.16],
};

// Covers both tires and the rider/handlebars while steering.
const BIKE_HALF_LENGTH = 0.93;
const BIKE_HALF_WIDTH = 0.54;
const CONTACT_MARGIN = 0.01;

export function actorFootprint(radius, heading) {
  if (!Number.isFinite(heading)) return { radius, reach: radius };
  const halfWidth = Math.max(radius, BIKE_HALF_WIDTH);
  return {
    halfWidth, halfLength: BIKE_HALF_LENGTH, hx: Math.sin(heading), hz: Math.cos(heading),
    reach: Math.hypot(halfWidth, BIKE_HALF_LENGTH),
  };
}

function projection(box, x, z) {
  if (box.radius !== undefined) return box.radius;
  return box.halfWidth * Math.abs(x * box.hz - z * box.hx) +
    box.halfLength * Math.abs(x * box.hx + z * box.hz);
}

function contactAxes(vehicle, actor) {
  const axes = [[vehicle.hz, -vehicle.hx], [vehicle.hx, vehicle.hz]];
  if (actor.radius === undefined) axes.push([actor.hz, -actor.hx], [actor.hx, actor.hz]);
  return axes;
}

function vehicleFootprint(kind, pose, y, height) {
  if (!Number.isFinite(pose.x) || !Number.isFinite(pose.hx)) return null;
  const [halfWidth, halfLength, top] = BODY[kind];
  if (y >= pose.y + top || y + height <= pose.y) return null;
  return { halfWidth, halfLength, hx: pose.hx, hz: pose.hz };
}

export function overlapsVehicle(kind, pose, point, y, actor, height) {
  const dx = point.x - pose.x, dz = point.z - pose.z;
  if (Math.abs(dx) > 6.5 + actor.reach || Math.abs(dz) > 6.5 + actor.reach) return false;
  const body = vehicleFootprint(kind, pose, y, height);
  return body !== null && contactAxes(body, actor).every(([x, z]) =>
    Math.abs(dx * x + dz * z) < projection(body, x, z) + projection(actor, x, z));
}

// Sweep the rider through a car's oriented box. The rider's own axes matter
// when a steered wheel or the handlebar approaches a car's corner at an angle.
export function vehicleContact(kind, pose, end, start, y, actor, height) {
  const limitXZ = 6.5 + actor.reach;
  if (Math.min(end.x, start.x) > pose.x + limitXZ || Math.max(end.x, start.x) < pose.x - limitXZ ||
    Math.min(end.z, start.z) > pose.z + limitXZ || Math.max(end.z, start.z) < pose.z - limitXZ) return null;
  const body = vehicleFootprint(kind, pose, y, height);
  if (!body) return null;

  let startsInside = true, endsInside = true, possible = true;
  let enter = 0, leave = 1, impact = null, shallowest = null;
  for (const [x, z] of contactAxes(body, actor)) {
    const lo = (start.x - pose.x) * x + (start.z - pose.z) * z;
    const hi = (end.x - pose.x) * x + (end.z - pose.z) * z;
    const limit = projection(body, x, z) + projection(actor, x, z);
    const overlap = limit - Math.abs(hi);
    startsInside &&= Math.abs(lo) < limit;
    endsInside &&= overlap > 0;
    if (shallowest === null || overlap < shallowest.correction) {
      const sign = Math.sign(hi) || Math.sign(hi - lo) || 1;
      shallowest = { nx: x * sign, nz: z * sign, correction: overlap };
    }
    const movement = hi - lo;
    if (Math.abs(movement) < 1e-8) {
      possible &&= Math.abs(lo) < limit;
      continue;
    }
    const sign = Math.sign(movement);
    const near = (-sign * limit - lo) / movement;
    const far = (sign * limit - lo) / movement;
    if (near >= enter) {
      enter = near;
      impact = { nx: -x * sign, nz: -z * sign, correction: limit + sign * hi };
    }
    leave = Math.min(leave, far);
  }

  // An actor already embedded can directly exit or depenetrate without
  // being sent back to the position that trapped them.
  const contact = startsInside ? (endsInside ? shallowest : null) :
    (possible && enter <= leave ? impact : null);
  if (contact) contact.correction += CONTACT_MARGIN;
  return contact;
}
