import test from 'node:test';
import assert from 'node:assert/strict';
import { armTrack, coinTrack, handAt, LAND, pig, RELEASE, slot } from '../src/features/contributions/coinToss.model.ts';

test('coin toss timeline only moves forward and loops without a jump', () => {
  for (const { time, ...values } of [coinTrack(), armTrack()]) {
    assert.equal(time[0], 0);
    assert.equal(time.at(-1), 1);
    assert.ok(time.every((value, index) => index === 0 || value > time[index - 1]));
    for (const list of Object.values(values)) {
      assert.equal(list.length, time.length);
      assert.ok(Math.abs(list[0] - list.at(-1)) < 1e-9);
    }
  }
});
test('coin leaves the hand, flies over the pig and ends inside the slot', () => {
  const { time, x, y } = coinTrack();
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} khác ${b}`);
  const release = time.findIndex((value) => Math.abs(value - RELEASE) < 1e-9);
  near(x[release], handAt(RELEASE).x);
  near(y[release], handAt(RELEASE).y);
  const land = time.findIndex((value) => Math.abs(value - LAND) < 1e-9);
  near(x[land], slot.x);
  near(y[land], slot.y);
  assert.ok(Math.min(...y.slice(release, land)) < pig.top);
});
