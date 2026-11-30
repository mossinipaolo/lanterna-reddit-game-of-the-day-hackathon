import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canPlant, lightGain, plantRadius } from './garden.ts';
import { computeLit } from './light.ts';
import { flatWorld } from './test-helpers.ts';
import type { TileKey, ZoneKey } from './types.ts';

const world = flatWorld([[3, 0, 'water']]);
const unlocked = new Set<ZoneKey>(['0,0']);
const lit = computeLit([]);
const none = new Set<TileKey>();
const check = (
  x: number,
  y: number,
  opts: { lit?: Set<TileKey>; occupied?: Set<TileKey> } = {}
) =>
  canPlant({
    world,
    lit: opts.lit ?? lit,
    occupied: opts.occupied ?? none,
    unlocked,
    x,
    y,
  });

test('canPlant rejects tiles outside the world', () => {
  assert.deepEqual(check(100, 0), { ok: false, reason: 'outside' });
});

test('canPlant rejects tiles in locked zones', () => {
  assert.deepEqual(check(13, 0), { ok: false, reason: 'locked' });
});

test('canPlant rejects water and the hearth', () => {
  const litWater = new Set<TileKey>([...lit, '3,0']);
  assert.deepEqual(check(3, 0, { lit: litWater }), {
    ok: false,
    reason: 'notGrass',
  });
  assert.deepEqual(check(0, 0), { ok: false, reason: 'notGrass' });
});

test('canPlant rejects occupied tiles', () => {
  assert.deepEqual(check(2, 0, { occupied: new Set<TileKey>(['2,0']) }), {
    ok: false,
    reason: 'occupied',
  });
});

test('canPlant rejects dark tiles', () => {
  assert.deepEqual(check(5, 5), { ok: false, reason: 'dark' });
});

test('canPlant accepts a free lit grass tile', () => {
  assert.deepEqual(check(2, 0), { ok: true });
});

test('plantRadius adds the boost only to light plants', () => {
  assert.equal(plantRadius('oilberry', 2), 0);
  assert.equal(plantRadius('lumenFern', 1), 3);
});

test('lightGain counts newly lit tiles', () => {
  assert.ok(
    lightGain(computeLit([]), computeLit([{ x: 2, y: 0, radius: 1 }])) > 0
  );
});
