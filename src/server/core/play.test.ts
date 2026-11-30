import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PLANTS } from '../../shared/config.ts';
import { flatWorld } from '../../shared/test-helpers.ts';
import type { Dir, SeedSpawn, Tile } from '../../shared/types.ts';
import { zoneOf } from '../../shared/world.ts';
import type { Deps, PostPort } from './deps.ts';
import { createMemoryStore } from './memoryStore.ts';
import {
  finishRun,
  getNightView,
  getStats,
  plantSeed,
  startRun,
  submitPath,
} from './play.ts';
import type { PlayUser } from './play.ts';
import {
  addContribution,
  claimTile,
  loadGifts,
  loadStats,
  topContributors,
} from './repo.ts';
import { advanceNight, startSeason, triggerFinale } from './season.ts';

const ana: PlayUser = { userId: 't2_ana', username: 'ana' };
const bo: PlayUser = { userId: 't2_bo', username: 'bo' };

const posts: PostPort = {
  createNightPost: async () => 't3_post',
  comment: async () => {},
  setFlair: async () => {},
};

const setup = async (): Promise<{ deps: Deps; seeds: SeedSpawn[] }> => {
  const deps: Deps = {
    store: createMemoryStore(),
    posts,
    now: () => 1_800_000_000_000,
    world: () => flatWorld(),
  };
  const { night } = await startSeason(deps);
  return { deps, seeds: night.seeds };
};

const pathBetween = (from: Tile, to: Tile): Dir[] => {
  const path: Dir[] = [];
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  for (let i = 0; i < Math.abs(dx); i++) path.push(dx > 0 ? 'e' : 'w');
  for (let i = 0; i < Math.abs(dy); i++) path.push(dy > 0 ? 's' : 'n');
  return path;
};
const origin = { x: 0, y: 0 };
const firstCommon = (seeds: SeedSpawn[]): SeedSpawn => {
  const s = seeds.find((x) => PLANTS[x.plant].gift === null);
  if (!s) throw new Error('no common seed');
  return s;
};

test('anonymous visitors can view the night but must log in to play', async () => {
  const { deps } = await setup();
  const view = await getNightView(deps, null);
  assert.ok(view.ok);
  if (view.ok) assert.equal(view.value.me, null);
  assert.deepEqual(await startRun(deps, null), { ok: false, error: 'login' });
});

test('startRun is idempotent and counts the player once', async () => {
  const { deps } = await setup();
  const a = await startRun(deps, ana);
  const b = await startRun(deps, ana);
  assert.ok(a.ok && b.ok);
  if (a.ok && b.ok) assert.deepEqual(a.value, b.value);
  assert.equal((await loadStats(deps.store, 1, 1)).players, 1);
});

test('a valid path over a seed moves the run to planting', async () => {
  const { deps, seeds } = await setup();
  const seed = firstCommon(seeds);
  await startRun(deps, ana);
  const r = await submitPath(deps, ana, pathBetween(origin, seed));
  assert.ok(r.ok);
  if (r.ok) {
    assert.equal(r.value.run.status, 'planting');
    assert.ok(r.value.run.inventory.some((s) => s.id === seed.id));
  }
});

test('a path into a locked zone is rejected, and a second submit is out of phase', async () => {
  const { deps } = await setup();
  await startRun(deps, ana);
  const bad = await submitPath(deps, ana, ['e', 'e', 'e', 'e', 'e', 'e']);
  assert.deepEqual(bad, { ok: false, error: 'invalidPath' });
  assert.ok((await submitPath(deps, ana, [])).ok);
  assert.deepEqual(await submitPath(deps, ana, []), {
    ok: false,
    error: 'wrongPhase',
  });
});

test('coming home without seeds ends the night and still counts the streak', async () => {
  const { deps } = await setup();
  await startRun(deps, ana);
  const r = await submitPath(deps, ana, []);
  assert.ok(r.ok);
  if (r.ok) assert.equal(r.value.run.status, 'done');
  const view = await getNightView(deps, ana);
  assert.ok(view.ok);
  if (view.ok) assert.equal(view.value.me?.streak?.current, 1);
});

