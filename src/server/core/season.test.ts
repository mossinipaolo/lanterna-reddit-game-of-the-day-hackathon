import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEMO_GARDENER } from '../../shared/config.ts';
import { wakeNightsFor } from '../../shared/light.ts';
import { flatWorld } from '../../shared/test-helpers.ts';
import type { NightState, PlantRecord, ZoneKey } from '../../shared/types.ts';
import { zoneOf } from '../../shared/world.ts';
import type { Deps, PostPort } from './deps.ts';
import { createMemoryStore } from './memoryStore.ts';
import {
  claimTile,
  incrStat,
  loadSeason,
  recordGift,
  loadNight,
  saveNight,
} from './repo.ts';
import { advanceNight, startSeason, triggerFinale } from './season.ts';

type Recorded = {
  posts: Array<{ title: string; postData: Record<string, unknown> }>;
  comments: Array<{ postId: string; text: string }>;
  flairs: Array<{ username: string; text: string }>;
};

const makeDeps = (): { deps: Deps; rec: Recorded } => {
  const rec: Recorded = { posts: [], comments: [], flairs: [] };
  const posts: PostPort = {
    createNightPost: async (input) => {
      rec.posts.push(input);
      return `t3_post${rec.posts.length}`;
    },
    comment: async (postId, text) => {
      rec.comments.push({ postId, text });
    },
    setFlair: async (username, text) => {
      rec.flairs.push({ username, text });
    },
  };
  return {
    deps: {
      store: createMemoryStore(),
      posts,
      now: () => 1_800_000_000_000,
      world: () => flatWorld(),
    },
    rec,
  };
};

const plant = (
  x: number,
  y: number,
  username: string,
  radius = 1
): PlantRecord => ({
  x,
  y,
  plant: 'glowsprout',
  username,
  night: 1,
  radius,
  plantedAt: 1,
});

test('startSeason opens night 1 with seeds and a post', async () => {
  const { deps, rec } = makeDeps();
  const { season, night } = await startSeason(deps);
  assert.equal(season.id, 1);
  assert.equal(night.night, 1);
  assert.ok(night.seeds.length > 0);
  assert.deepEqual(rec.posts[0], {
    title: 'Night 1 · Lanterna',
    postData: { night: 1, seasonId: 1 },
  });
  assert.equal(night.postId, 't3_post1');
});

test('advanceNight opens the next night with a post and a recap comment', async () => {
  const { deps, rec } = makeDeps();
  await startSeason(deps);
  await incrStat(deps.store, 1, 1, 'players', 3);
  const { season, night } = await advanceNight(deps);
  assert.equal(season.night, 2);
  assert.equal(night.night, 2);
  assert.equal(rec.posts.length, 2);
  assert.equal(rec.comments.length, 1);
  assert.equal(rec.comments[0]?.postId, 't3_post2');
  assert.ok(rec.comments[0]?.text.includes('3 gardeners'));
  assert.equal(season.lightBoost, 0);
});

test('an oil gift planted by six gardeners gives +3 oil and credits the first', async () => {
  const { deps } = makeDeps();
  await startSeason(deps);
  for (const u of ['ana', 'b', 'c', 'd', 'e', 'f'])
    await recordGift(deps.store, 1, 1, 'oil', u);
  const { night } = await advanceNight(deps);
  assert.equal(night.bonusOil, 3);
  assert.deepEqual(night.heroes, [
    { kind: 'oil', username: 'ana', others: 5, strength: 3 },
  ]);
});

test('light that spills into a locked zone opens it some nights later', async () => {
  const { deps } = makeDeps();
  await startSeason(deps);
  await claimTile(deps.store, 1, plant(5, 0, 'ana', 2));
  let { night } = await advanceNight(deps);
  assert.deepEqual(night.waking, [
    { zone: '1,0', opensOn: 1 + wakeNightsFor('1,0') },
  ]);
  assert.equal(night.recap?.zonesReached, 1);
  assert.equal(night.recap?.reachedOpensOn, 1 + wakeNightsFor('1,0'));
  while (night.night < 1 + wakeNightsFor('1,0')) {
    assert.ok(!night.unlockedZones.includes('1,0'));
    ({ night } = await advanceNight(deps));
  }
  assert.ok(night.unlockedZones.includes('1,0'));
  assert.deepEqual(night.waking, []);
  assert.equal(night.recap?.newZones, 1);
  assert.equal(night.recap?.zonesReached, 0);
});

test('a night saved before zones woke slowly still moves on', async () => {
  const { deps } = makeDeps();
  const { night } = await startSeason(deps);
  const legacy: NightState = { ...night };
  delete legacy.waking;
  await saveNight(deps.store, legacy);
  await claimTile(deps.store, 1, plant(5, 0, 'ana', 2));
  const next = await advanceNight(deps);
  assert.deepEqual(next.night.waking, [
    { zone: '1,0', opensOn: 1 + wakeNightsFor('1,0') },
  ]);
});

