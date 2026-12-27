import test from 'node:test';
import assert from 'node:assert/strict';
import { dailyWeatherKind, resolvePrecipitation, rainCount, makeRainField, stepRain, wetPaving, RAIN_SPAN, RAIN_HEIGHT } from '../js/rain.js';

test('simulated rain is warm precipitation and preserves old dry, snow thresholds', () => {
  assert.equal(dailyWeatherKind(7, .93, false), 'Light rain');
  assert.equal(dailyWeatherKind(1, .80, false), 'Light snow');
  assert.equal(dailyWeatherKind(11, .94, true), 'Light snow');
  assert.equal(dailyWeatherKind(7, .74, false), 'Overcast');
  assert.equal(dailyWeatherKind(7, .20, false), 'Clear');
});
test('old snow preferences work; rain can be independently overridden', () => {
  assert.equal(resolvePrecipitation('Light snow', 'off'), 'Overcast');
  assert.equal(resolvePrecipitation('Light rain', 'on', 'on'), 'Light snow');
  assert.equal(resolvePrecipitation('Light rain', 'auto', 'off'), 'Overcast');
  assert.equal(resolvePrecipitation('Light snow', 'off', 'on'), 'Light rain');
  assert.equal(resolvePrecipitation('Clear', 'auto', 'on'), 'Light rain');
  assert.equal(resolvePrecipitation('Light rain'), 'Light rain');
});
test('rain wraps and remains anchored when camera moves', () => {
  const { positions: a, speeds } = makeRainField(1, () => .5);
  const old = Array.from(a);
  stepRain(a, speeds, 1, 0, -2, 1, -3);
  for (let j = 0; j < 6; j++) assert.ok(Math.abs(a[j] - old[j] - [-2,1,-3][j%3]) < 1e-5);
  const before = a[1];
  stepRain(a, speeds, 1, .1, 0, 0, 0);
  assert.ok(a[1] < before && a[4] > a[1]);
  stepRain(a, speeds, 1, .1, 10000, -10000, 999);
  assert.ok(a[0] >= -RAIN_SPAN/2 && a[0] <= RAIN_SPAN/2);
  assert.ok(a[2] >= -RAIN_SPAN/2 && a[2] <= RAIN_SPAN/2);
  assert.ok(a[1] >= 0 && a[1] <= RAIN_HEIGHT);
  assert.ok(Array.from(a).every(Number.isFinite));
  assert.ok(rainCount('low') < rainCount('medium') && rainCount('medium') < rainCount('high'));
});
test('wet paving darkens and smooths without affecting dry values', () => {
  assert.deepEqual(wetPaving(.9, 0, true), { tint: 1, roughness: .9 });
  const a = wetPaving(.9, 1, true), b = wetPaving(.92, 1);
  assert.ok(a.tint < b.tint && a.roughness < b.roughness && b.tint < 1);
  assert.deepEqual(wetPaving(.9, 2, true), a);
});