test('planting on a lit free tile adds light and a leaderboard entry', async () => {
  const { deps, seeds } = await setup();
  const seed = firstCommon(seeds);
  await startRun(deps, ana);
  await submitPath(deps, ana, pathBetween(origin, seed));
  const r = await plantSeed(deps, ana, { seedId: seed.id, x: 2, y: 0 });
  assert.ok(r.ok);
  if (r.ok) {
    assert.ok(
      r.value.garden.some((p) => p.x === 2 && p.y === 0 && p.username === 'ana')
    );
    assert.ok(r.value.run.lightAdded > 0);
  }
  const top = await topContributors(deps.store, 1, 10);
  assert.equal(top[0]?.username, 'ana');
});

test('a second gardener on the same tile gets a conflict and keeps the seed', async () => {
  const { deps, seeds } = await setup();
  const seed = firstCommon(seeds);
  for (const u of [ana, bo]) {
    await startRun(deps, u);
    await submitPath(deps, u, pathBetween(origin, seed));
  }
  assert.ok((await plantSeed(deps, ana, { seedId: seed.id, x: 2, y: 0 })).ok);
  const clash = await plantSeed(deps, bo, { seedId: seed.id, x: 2, y: 0 });
  assert.equal(clash.ok, false);
  if (!clash.ok) {
    assert.equal(clash.error, 'conflict');
    assert.ok(clash.garden?.some((p) => p.username === 'ana'));
  }
  const view = await getNightView(deps, bo);
  assert.ok(view.ok);
  if (view.ok)
    assert.ok(view.value.me?.run?.inventory.some((s) => s.id === seed.id));
});

test('planting in the dark is refused with a reason', async () => {
  const { deps, seeds } = await setup();
  const seed = firstCommon(seeds);
  await startRun(deps, ana);
  await submitPath(deps, ana, pathBetween(origin, seed));
  assert.deepEqual(
    await plantSeed(deps, ana, { seedId: seed.id, x: 5, y: 5 }),
    {
      ok: false,
      error: 'cannotPlant',
      reason: 'dark',
    }
  );
});

test('a planted gift is counted on the night of the run', async () => {
  const { deps, seeds } = await setup();
  const gift = seeds.find((s) => PLANTS[s.plant].gift !== null);
  assert.ok(gift);
  if (!gift) return;
  const kind = PLANTS[gift.plant].gift;
  await startRun(deps, ana);
  await submitPath(deps, ana, pathBetween(origin, gift));
  assert.ok((await plantSeed(deps, ana, { seedId: gift.id, x: 2, y: 0 })).ok);
  const gifts = await loadGifts(deps.store, 1, 1);
  if (kind) assert.equal(gifts[kind].count, 1);
});

test('a night that ends mid-run still accepts the path against the run night', async () => {
  const { deps, seeds } = await setup();
  const seed = firstCommon(seeds);
  await startRun(deps, ana);
  await advanceNight(deps);
  const r = await submitPath(deps, ana, pathBetween(origin, seed));
  assert.ok(r.ok);
  if (r.ok) assert.equal(r.value.run.night, 1);
  const view = await getNightView(deps, ana);
  assert.ok(view.ok);
  if (view.ok) assert.equal(view.value.runNight?.night, 1);
});

test('finishing early discards the remaining seeds and returns the result card', async () => {
  const { deps, seeds } = await setup();
  const seed = firstCommon(seeds);
  await startRun(deps, ana);
  await submitPath(deps, ana, pathBetween(origin, seed));
  const r = await finishRun(deps, ana);
  assert.ok(r.ok);
  if (r.ok) {
    assert.equal(r.value.collected, 1);
    assert.equal(r.value.streak.current, 1);
  }
  const view = await getNightView(deps, ana);
  assert.ok(view.ok);
  if (view.ok) {
    assert.equal(view.value.me?.run?.status, 'done');
    assert.equal(view.value.me?.run?.inventory.length, 0);
  }
});

