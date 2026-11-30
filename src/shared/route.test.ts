import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeLit } from './light.ts';
import { planRoute, whyBlocked } from './route.ts';
import type { RunCtx } from './run.ts';
import { replayPath } from './run.ts';
import { flatWorld } from './test-helpers.ts';
import type { PlantRecord, Terrain, TileKey, ZoneKey } from './types.ts';

const ctx = (overrides: Partial<RunCtx> = {}, terrain: Array<[number, number, Terrain]> = []): RunCtx => ({
  world: flatWorld(terrain),
  lit: computeLit([]),
  unlocked: new Set<ZoneKey>(['0,0']),
  bridges: new Set<TileKey>(),
  seeds: [],
  ...overrides,
});

const plant = (x: number, y: number, radius: number): PlantRecord => ({
  x,
  y,
  plant: 'glowsprout',
  username: 'a',
  night: 1,
  radius,
  plantedAt: 0,
});

test('a route to the current tile is empty', () => {
  assert.deepEqual(planRoute(ctx(), { x: 2, y: 2 }, { x: 2, y: 2 }), []);
});

test('an open route takes the shortest number of steps and ends on the target', () => {
  const c = ctx();
  const route = planRoute(c, { x: 0, y: 0 }, { x: 4, y: -2 });
  assert.ok(route);
  assert.equal(route.length, 6);
  const replay = replayPath(c, 99, route);
  assert.ok(replay.ok);
  if (replay.ok) assert.deepEqual(replay.state.pos, { x: 4, y: -2 });
});

test('a route walks around water', () => {
  const water: Array<[number, number, Terrain]> = [
    [3, -1, 'water'],
    [3, 0, 'water'],
    [3, 1, 'water'],
  ];
  const c = ctx({}, water);
  const route = planRoute(c, { x: 2, y: 0 }, { x: 4, y: 0 });
  assert.ok(route);
  assert.equal(route.length, 6);
  const replay = replayPath({ ...c }, 99, route);
  assert.ok(replay.ok);
});

test('a route prefers a short detour through the light over a dark shortcut', () => {
  // A lit corridor up, across and down; the straight line runs through the dark.
  const corridor: TileKey[] = [
    '0,0', '0,-1', '0,-2', '0,-3', '1,-3', '2,-3', '3,-3', '4,-3', '4,-2', '4,-1', '4,0',
  ];
  const c = ctx({ lit: new Set(corridor) });
  const route = planRoute(c, { x: 0, y: 0 }, { x: 4, y: 0 });
  assert.ok(route);
  const replay = replayPath(c, 99, route);
  assert.ok(replay.ok);
  if (replay.ok) assert.equal(99 - replay.state.oil, 0);
});

test('a route through lit tiles uses the light the garden actually casts', () => {
  const c = ctx({ lit: computeLit([plant(3, 0, 1)]) });
  const route = planRoute(c, { x: 0, y: 0 }, { x: 3, y: 0 });
  assert.deepEqual(route, ['e', 'e', 'e']);
});

test('there is no route onto a rock, into a locked zone or off the world', () => {
  const c = ctx({}, [[2, 0, 'rock']]);
  assert.equal(planRoute(c, { x: 0, y: 0 }, { x: 2, y: 0 }), null);
  assert.equal(planRoute(c, { x: 0, y: 0 }, { x: 8, y: 0 }), null);
  assert.equal(planRoute(c, { x: 0, y: 0 }, { x: 99, y: 0 }), null);
});

test('there is no route to a tile walled off from the explorer', () => {
  const wall: Array<[number, number, Terrain]> = [
    [4, -1, 'rock'],
    [5, -1, 'rock'],
    [4, 0, 'rock'],
    [4, 1, 'rock'],
    [5, 1, 'rock'],
  ];
  assert.equal(planRoute(ctx({}, wall), { x: 0, y: 0 }, { x: 5, y: 0 }), null);
});

test('whyBlocked names what stands in the way', () => {
  const c = ctx({ bridges: new Set<TileKey>(['3,1']) }, [
    [2, 0, 'rock'],
    [0, 2, 'tree'],
    [3, 0, 'water'],
    [3, 1, 'water'],
  ]);
  assert.equal(whyBlocked(c, 2, 0), 'rock');
  assert.equal(whyBlocked(c, 0, 2), 'tree');
  assert.equal(whyBlocked(c, 3, 0), 'water');
  assert.equal(whyBlocked(c, 3, 1), null);
  assert.equal(whyBlocked(c, 6, 0), 'locked');
  assert.equal(whyBlocked(c, 99, 0), 'edge');
  assert.equal(whyBlocked(c, 1, 2), null);
});
