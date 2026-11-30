import { test } from 'node:test';
import assert from 'node:assert/strict';
import type {
  NightState,
  PlantRecord,
  RunRecord,
  SeasonState,
  UserRecord,
} from '../../shared/types.ts';
import { createMemoryStore } from './memoryStore.ts';
import {
  addContribution,
  claimTile,
  loadGarden,
  loadGifts,
  loadNight,
  loadPlayerTotals,
  loadRun,
  loadSeason,
  loadUser,
  recordGift,
  recordNight,
  saveNight,
  saveRun,
  saveSeason,
  saveUser,
  topContributors,
} from './repo.ts';

const season: SeasonState = {
  id: 1,
  seed: 99,
  startedAt: 1000,
  night: 1,
  status: 'active',
  heartLit: false,
  lightBoost: 2,
};
const night: NightState = {
  seasonId: 1,
  night: 1,
  startedAt: 1000,
  postId: 't3_abc',
  unlockedZones: ['0,0'],
  seeds: [{ id: '1-0', x: 4, y: 0, plant: 'glowsprout' }],
  bonusOil: 0,
  revealedSeedIds: [],
  bridges: [],
  heroes: [],
  recap: null,
};
const plant: PlantRecord = {
  x: 2,
  y: 0,
  plant: 'glowsprout',
  username: 'ana',
  night: 1,
  radius: 3,
  plantedAt: 1000,
};

test('loadSeason returns null on an empty store', async () => {
  assert.equal(await loadSeason(createMemoryStore()), null);
});

test('season, night, run and user round-trip through the store', async () => {
  const store = createMemoryStore();
  const run: RunRecord = {
    night: 1,
    status: 'exploring',
    startedAt: 1000,
    oil: 20,
    inventory: [],
    planted: [],
    collected: 0,
    lightAdded: 0,
  };
  const user: UserRecord = {
    streak: { lastDay: 1, current: 1, best: 1 },
    hintsSeen: ['walk'],
  };
  await saveSeason(store, season);
  await saveNight(store, night);
  await saveRun(store, 1, 't2_u', run);
  await saveUser(store, 't2_u', user);
  assert.deepEqual(await loadSeason(store), season);
  assert.deepEqual(await loadNight(store, 1, 1), night);
  assert.deepEqual(await loadRun(store, 1, 1, 't2_u'), run);
  assert.deepEqual(await loadUser(store, 't2_u'), user);
});

test('loadUser defaults for unknown users', async () => {
  assert.deepEqual(await loadUser(createMemoryStore(), 't2_x'), {
    streak: null,
    hintsSeen: [],
  });
});

test('claimTile succeeds once per tile', async () => {
  const store = createMemoryStore();
  assert.equal(await claimTile(store, 1, plant), true);
  assert.equal(await claimTile(store, 1, { ...plant, username: 'bo' }), false);
  const garden = await loadGarden(store, 1);
  assert.equal(garden.length, 1);
  assert.equal(garden[0]?.username, 'ana');
});

test('recordGift counts every planter and keeps the first', async () => {
  const store = createMemoryStore();
  await recordGift(store, 1, 1, 'oil', 'a');
  await recordGift(store, 1, 1, 'oil', 'b');
  const gifts = await loadGifts(store, 1, 1);
  assert.deepEqual(gifts.oil, { count: 2, first: 'a', gardeners: 2 });
  assert.deepEqual(gifts.reveal, { count: 0, first: null, gardeners: 0 });
});

test('topContributors sorts by light, highest first', async () => {
  const store = createMemoryStore();
  await addContribution(store, 1, 'a', 5);
  await addContribution(store, 1, 'b', 9);
  await addContribution(store, 1, 'a', 1);
  assert.deepEqual(await topContributors(store, 1, 10), [
    { username: 'b', light: 9 },
    { username: 'a', light: 6 },
  ]);
});

test('loadGifts counts each gardener once however many gifts they plant', async () => {
  const store = createMemoryStore();
  await recordGift(store, 1, 1, 'bridge', 'a');
  await recordGift(store, 1, 1, 'bridge', 'a');
  await recordGift(store, 1, 1, 'bridge', 'b');
  const gifts = await loadGifts(store, 1, 1);
  assert.deepEqual(gifts.bridge, { count: 3, first: 'a', gardeners: 2 });
});

test('a night is added to the season and all-time totals only once', async () => {
  const store = createMemoryStore();
  const tally = { seeds: 3, plants: 2, light: 14, gifts: 1 };
  await recordNight(store, 1, 4, 't2_ana', tally);
  await recordNight(store, 1, 4, 't2_ana', tally);
  await recordNight(store, 2, 1, 't2_ana', {
    seeds: 1,
    plants: 1,
    light: 5,
    gifts: 0,
  });
  const totals = await loadPlayerTotals(store, 1, 't2_ana');
  assert.deepEqual(totals.season, {
    nights: 1,
    seeds: 3,
    plants: 2,
    light: 14,
    gifts: 1,
  });
  assert.deepEqual(totals.allTime, {
    nights: 2,
    seeds: 4,
    plants: 3,
    light: 19,
    gifts: 1,
    seasons: 2,
  });
});

test('a player with no nights has empty totals', async () => {
  const totals = await loadPlayerTotals(createMemoryStore(), 1, 't2_new');
  assert.deepEqual(totals.season, {
    nights: 0,
    seeds: 0,
    plants: 0,
    light: 0,
    gifts: 0,
  });
  assert.equal(totals.allTime.seasons, 0);
});
