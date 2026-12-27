import test from 'node:test';
import assert from 'node:assert/strict';
import { createDialoguePicker } from '../js/dialogue.mjs';

test('conversation avoids repeated lines for a speaker and across speakers', () => {
  const pick = createDialoguePicker(['One','Two','Three','Four'], () => .9);
  const a = {}, b = {};
  assert.equal(pick(a), 'Four');
  assert.equal(pick(a), 'Three');
  assert.equal(pick(b), 'Two');
  assert.notEqual(pick(a), 'Two');
});
test('indoor and activity conversation is context specific', () => {
  const pick = createDialoguePicker(['OUTDOOR'], () => .9);
  const a = {};
  assert.match(pick(a, {inside:true}), /classes/);
  assert.match(pick(a, {inside:true, activity:true}), /challenge/);
});
test('jogging, seated and precipitation choose appropriate lines without repeats', () => {
  const pick = createDialoguePicker(['GENERAL'], () => 0);
  const a = {};
  assert.match(pick(a, {jog:true}), /run/);
  assert.match(pick(a, {seated:true}), /break/);
  assert.match(pick(a, {weather:'Rain'}), /umbrella/);
  assert.match(pick(a, {weather:'Snow'}), /snow/);
  assert.notEqual(pick(a, {weather:'Snow'}), 'Campus looks a little quieter with snow on the ground.');
});
test('food invitation occurs only when outdoors and not active', () => {
  const pick = createDialoguePicker(['GENERAL'], () => 0);
  const a = {};
  assert.match(pick(a), /Free food/);
  assert.equal(pick(a), 'GENERAL');
  assert.doesNotMatch(pick(a, {inside:true}), /Free food/);
  assert.doesNotMatch(pick(a, {activity:true}), /Free food/);
});