test('no new runs once the season is in its finale', async () => {
  const { deps } = await setup();
  await triggerFinale(deps);
  assert.deepEqual(await startRun(deps, ana), { ok: false, error: 'finale' });
});

const clockSetup = async () => {
  const clock = { t: 1_800_000_000_000 }; // 08:00 UTC
  const deps: Deps = {
    store: createMemoryStore(),
    posts,
    now: () => clock.t,
    world: () => flatWorld(),
  };
  const { night } = await startSeason(deps);
  return { deps, clock, seeds: night.seeds };
};
const HOUR = 3_600_000;

test('reopening the result card on a later UTC day does not grow the streak', async () => {
  const { deps, clock } = await clockSetup();
  await startRun(deps, ana);
  await submitPath(deps, ana, []);
  clock.t += 17 * HOUR; // 01:00 UTC next day, still the same night
  const r = await finishRun(deps, ana);
  assert.ok(r.ok);
  if (r.ok) assert.equal(r.value.streak.current, 1);
});

test('the streak follows consecutive nights, not calendar days', async () => {
  const { deps, clock } = await clockSetup();
  await startRun(deps, ana);
  await submitPath(deps, ana, []);
  clock.t += 4 * HOUR; // 12:00 UTC tick
  await advanceNight(deps);
  clock.t += 36 * HOUR; // 00:00 UTC two calendar days after the first play
  await startRun(deps, ana);
  const r = await submitPath(deps, ana, []);
  assert.ok(r.ok);
  if (r.ok) assert.equal(r.value.result?.streak.current, 2);
});

test('coming home empty after the night changed still returns the result card', async () => {
  const { deps } = await setup();
  await startRun(deps, ana);
  await advanceNight(deps);
  const r = await submitPath(deps, ana, []);
  assert.ok(r.ok);
  if (r.ok) {
    assert.equal(r.value.run.status, 'done');
    assert.equal(r.value.result?.streak.current, 1);
  }
});

test('one seed cannot be planted twice by concurrent requests', async () => {
  const { deps, seeds } = await setup();
  const seed = firstCommon(seeds);
  await startRun(deps, ana);
  await submitPath(deps, ana, pathBetween(origin, seed));
  const results = await Promise.all([
    plantSeed(deps, ana, { seedId: seed.id, x: 2, y: 0 }),
    plantSeed(deps, ana, { seedId: seed.id, x: 0, y: 2 }),
  ]);
  assert.equal(results.filter((r) => r.ok).length, 1);
});

const playOneSeed = async (
  deps: Deps,
  user: PlayUser,
  seed: SeedSpawn,
  at: Tile
) => {
  await startRun(deps, user);
  await submitPath(deps, user, pathBetween(origin, seed));
  return plantSeed(deps, user, { seedId: seed.id, x: at.x, y: at.y });
};

test("a finished night shows in the player's season and all-time stats", async () => {
  const { deps, seeds } = await setup();
  const r = await playOneSeed(deps, ana, firstCommon(seeds), { x: 2, y: 0 });
  assert.ok(r.ok);
  const light = r.ok ? r.value.run.lightAdded : 0;
  const stats = await getStats(deps, ana);
  assert.ok(stats.ok);
  if (!stats.ok) return;
  const me = stats.value.me;
  assert.deepEqual(me?.season, {
    nights: 1,
    seeds: 1,
    plants: 1,
    light,
    gifts: 0,
  });
  assert.deepEqual(me?.allTime, {
    nights: 1,
    seeds: 1,
    plants: 1,
    light,
    gifts: 0,
    seasons: 1,
  });
  assert.equal(me?.rank, 1);
  assert.equal(me?.streak?.current, 1);
  assert.equal(stats.value.seasonId, 1);
});

