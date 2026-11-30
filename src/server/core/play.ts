import type {
  GardenResponse,
  NightView,
  PlantRequest,
  PlantResponse,
  PlayError,
  StatsView,
} from '../../shared/api.ts';
import { BASE_OIL, PLANTS } from '../../shared/config.ts';
import { canPlant, lightGain, plantRadius } from '../../shared/garden.ts';
import type { PlantCheckReason } from '../../shared/garden.ts';
import {
  computeLit,
  heartProgress,
  nextZone,
  openLight,
} from '../../shared/light.ts';
import { explorableZones } from '../../shared/night.ts';
import { replayPath } from '../../shared/run.ts';
import { updateStreak } from '../../shared/streak.ts';
import { nextNightAt, nightDayIndex } from '../../shared/time.ts';
import type {
  Dir,
  HintId,
  Streak,
  NightState,
  PlantRecord,
  ResultCard,
  RunRecord,
  SeasonState,
  ZoneKey,
} from '../../shared/types.ts';
import { tileKey } from '../../shared/world.ts';
import type { Deps } from './deps.ts';
import {
  addContribution,
  claimSeed,
  claimTile,
  incrStat,
  loadGarden,
  loadNight,
  loadPlayerTotals,
  loadRun,
  loadSeason,
  loadUser,
  recordGift,
  recordNight,
  releaseSeed,
  saveRun,
  saveUser,
  topContributors,
} from './repo.ts';
import { worldFor } from './season.ts';

export type PlayUser = { userId: string; username: string };
export type PlayResult<T> =
  | { ok: true; value: T }
  | {
      ok: false;
      error: PlayError;
      reason?: PlantCheckReason;
      garden?: PlantRecord[];
    };

const fail = <T>(error: PlayError): PlayResult<T> => ({ ok: false, error });

type Current = { season: SeasonState; night: NightState };
type Active = { run: RunRecord; night: NightState };

const loadCurrent = async (deps: Deps): Promise<Current | null> => {
  const season = await loadSeason(deps.store);
  if (!season) return null;
  const night = await loadNight(deps.store, season.id, season.night);
  return night ? { season, night } : null;
};

const findActive = async (
  deps: Deps,
  { season, night }: Current,
  userId: string
): Promise<Active | null> => {
  const run = await loadRun(deps.store, season.id, season.night, userId);
  if (run) return { run, night };
  if (season.night <= 1) return null;
  const prev = await loadRun(deps.store, season.id, season.night - 1, userId);
  if (!prev || prev.status === 'done') return null;
  const prevNight = await loadNight(deps.store, season.id, season.night - 1);
  return prevNight ? { run: prev, night: prevNight } : null;
};

const rankOf = async (
  deps: Deps,
  seasonId: number,
  username: string
): Promise<number | null> => {
  const rows = await topContributors(deps.store, seasonId, 1000);
  const i = rows.findIndex((r) => r.username === username);
  return i >= 0 ? i + 1 : null;
};

const cardFor = async (
  deps: Deps,
  season: SeasonState,
  user: PlayUser,
  run: RunRecord,
  streak: Streak
): Promise<ResultCard> => ({
  collected: run.collected,
  planted: run.planted,
  lightAdded: run.lightAdded,
  streak,
  rank: await rankOf(deps, season.id, user.username),
});

/** Call only when a run moves to done. The streak counts nights, keyed by when the night of the run began. */
const completeRun = async (
  deps: Deps,
  season: SeasonState,
  user: PlayUser,
  run: RunRecord,
  runNight: NightState
): Promise<ResultCard> => {
  const record = await loadUser(deps.store, user.userId);
  const streak = updateStreak(record.streak, nightDayIndex(runNight.startedAt));
  await saveUser(deps.store, user.userId, { ...record, streak });
  await recordNight(deps.store, season.id, run.night, user.userId, {
    seeds: run.collected,
    plants: run.planted.length,
    light: run.lightAdded,
    gifts: run.planted.filter((p) => PLANTS[p.plant].gift !== null).length,
  });
  return cardFor(deps, season, user, run, streak);
};

/** How many keepers the stats page lists; everyone else still learns their own rank. */
const KEEPERS_SHOWN = 10;

