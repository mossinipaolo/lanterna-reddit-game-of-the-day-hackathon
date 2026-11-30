import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEMO_GARDENER } from '../../shared/config.ts';
import { canPlant } from '../../shared/garden.ts';
import { computeLit, heartProgress } from '../../shared/light.ts';
import { hashSeed } from '../../shared/rng.ts';
import { flatWorld } from '../../shared/test-helpers.ts';
import type { PlantRecord, TileKey, World } from '../../shared/types.ts';
import { generateWorld, tileKey } from '../../shared/world.ts';
import { DEMO_HEART_CAP, seedDemoGarden } from './demo.ts';
import type { Deps } from './deps.ts';
import { createMemoryStore } from './memoryStore.ts';
import { loadGarden, loadNight, loadSeason } from './repo.ts';
import { startSeason } from './season.ts';

test('seedDemoGarden grows an honest demo garden over several nights', async () => {
  const world = flatWorld();
  const deps: Deps = {
    store: createMemoryStore(),
    posts: {
      createNightPost: async () => 't3_demo',
      comment: async () => {},
      setFlair: async () => {},
    },
    now: () => 1_800_000_000_000,
    world: () => world,
  };
  await startSeason(deps);

  const { planted } = await seedDemoGarden(deps, {
    nights: 3,
    plantsPerNight: 5,
  });

  assert.equal(planted, 15);
  assert.equal((await loadSeason(deps.store))?.night, 4);
  const garden = await loadGarden(deps.store, 1);
  assert.equal(garden.length, 15);
  assert.ok(garden.every((p) => p.username === DEMO_GARDENER));

  const before: PlantRecord[] = [];
  for (const p of garden) {
    const night = await loadNight(deps.store, 1, p.night);
    assert.ok(night);
    if (!night) return;
    const check = canPlant({
      world,
      lit: computeLit(before),
      occupied: new Set<TileKey>(before.map((b) => tileKey(b.x, b.y))),
      unlocked: new Set(night.unlockedZones),
      x: p.x,
      y: p.y,
    });
    assert.deepEqual(check, { ok: true }, `plant at ${p.x},${p.y}`);
    before.push(p);
  }
});

const demoDeps = (world: World): Deps => ({
  store: createMemoryStore(),
  posts: {
    createNightPost: async () => 't3_demo',
    comment: async () => {},
    setFlair: async () => {},
  },
  now: () => 1_800_000_000_000,
  world: () => world,
});

for (const [name, world] of [
  ['an open world', flatWorld()],
  [
    'a generated world',
    generateWorld(hashSeed('season', 1, 1_800_000_000_000)),
  ],
] as const) {
  test(`the demo garden leaves the heart for players to reach, in ${name}`, async () => {
    const deps = demoDeps(world);
    await startSeason(deps);
    await seedDemoGarden(deps, { nights: 5, plantsPerNight: 12 });
    const season = await loadSeason(deps.store);
    assert.equal(season?.heartLit, false);
    const lit = computeLit(await loadGarden(deps.store, 1));
    const progress = heartProgress(world, lit);
    assert.ok(progress <= DEMO_HEART_CAP, `heart progress ${progress}`);
  });
}

test('the demo garden spreads around the hearth instead of one straight line', async () => {
  const deps = demoDeps(flatWorld());
  await startSeason(deps);
  await seedDemoGarden(deps, { nights: 5, plantsPerNight: 12 });
  const garden = await loadGarden(deps.store, 1);
  // Plants on the side of the hearth away from the heart show the garden grew, not just marched.
  const behind = garden.filter((p) => p.x < 0).length;
  assert.ok(behind >= 8, `${behind} plants behind the hearth`);
});
