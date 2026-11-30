import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  HEART_MIN_PX,
  heartSize,
  lanternFlicker,
  pondCorners,
  showsGrassTufts,
} from './shapes.ts';

test('grass tufts are left out when the map is drawn too small to read them', () => {
  assert.equal(showsGrassTufts(7), false);
  assert.equal(showsGrassTufts(24), true);
});

const waterAt =
  (...wet: Array<[number, number]>) =>
  (dx: number, dy: number): boolean =>
    wet.some(([x, y]) => x === dx && y === dy);

test('a lone water tile rounds every corner into a small pond', () => {
  assert.deepEqual(pondCorners(waterAt()), [true, true, true, true]);
});

test('corners touching more water stay square so ponds join up', () => {
  // water to the right and below: only the top-left corner faces open land
  assert.deepEqual(pondCorners(waterAt([1, 0], [0, 1])), [
    true,
    false,
    false,
    false,
  ]);
  // a channel running left to right rounds nothing
  assert.deepEqual(pondCorners(waterAt([-1, 0], [1, 0])), [
    false,
    false,
    false,
    false,
  ]);
});

test('the heart keeps a readable size when the map is drawn small', () => {
  assert.equal(heartSize(40), 40 * 0.42);
  assert.equal(heartSize(4), HEART_MIN_PX);
});

test('the lantern flickers gently and never goes out', () => {
  for (let t = 0; t < 10_000; t += 37) {
    const f = lanternFlicker(t);
    assert.ok(f >= 0.8 && f <= 1, `flicker ${f} at ${t}`);
  }
  assert.notEqual(lanternFlicker(0), lanternFlicker(500));
});
