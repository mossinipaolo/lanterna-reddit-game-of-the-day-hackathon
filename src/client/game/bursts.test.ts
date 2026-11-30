import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BURST_MS, addBurst } from './bursts.ts';
import type { Burst } from './bursts.ts';

const burst = (at: number): Burst => ({
  x: 0,
  y: 0,
  rarity: 'common',
  kind: 'pickup',
  radius: 1,
  at,
});

test('a new burst joins the ones still playing', () => {
  const list = addBurst([burst(0)], burst(100));
  assert.deepEqual(
    list.map((b) => b.at),
    [0, 100]
  );
});

test('bursts that have finished are dropped when a new one starts', () => {
  const list = addBurst([burst(0), burst(500)], burst(BURST_MS + 1));
  assert.deepEqual(
    list.map((b) => b.at),
    [500, BURST_MS + 1]
  );
});