test('triggerFinale ends the season and flairs every real gardener once', async () => {
  const { deps, rec } = makeDeps();
  await startSeason(deps);
  await claimTile(deps.store, 1, plant(2, 0, 'ana'));
  await claimTile(deps.store, 1, plant(0, 2, 'bo'));
  await claimTile(deps.store, 1, plant(-2, 0, 'ana'));
  await claimTile(deps.store, 1, plant(0, -2, DEMO_GARDENER));
  await triggerFinale(deps);
  assert.deepEqual(rec.flairs.map((f) => f.username).sort(), ['ana', 'bo']);
  assert.ok(rec.flairs.every((f) => f.text === 'Keeper of season 1'));
  const finalePost = rec.posts.at(-1);
  assert.equal(finalePost?.title, 'Season 1 finale · Lanterna');
  assert.equal(finalePost?.postData.finale, true);
  assert.equal((await loadSeason(deps.store))?.status, 'finale');
  await assert.rejects(advanceNight(deps), /finale/);
});

test('triggering the finale twice makes one finale post and flairs once', async () => {
  const { deps, rec } = makeDeps();
  await startSeason(deps);
  await claimTile(deps.store, 1, plant(2, 0, 'ana'));
  const first = await triggerFinale(deps);
  const second = await triggerFinale(deps);
  assert.equal(first.postId, second.postId);
  assert.equal(rec.posts.filter((p) => p.postData.finale === true).length, 1);
  assert.equal(rec.flairs.length, 1);
  assert.equal((await loadSeason(deps.store))?.finalePostId, first.postId);
});

test('a finale whose post fails leaves the season active', async () => {
  const { deps } = makeDeps();
  await startSeason(deps);
  deps.posts.createNightPost = async () => {
    throw new Error('reddit down');
  };
  await assert.rejects(triggerFinale(deps));
  assert.equal((await loadSeason(deps.store))?.status, 'active');
});

test('a failed recap comment does not stop the night from advancing', async () => {
  const { deps } = makeDeps();
  await startSeason(deps);
  deps.posts.comment = async () => {
    throw new Error('comment failed');
  };
  const { night } = await advanceNight(deps);
  assert.equal(night.night, 2);
  assert.equal((await loadSeason(deps.store))?.night, 2);
});

test('a finale before the heart is lit says so and records the heart unlit', async () => {
  const { deps, rec } = makeDeps();
  await startSeason(deps);
  await claimTile(deps.store, 1, plant(2, 0, 'ana'));
  await triggerFinale(deps);
  assert.match(
    rec.comments.at(-1)?.text ?? '',
    /^\*\*The season closes before the light reached the heart\./
  );
  assert.equal((await loadSeason(deps.store))?.heartLit, false);
});

test('a finale after a plant lit the heart tonight celebrates it', async () => {
  const { deps, rec } = makeDeps();
  const { night } = await startSeason(deps);
  // the heart's own zone has opened, so light growing there counts
  await saveNight(deps.store, {
    ...night,
    unlockedZones: [...night.unlockedZones, '3,0'],
  });
  await claimTile(deps.store, 1, plant(36, 0, 'ana'));
  await triggerFinale(deps);
  assert.match(
    rec.comments.at(-1)?.text ?? '',
    /^\*\*The light has reached the heart of the world\./
  );
  assert.equal((await loadSeason(deps.store))?.heartLit, true);
});

test('one gardener planting two oil gifts is thanked alone, and both gifts count', async () => {
  const { deps } = makeDeps();
  await startSeason(deps);
  await recordGift(deps.store, 1, 1, 'oil', 'ana');
  await recordGift(deps.store, 1, 1, 'oil', 'ana');
  const { night } = await advanceNight(deps);
  assert.deepEqual(night.heroes, [
    { kind: 'oil', username: 'ana', others: 0, strength: 2 },
  ]);
});

test('land that is waking gets seeds to find before it opens', async () => {
  const { deps } = makeDeps();
  await startSeason(deps);
  await claimTile(deps.store, 1, plant(5, 0, 'ana', 2));
  const { night } = await advanceNight(deps);
  assert.ok(!night.unlockedZones.includes('1,0'));
  assert.ok(night.seeds.some((s) => zoneOf(s.x, s.y) === '1,0'));
});

const wakingFromNightOne = async (deps: Deps, zone: ZoneKey) => {
  const { night } = await startSeason(deps);
  await saveNight(deps.store, { ...night, waking: [{ zone, opensOn: 50 }] });
};

test('light growing in waking land does not wake the land beyond it', async () => {
  const { deps } = makeDeps();
  await wakingFromNightOne(deps, '1,0');
  // a fern at the far edge of the waking zone spills into the zone beyond
  await claimTile(deps.store, 1, plant(16, 0, 'ana', 2));
  const { night } = await advanceNight(deps);
  assert.ok(!(night.waking ?? []).some((w) => w.zone === '2,0'));
  assert.equal((await loadNight(deps.store, 1, 2))?.recap?.zonesReached, 0);
});

test('the heart only counts light that grows in open land', async () => {
  const { deps } = makeDeps();
  // flatWorld puts the heart at (36, 0), in zone 3,0
  await wakingFromNightOne(deps, '3,0');
  await claimTile(deps.store, 1, plant(35, 0, 'ana', 2));
  const { season } = await advanceNight(deps);
  assert.equal(season.heartLit, false);
});
