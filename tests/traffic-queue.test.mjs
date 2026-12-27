import test from 'node:test';
import assert from 'node:assert/strict';
import { forwardGap, safeTravel, entryClear } from '../js/traffic-queue.mjs';

test('following distance uses both vehicle lengths and lane direction', () => {
  const bus = { t: 30, dir: 1, len: 12 };
  const car = { t: 45, len: 4 };
  assert.equal(forwardGap(bus, [bus, car, { t: 8, len: 5 }]), 7);
  bus.dir = -1;
  assert.equal(forwardGap(bus, [bus, car, { t: 8, len: 4 }]), 14);
  assert.equal(forwardGap(bus,[bus]), Infinity);
  assert.equal(forwardGap(bus,[bus,{ t:30,len:4 }]), -8);
});
test('advance cannot overshoot the bumper gap on a long frame', () => {
  assert.equal(safeTravel(14, 7), 5);
  assert.equal(safeTravel(1, 7), 1);
  assert.equal(safeTravel(6, Infinity), 6);
  assert.equal(safeTravel(2, 0), 0);
  const follower = { t: 0, dir: 1, len: 4 }, stoppedBus = {t:22,len:12};
  for (let i=0;i<50;i++) follower.t += safeTravel(12,forwardGap(follower,[follower,stoppedBus]));
  assert.equal(follower.t,12);
  assert.equal(forwardGap(follower,[stoppedBus]),2);
});
test('outgoing lane insertion accounts for direction and full vehicle length', () => {
  const car={len:4}, bus={len:12};
  assert.equal(entryClear(bus,[{t:9,len:4}],100,0),false);
  assert.equal(entryClear(bus,[{t:11,len:4}],100,0),true);
  assert.equal(entryClear(bus,[{t:91,len:4}],100,1),false);
  assert.equal(entryClear(bus,[{t:89,len:4}],100,1),true);
  assert.equal(entryClear(car,[],100,1),true);
  assert.equal(entryClear(car,[car],100,0),true);
});
