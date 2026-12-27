// Keep the visible near plane clear, not just the camera's optical axis.
// dist is the existing centerline-safe/eased distance. Preserve that value
// when the footprint is clear; never push the camera farther out.
export function clearCameraNearPlane(dist, yaw, pitch, near, fov, aspect, blocked) {
  if (!(dist > near) || !Number.isFinite(aspect) || aspect <= 0) return dist;
  const halfH = near * Math.tan(fov * Math.PI / 360);
  const halfW = halfH * aspect;
  const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
  // The camera looks back along the arm; its near plane is near metres
  // in front of the eye, toward the player. The vertical basis is
  // orthogonal to both the horizontal side and the camera arm.
  const clear = d => {
    const x = sy * cp * (d - near), y = sp * (d - near), z = cy * cp * (d - near);
    if (blocked(x, y, z)) return false;
    for (const u of [-halfW, halfW]) for (const v of [-halfH, halfH]) {
      if (blocked(x + cy * u - sy * sp * v, y + cp * v, z - sy * u - cy * sp * v)) return false;
    }
    return true;
  };
  if (clear(dist)) return dist;
  // Retraction is immediate, extension still uses the existing easing.
  // Bound extra work even on wide monitors or near a long wall.
  const min = near + 0.01;
  const steps = Math.min(12, Math.max(1, Math.ceil((dist - min) / .25)));
  for (let i = 1; i <= steps; i++) {
    const d = dist + (min - dist) * i / steps;
    if (clear(d)) return d;
  }
  // No clear sampled footprint: collapse to the existing close camera view.
  return 0;
}
