import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeLit } from './light.ts';
import { initialRunState, replayPath, step } from './run.ts';
import type { RunCtx, RunState } from './run.ts';
import { flatWorld } from './test-helpers.ts';
import type { Dir, SeedSpawn, TileKey, ZoneKey } from './types.ts';

const seed: SeedSpawn = { id: '1-0', x: 4, y: 0, plant: 'glowsprout' };
const ctx = (overrides: Partial<RunCtx> = {}): RunCtx => ({
  world: flatWorld([[3, 1, 'water']]),
  lit: computeLit([]),
  unlocked: new Set<ZoneKey>(['0,0']),
  bridges: new Set<TileKey>(),
  seeds: [seed],
  ...overrides,
});
const at = (x: number, y: number, oil: number): RunState => ({
  pos: { x, y },
  oil,
  collected: [],
  steps: 0,
});

test('steps inside the garden light cost no oil', () => {
  const r = step(ctx(), initialRunState(10), 'e');
  assert.ok(r.ok);
  if (r.ok) assert.equal(r.state.oil, 10);
});

test('steps into the dark cost one oil each', () => {
  const r = replayPath(ctx(), 10, ['e', 'e', 'e']);
  assert.ok(r.ok);
  if (r.ok) assert.equal(r.state.oil, 9);
});

test('water blocks the way unless a bridge crosses it', () => {
  assert.deepEqual(step(ctx(), at(2, 1, 5), 'e'), {
    ok: false,
    reason: 'blocked',
  });
  const bridged = step(ctx({ bridges: new Set<TileKey>(['3,1']) }), at(2, 1, 5), 'e');
  assert.ok(bridged.ok);
});

test('locked zones block the way', () => {
  assert.deepEqual(step(ctx(), at(5, 0, 5), 'e'), {
    ok: false,
    reason: 'blocked',
  });
});

test('with no oil you cannot step into the dark but can walk in the light', () => {
  assert.deepEqual(step(ctx(), at(2, 0, 0), 'e'), { ok: false, reason: 'noOil' });
  assert.ok(step(ctx(), at(1, 0, 0), 'e').ok);
});

test('a seed is picked up once even when walked over twice', () => {
  const c = ctx();
  let state = at(3, 0, 5);
  const first = step(c, state, 'e');
  assert.ok(first.ok);
  if (!first.ok) return;
  assert.deepEqual(first.picked, seed);
  state = first.state;
  const back = step(c, state, 'w');
  assert.ok(back.ok);
  if (!back.ok) return;
  const again = step(c, back.state, 'e');
  assert.ok(again.ok);
  if (!again.ok) return;
  assert.equal(again.picked, null);
  assert.equal(again.state.collected.length, 1);
});

test('replayPath rejects paths longer than the step limit', () => {
  const path: Dir[] = Array.from({ length: 301 }, (_, i) => (i % 2 === 0 ? 'e' : 'w'));
  const r = replayPath(ctx(), 10, path);
  assert.equal(r.ok, false);
  if (!r.ok) assert.equal(r.reason, 'tooLong');
});

test('a path valid under less light stays valid under more light, with at least as much oil', () => {
  const path: Dir[] = ['e', 'e', 'e', 'e', 's', 's'];
  const before = replayPath(ctx(), 10, path);
  const after = replayPath(ctx({ lit: computeLit([{ x: 4, y: 0, radius: 2 }]) }), 10, path);
  assert.ok(before.ok && after.ok);
  if (before.ok && after.ok) {
    assert.ok(after.state.oil >= before.state.oil);
    assert.deepEqual(after.collected, before.collected);
  }
});