export const getStats = async (
  deps: Deps,
  user: PlayUser | null
): Promise<PlayResult<StatsView>> => {
  const season = await loadSeason(deps.store);
  if (!season) return fail('noSeason');
  const rows = await topContributors(deps.store, season.id, 1000);
  const keepers = rows
    .slice(0, KEEPERS_SHOWN)
    .map((r, i) => ({ rank: i + 1, username: r.username, light: r.light }));
  let me: StatsView['me'] = null;
  if (user) {
    const [totals, record] = await Promise.all([
      loadPlayerTotals(deps.store, season.id, user.userId),
      loadUser(deps.store, user.userId),
    ]);
    const i = rows.findIndex((r) => r.username === user.username);
    me = {
      username: user.username,
      season: totals.season,
      rank: i >= 0 ? i + 1 : null,
      allTime: totals.allTime,
      streak: record.streak,
    };
  }
  return {
    ok: true,
    value: {
      status: 'ok',
      seasonId: season.id,
      me,
      keepers,
      keeperCount: rows.length,
    },
  };
};

export const getNightView = async (
  deps: Deps,
  user: PlayUser | null
): Promise<PlayResult<NightView>> => {
  const current = await loadCurrent(deps);
  if (!current) return fail('noSeason');
  const garden = await loadGarden(deps.store, current.season.id);
  let me: NightView['me'] = null;
  let runNight: NightState | null = null;
  if (user) {
    const active = await findActive(deps, current, user.userId);
    const record = await loadUser(deps.store, user.userId);
    me = {
      username: user.username,
      run: active?.run ?? null,
      streak: record.streak,
      hintsSeen: record.hintsSeen,
    };
    if (active && active.night.night !== current.season.night)
      runNight = active.night;
  }
  return {
    ok: true,
    value: {
      status: 'ok',
      season: current.season,
      night: current.night,
      runNight,
      garden,
      me,
      nextNightAt: nextNightAt(deps.now()),
    },
  };
};

export const getGardenView = async (
  deps: Deps,
  user: PlayUser | null
): Promise<PlayResult<GardenResponse>> => {
  const current = await loadCurrent(deps);
  if (!current) return fail('noSeason');
  const garden = await loadGarden(deps.store, current.season.id);
  // The next zone and the heart only count light growing in open land.
  const lit = openLight(garden, new Set<ZoneKey>(current.night.unlockedZones));
  const run = user
    ? await loadRun(
        deps.store,
        current.season.id,
        current.season.night,
        user.userId
      )
    : null;
  return {
    ok: true,
    value: {
      status: 'ok',
      season: current.season,
      garden,
      unlockedZones: current.night.unlockedZones,
      nextZone: nextZone(
        lit,
        new Set<ZoneKey>(current.night.unlockedZones),
        current.night.waking ?? [],
        current.night.night
      ),
      heartProgress: heartProgress(worldFor(deps, current.season), lit),
      played: run?.status === 'done',
      nextNightAt: nextNightAt(deps.now()),
    },
  };
};

export const startRun = async (
  deps: Deps,
  user: PlayUser | null
): Promise<PlayResult<RunRecord>> => {
  if (!user) return fail('login');
  const current = await loadCurrent(deps);
  if (!current) return fail('noSeason');
  const active = await findActive(deps, current, user.userId);
  if (active) return { ok: true, value: active.run };
  if (current.season.status === 'finale') return fail('finale');
  const run: RunRecord = {
    night: current.season.night,
    status: 'exploring',
    startedAt: deps.now(),
    oil: BASE_OIL + current.night.bonusOil,
    inventory: [],
    planted: [],
    collected: 0,
    lightAdded: 0,
  };
  await saveRun(deps.store, current.season.id, user.userId, run);
  await incrStat(
    deps.store,
    current.season.id,
    current.season.night,
    'players',
    1
  );
  return { ok: true, value: run };
};

export const submitPath = async (
  deps: Deps,
  user: PlayUser | null,
  path: readonly Dir[]
): Promise<PlayResult<{ run: RunRecord; result: ResultCard | null }>> => {
  if (!user) return fail('login');
  const current = await loadCurrent(deps);
  if (!current) return fail('noSeason');
  const active = await findActive(deps, current, user.userId);
  if (!active) return fail('noRun');
  if (active.run.status !== 'exploring') return fail('wrongPhase');
  const garden = await loadGarden(deps.store, current.season.id);
  const replay = replayPath(
    {
      world: worldFor(deps, current.season),
      lit: computeLit(garden),
      unlocked: explorableZones(active.night),
      bridges: new Set(active.night.bridges),
      seeds: active.night.seeds,
    },
    active.run.oil,
    path
  );
  if (!replay.ok) return fail('invalidPath');
  const collected = replay.collected;
  const run: RunRecord = {
    ...active.run,
    collected: collected.length,
    inventory: collected,
    status: collected.length > 0 ? 'planting' : 'done',
  };
  const rare = collected.filter(
    (s) => PLANTS[s.plant].rarity === 'rare'
  ).length;
  if (rare > 0)
    await incrStat(deps.store, current.season.id, run.night, 'rareFound', rare);
  const result =
    run.status === 'done'
      ? await completeRun(deps, current.season, user, run, active.night)
      : null;
  await saveRun(deps.store, current.season.id, user.userId, run);
  return { ok: true, value: { run, result } };
};

