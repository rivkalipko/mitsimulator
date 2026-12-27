// Small world-space rain field. All particles share one LineSegments draw;
// camera-relative wrapping avoids long-distance teleports moving the rain with the viewer.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrap = (v, min, size) => v - Math.floor((v - min) / size) * size;
export const RAIN_SPAN = 48, RAIN_HEIGHT = 30;
export const rainCount = quality => quality === 'low' ? 420 : quality === 'medium' ? 850 : 1400;

// Simulated day type, not a real weather forecast. Keep the original dry/snow
// thresholds and label the previously dry warm precipitation band as rain.
export function dailyWeatherKind(month, r, cold) {
  if ((month >= 12 || month <= 2) && r > .75) return 'Light snow';
  return r < .36 ? 'Clear' : r < .66 ? 'Partly cloudy' : r < .86 ? 'Overcast' : cold ? 'Light snow' : 'Light rain';
}
// Preserve old snow preferences and make simultaneous forced modes deterministic.
export function resolvePrecipitation(kind, snow = 'auto', rain = 'auto') {
  if (snow === 'on') return 'Light snow';
  if (rain === 'on') return 'Light rain';
  if ((snow === 'off' && kind === 'Light snow') || (rain === 'off' && kind === 'Light rain')) return 'Overcast';
  return kind;
}
export function makeRainField(count, random = Math.random) {
  const positions = new Float32Array(count * 6), speeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    positions[i * 6] = (random() - .5) * RAIN_SPAN;
    positions[i * 6 + 1] = random() * RAIN_HEIGHT;
    positions[i * 6 + 2] = (random() - .5) * RAIN_SPAN;
    speeds[i] = 13 + random() * 7;
  }
  stepRain(positions, speeds, count, 0, 0, 0, 0);
  return { positions, speeds };
}
export function stepRain(a, speeds, count, dt, dx, dy, dz) {
  // Wind carries the lower tip a little downwind; top trails behind it.
  for (let i = 0; i < count; i++) {
    const j = i * 6, speed = speeds[i];
    a[j] = wrap(a[j] + dx + 1.1 * dt, -RAIN_SPAN / 2, RAIN_SPAN);
    a[j + 1] = wrap(a[j + 1] + dy - speed * dt, 0, RAIN_HEIGHT);
    a[j + 2] = wrap(a[j + 2] + dz - .6 * dt, -RAIN_SPAN / 2, RAIN_SPAN);
    a[j + 3] = a[j] - .041;
    a[j + 4] = a[j + 1] + speed * .036;
    a[j + 5] = a[j + 2] + .022;
  }
}
// Wet paving darkens and gains a slightly smoother lobe; no puddle geometry,
// no extra shader variant. Restore exactly when precipitation is switched off.
export function wetPaving(roughness, amount, asphalt = false) {
  const k = clamp(amount, 0, 1);
  return { tint: 1 - (asphalt ? .34 : .20) * k, roughness: roughness + ((asphalt ? .39 : .55) - roughness) * k };
}
