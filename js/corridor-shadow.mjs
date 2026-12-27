// Three r160 WebGLShadowMap skips a light if autoUpdate and needsUpdate are
// both false, even when the renderer's global update flag is true.
// Keep the initial map initialized (and retained across light transitions),
// but skip refreshes when its only light contributes zero direct radiance.
export function updateCorridorShadow(shadow, intensity) {
  shadow.autoUpdate = false;
  shadow.needsUpdate = intensity > 0 || shadow.map === null;
}