test('a planted gift counts as a gift given', async () => {
  const { deps, seeds } = await setup();
  const gift = seeds.find((s) => PLANTS[s.plant].gift !== null);
  assert.ok(gift);
  if (!gift) return;
  await playOneSeed(deps, ana, gift, { x: 2, y: 0 });
  // the walk may have picked up more seeds; the night counts once it ends
  const before = await getStats(deps, ana);
  if (before.ok) assert.equal(before.value.me?.season.nights, 0);
  assert.ok((await finishRun(deps, ana)).ok);
  const stats = await getStats(deps, ana);
  if (stats.ok) assert.equal(stats.value.me?.season.gifts, 1);
});

test('a new season starts fresh stats but keeps the all-time record', async () => {
  const { deps, seeds } = await setup();
  await playOneSeed(deps, ana, firstCommon(seeds), { x: 2, y: 0 });
  await startSeason(deps);
  const before = await getStats(deps, ana);
  assert.ok(before.ok);
  if (before.ok) {
    assert.equal(before.value.me?.season.nights, 0);
    assert.equal(before.value.me?.rank, null);
    assert.equal(before.value.me?.allTime.nights, 1);
  }
  await startRun(deps, ana);
  await submitPath(deps, ana, []);
  const after = await getStats(deps, ana);
  if (after.ok) {
    assert.equal(after.value.me?.season.nights, 1);
    assert.equal(after.value.me?.allTime.nights, 2);
    assert.equal(after.value.me?.allTime.seasons, 2);
  }
});

test('the keepers are ranked by the light they added, and visitors see them too', async () => {
  const { deps, seeds } = await setup();
  const seed = firstCommon(seeds);
  await playOneSeed(deps, ana, seed, { x: 2, y: 0 });
  await playOneSeed(deps, bo, seed, { x: 1, y: 2 });
  const visitor = await getStats(deps, null);
  assert.ok(visitor.ok);
  if (!visitor.ok) return;
  assert.equal(visitor.value.me, null);
  assert.deepEqual(
    visitor.value.keepers.map((k) => [k.rank, k.username]),
    [
      [1, 'ana'],
      [2, 'bo'],
    ]
  );
  assert.equal(visitor.value.keeperCount, 2);
  const mine = await getStats(deps, bo);
  if (mine.ok) assert.equal(mine.value.me?.rank, 2);
});

test('only the top ten keepers are listed, but everyone keeps their rank', async () => {
  const { deps } = await setup();
  for (let i = 0; i < 12; i++)
    await addContribution(deps.store, 1, `k${i}`, 100 - i);
  const stats = await getStats(deps, { userId: 't2_k11', username: 'k11' });
  assert.ok(stats.ok);
  if (!stats.ok) return;
  assert.equal(stats.value.keepers.length, 10);
  assert.equal(stats.value.keeperCount, 12);
  assert.equal(stats.value.me?.rank, 12);
});

test('explorers can walk into land that is waking and plant there', async () => {
  const { deps } = await setup();
  // bo's fern at (5, 0) lights the edge of the closed zone to the east
  await claimTile(deps.store, 1, {
    x: 5,
    y: 0,
    plant: 'lumenFern',
    username: 'bo',
    night: 1,
    radius: 2,
    plantedAt: 0,
  });
  const { night } = await advanceNight(deps);
  const seed = night.seeds
    .filter((s) => zoneOf(s.x, s.y) === '1,0' && PLANTS[s.plant].gift === null)
    .sort(
      (a, b) => Math.abs(a.x) + Math.abs(a.y) - (Math.abs(b.x) + Math.abs(b.y))
    )[0];
  assert.ok(seed);
  if (!seed) return;
  await startRun(deps, ana);
  const walked = await submitPath(deps, ana, pathBetween(origin, seed));
  assert.ok(walked.ok);
  // (7, 0) is lit by bo's fern, in land that is still waking
  const r = await plantSeed(deps, ana, { seedId: seed.id, x: 7, y: 0 });
  assert.ok(r.ok);
});
