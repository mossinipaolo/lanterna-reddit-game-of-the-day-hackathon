import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PLANTS } from './config.ts';
import { computeLit } from './light.ts';
import {
  explorableZones,
  generateNightSeeds,
  giftStrength,
  pickBridges,
  pickRevealed,
  reachableTiles,
} from './night.ts';
import { createRng } from './rng.ts';
import { flatWorld } from './test-helpers.ts';
import type { SeedSpawn, Terrain, TileKey, ZoneKey } from './types.ts';

const unlocked = new Set<ZoneKey>(['0,0']);
const noBridges = new Set<TileKey>();

const seedsFor = (rngSeed: number): SeedSpawn[] => {
  const world = flatWorld();
  return generateNightSeeds({
    world,
    lit: computeLit([]),
    unlocked,
    reachable: reachableTiles(world, unlocked, noBridges),
    night: 1,
    rng: createRng(rngSeed),
  });
};

test('each unlocked zone gets 5 common and 1 uncommon seed, plus 2 rare per night', () => {
  const seeds = seedsFor(1);
  assert.equal(seeds.length, 8);
  assert.equal(seeds.filter((s) => PLANTS[s.plant].gift !== null).length, 2);
  assert.equal(seeds.filter((s) => s.plant === 'beaconBloom').length, 1);
});

test('seeds never spawn in the light or on the hearth', () => {
  const lit = computeLit([]);
  for (const s of seedsFor(2)) {
    assert.ok(!lit.has(`${s.x},${s.y}`));
    assert.ok(Math.max(Math.abs(s.x), Math.abs(s.y)) > 1);
  }
});

test('seed ids are unique and seeds never share a tile', () => {
  const seeds = seedsFor(3);
  assert.equal(new Set(seeds.map((s) => s.id)).size, seeds.length);
  assert.equal(new Set(seeds.map((s) => `${s.x},${s.y}`)).size, seeds.length);
});

test('seed generation is deterministic for the same rng seed', () => {
  assert.deepEqual(seedsFor(4), seedsFor(4));
});

const wall: Array<[number, number, Terrain]> = Array.from({ length: 12 }, (_, i) => [
  3,
  i - 6,
  'water',
]);

test('reachableTiles stops at water', () => {
  const world = flatWorld(wall);
  assert.ok(!reachableTiles(world, unlocked, noBridges).has('4,0'));
});

test('pickBridges lays water-only bridges that open new ground', () => {
  const world = flatWorld(wall);
  const reachable = reachableTiles(world, unlocked, noBridges);
  const bridges = pickBridges({ world, unlocked, reachable, count: 1, rng: createRng(1) });
  assert.ok(bridges.length > 0);
  for (const key of bridges) {
    const [x = 0, y = 0] = key.split(',').map(Number);
    assert.equal(world.terrain[(y + 42) * 84 + (x + 42)], 'water');
  }
  assert.ok(reachableTiles(world, unlocked, new Set(bridges)).has('4,0'));
});

test('giftStrength follows the tables', () => {
  const cases: Array<['oil' | 'reveal' | 'bridge', number, number]> = [
    ['oil', 0, 0], ['oil', 1, 2], ['oil', 4, 2], ['oil', 5, 3],
    ['oil', 19, 3], ['oil', 20, 4],
    ['reveal', 0, 0], ['reveal', 1, 1], ['reveal', 9, 1], ['reveal', 10, 2],
    ['bridge', 0, 0], ['bridge', 1, 1], ['bridge', 9, 1], ['bridge', 10, 2],
  ];
  for (const [kind, count, expected] of cases) {
    assert.equal(giftStrength(kind, count), expected, `${kind} ${count}`);
  }
});

test('pickRevealed prefers rare seeds', () => {
  const seeds: SeedSpawn[] = [
    { id: 'a', x: 5, y: 5, plant: 'glowsprout' },
    { id: 'b', x: 5, y: 4, plant: 'moonEye' },
    { id: 'c', x: 5, y: 3, plant: 'lumenFern' },
    { id: 'd', x: 5, y: 2, plant: 'oilberry' },
  ];
  const [revealed] = pickRevealed(seeds, 1, createRng(1));
  assert.ok(revealed === 'b' || revealed === 'd');
});

test('explorers may walk in open land and in land that is waking', () => {
  assert.deepEqual(
    [
      ...explorableZones({
        unlockedZones: ['0,0'],
        waking: [{ zone: '1,0', opensOn: 6 }],
      }),
    ].sort(),
    ['0,0', '1,0']
  );
  // nights saved before land woke slowly have no waking list
  assert.deepEqual([...explorableZones({ unlockedZones: ['0,0'] })], ['0,0']);
});
