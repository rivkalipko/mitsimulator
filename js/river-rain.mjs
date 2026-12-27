// Simulated light rain disturbs the nearby water, not the underlying geometry.
// Smoothly approach weather changes so a forced override does not flash.
export function riverRainAmount(current, raining, dt) {
  return current + ((raining ? 1 : 0) - current) * (1 - Math.exp(-2.2 * Math.max(0, dt)));
}

export function lowRiverRoughness(rain) {
  return 0.06 + 0.11 * Math.min(1, Math.max(0, rain));
}

// One staggered impact per world-space cell. Center and maximum radius stay
// inside the cell; cell edges are therefore seamless without neighbor loops.
export const RAIN_RINGS = /* glsl */ `
float riverRainRing(vec2 world, float clock, float footprint) {
  vec2 p = world / 1.4;
  vec2 id = floor(p);
  float seed = fract(sin(dot(id, vec2(127.1, 311.7))) * 43758.5453);
  float seed2 = fract(sin(dot(id, vec2(269.5, 183.3))) * 43758.5453);
  vec2 center = vec2(.4 + .2 * seed, .4 + .2 * seed2);
  float phase = fract(clock * .83 + seed);
  float radius = .025 + .30 * phase;
  float d = length(fract(p) - center);
  float width = .020 + min(.035, footprint / 1.4);
  float ring = 1.0 - smoothstep(width * .3, width, abs(d - radius));
  return ring * smoothstep(0.0, .12, phase) * (1.0 - smoothstep(.48, 1.0, phase));
}
`;