export const plantSeed = async (
  deps: Deps,
  user: PlayUser | null,
  req: PlantRequest
): Promise<PlayResult<PlantResponse>> => {
  if (!user) return fail('login');
  const current = await loadCurrent(deps);
  if (!current) return fail('noSeason');
  const active = await findActive(deps, current, user.userId);
  if (!active) return fail('noRun');
  if (active.run.status !== 'planting') return fail('wrongPhase');
  const seed = active.run.inventory.find((s) => s.id === req.seedId);
  if (!seed) return fail('unknownSeed');

  const garden = await loadGarden(deps.store, current.season.id);
  const litBefore = computeLit(garden);
  const check = canPlant({
    world: worldFor(deps, current.season),
    lit: litBefore,
    occupied: new Set(garden.map((p) => tileKey(p.x, p.y))),
    // seeds can go in open land and in land that is still waking
    unlocked: explorableZones(current.night),
    x: req.x,
    y: req.y,
  });
  if (!check.ok) {
    return check.reason === 'occupied'
      ? { ok: false, error: 'conflict', garden }
      : { ok: false, error: 'cannotPlant', reason: check.reason };
  }

  const plant: PlantRecord = {
    x: req.x,
    y: req.y,
    plant: seed.plant,
    username: user.username,
    night: active.run.night,
    radius: plantRadius(seed.plant, current.season.lightBoost),
    plantedAt: deps.now(),
  };
  const seasonId = current.season.id;
  if (
    !(await claimSeed(
      deps.store,
      seasonId,
      active.run.night,
      user.userId,
      seed.id
    ))
  ) {
    return fail('unknownSeed');
  }
  if (!(await claimTile(deps.store, seasonId, plant))) {
    await releaseSeed(
      deps.store,
      seasonId,
      active.run.night,
      user.userId,
      seed.id
    );
    return {
      ok: false,
      error: 'conflict',
      garden: await loadGarden(deps.store, seasonId),
    };
  }

  const gardenAfter = [...garden, plant];
  const gain = lightGain(litBefore, computeLit(gardenAfter));
  const inventory = active.run.inventory.filter((s) => s.id !== seed.id);
  const run: RunRecord = {
    ...active.run,
    inventory,
    planted: [...active.run.planted, plant],
    lightAdded: active.run.lightAdded + gain,
    status: inventory.length > 0 ? 'planting' : 'done',
  };
  await addContribution(deps.store, current.season.id, user.username, gain);
  await incrStat(deps.store, current.season.id, run.night, 'plants', 1);
  const gift = PLANTS[seed.plant].gift;
  if (gift)
    await recordGift(
      deps.store,
      current.season.id,
      run.night,
      gift,
      user.username
    );
  const result =
    run.status === 'done'
      ? await completeRun(deps, current.season, user, run, active.night)
      : null;
  await saveRun(deps.store, current.season.id, user.userId, run);
  return {
    ok: true,
    value: { status: 'ok', run, plant, garden: gardenAfter, result },
  };
};

export const finishRun = async (
  deps: Deps,
  user: PlayUser | null
): Promise<PlayResult<ResultCard>> => {
  if (!user) return fail('login');
  const current = await loadCurrent(deps);
  if (!current) return fail('noSeason');
  const active = await findActive(deps, current, user.userId);
  if (!active) return fail('noRun');
  if (active.run.status === 'exploring') return fail('wrongPhase');
  if (active.run.status === 'done') {
    const record = await loadUser(deps.store, user.userId);
    const streak =
      record.streak ??
      updateStreak(null, nightDayIndex(active.night.startedAt));
    return {
      ok: true,
      value: await cardFor(deps, current.season, user, active.run, streak),
    };
  }
  const run: RunRecord = { ...active.run, inventory: [], status: 'done' };
  await saveRun(deps.store, current.season.id, user.userId, run);
  return {
    ok: true,
    value: await completeRun(deps, current.season, user, run, active.night),
  };
};

export const markHint = async (
  deps: Deps,
  user: PlayUser | null,
  id: HintId
): Promise<PlayResult<null>> => {
  if (!user) return fail('login');
  const record = await loadUser(deps.store, user.userId);
  if (!record.hintsSeen.includes(id)) {
    await saveUser(deps.store, user.userId, {
      ...record,
      hintsSeen: [...record.hintsSeen, id],
    });
  }
  return { ok: true, value: null };
};
