import test from 'node:test';
import assert from 'node:assert/strict';
import { startupRetryURL, clearStartupRetryURL } from '../js/startup-retry.mjs';

test('initial GPU loss retries once and preserves existing URL state', () => {
  const retry = startupRetryURL('https://rivka.me/mitsimulator/?debug=1#map', 'high', true);
  const url = new URL(retry);
  assert.equal(url.searchParams.get('debug'), '1');
  assert.equal(url.searchParams.get('safe-graphics'), '1');
  assert.equal(url.hash, '#map');
  assert.equal(startupRetryURL(retry, 'high', true), null);
});

test('first-frame error message also permits conservative retry', () => {
  assert.ok(startupRetryURL('https://rivka.me/mitsimulator/', 'medium', false, new Error('WebGL context lost while preparing the first frame')));
});

test('unrelated startup errors and failed low-quality startup do not retry', () => {
  const url = 'https://rivka.me/mitsimulator/';
  assert.equal(startupRetryURL(url, 'high', false, new Error('Map parse failed')), null);
  assert.equal(startupRetryURL(url, 'low', true), null);
});

test('explicit graphics choice removes only retry flag and keeps other URL state', () => {
  const url = 'https://rivka.me/mitsimulator/?debug=1&safe-graphics=1#map';
  assert.equal(clearStartupRetryURL(url), 'https://rivka.me/mitsimulator/?debug=1#map');
  assert.equal(clearStartupRetryURL('https://rivka.me/mitsimulator/?debug=1#map'), null);
});
