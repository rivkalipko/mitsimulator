// Cheap listener-relative ambient sound sampling. Units are world metres.
// Web Audio pan is [-1,+1], right = forward cross up.
function pan(dx, dz, fx, fz) {
  const len = Math.hypot(dx, dz), facing = Math.hypot(fx, fz);
  if (len < 0.01 || facing < 0.01) return 0;
  return Math.max(-1, Math.min(1, (-fz * dx + fx * dz) / (len * facing)));
}
export function sampleAmbient(listener, forward, cars, npcs, inside = false) {
  if (inside) return { carDist: 999, carPan: 0, crowdLevel: 0, crowdPan: 0 };
  const { x, y, z } = listener;
  let nearest = 999, carPan = 0;
  for (const car of cars) {
    const dx = car.x - x, dz = car.z - z, d = Math.hypot(dx, dz, y);
    if (d < nearest) { nearest = d; carPan = pan(dx, dz, forward.x, forward.z); }
  }
  let sum = 0, weightedPan = 0;
  // Use the finite current crowd list, not new actors or individual voices.
  // List already includes stationary chatting groups and seated students.
  for (const npc of npcs) {
    const dx = npc.x - x, dz = npc.z - z;
    const d = Math.hypot(dx, dz, y - (npc.person?.root?.position?.y ?? 0));
    if (d >= 22 || !Number.isFinite(d)) continue;
    const w = (1 - d / 22) ** 2;
    sum += w;
    weightedPan += w * pan(dx, dz, forward.x, forward.z);
  }
  return { carDist: nearest, carPan, crowdLevel: Math.min(1, sum / 3), crowdPan: sum ? weightedPan / sum : 0 };
}
