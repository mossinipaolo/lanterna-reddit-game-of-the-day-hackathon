import type {
  GiftKind,
  NightState,
  NightStats,
  PlantRecord,
  RunRecord,
  SeasonState,
  UserRecord,
} from '../../shared/types.ts';
import type { AllTimeTotals, PlayerTotals } from '../../shared/api.ts';
import { tileKey } from '../../shared/world.ts';
import { keys } from './keys.ts';
import type { Store } from './store.ts';

export const parseJson = <T>(raw: string | undefined): T | null => {
  if (raw === undefined) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

export const loadSeason = async (store: Store): Promise<SeasonState | null> =>
  parseJson<SeasonState>(await store.get(keys.season()));

export const saveSeason = async (
  store: Store,
  season: SeasonState
): Promise<void> => {
  await store.set(keys.season(), JSON.stringify(season));
};

export const loadNight = async (
  store: Store,
  seasonId: number,
  night: number
): Promise<NightState | null> =>
  parseJson<NightState>(await store.get(keys.night(seasonId, night)));

export const saveNight = async (
  store: Store,
  night: NightState
): Promise<void> => {
  await store.set(
    keys.night(night.seasonId, night.night),
    JSON.stringify(night)
  );
};

export const loadGarden = async (
  store: Store,
  seasonId: number
): Promise<PlantRecord[]> => {
  const raw = await store.hGetAll(keys.garden(seasonId));
  const plants: PlantRecord[] = [];
  for (const value of Object.values(raw)) {
    const plant = parseJson<PlantRecord>(value);
    if (plant) plants.push(plant);
  }
  return plants.sort((a, b) => a.plantedAt - b.plantedAt);
};

export const claimTile = async (
  store: Store,
  seasonId: number,
  plant: PlantRecord
): Promise<boolean> =>
  (await store.hSetNX(
    keys.garden(seasonId),
    tileKey(plant.x, plant.y),
    JSON.stringify(plant)
  )) === 1;

export const claimSeed = async (
  store: Store,
  seasonId: number,
  night: number,
  userId: string,
  seedId: string
): Promise<boolean> =>
  (await store.hSetNX(
    keys.seedClaims(seasonId, night, userId),
    seedId,
    '1'
  )) === 1;

export const releaseSeed = async (
  store: Store,
  seasonId: number,
  night: number,
  userId: string,
  seedId: string
): Promise<void> => {
  await store.hDel(keys.seedClaims(seasonId, night, userId), [seedId]);
};

export const loadRun = async (
  store: Store,
  seasonId: number,
  night: number,
  userId: string
): Promise<RunRecord | null> =>
  parseJson<RunRecord>(await store.get(keys.run(seasonId, night, userId)));

export const saveRun = async (
  store: Store,
  seasonId: number,
  userId: string,
  run: RunRecord
): Promise<void> => {
  await store.set(keys.run(seasonId, run.night, userId), JSON.stringify(run));
};

export const loadUser = async (
  store: Store,
  userId: string
): Promise<UserRecord> =>
  parseJson<UserRecord>(await store.get(keys.user(userId))) ?? {
    streak: null,
    hintsSeen: [],
  };

export const saveUser = async (
  store: Store,
  userId: string,
  user: UserRecord
): Promise<void> => {
  await store.set(keys.user(userId), JSON.stringify(user));
};

export const incrStat = async (
  store: Store,
  seasonId: number,
  night: number,
  field: keyof NightStats,
  by: number
): Promise<void> => {
  await store.hIncrBy(keys.stats(seasonId, night), field, by);
};

export const loadStats = async (
  store: Store,
  seasonId: number,
  night: number
): Promise<NightStats> => {
  const raw = await store.hGetAll(keys.stats(seasonId, night));
  return {
    players: Number(raw.players ?? '0'),
    rareFound: Number(raw.rareFound ?? '0'),
    plants: Number(raw.plants ?? '0'),
  };
};

export const recordGift = async (
  store: Store,
  seasonId: number,
  night: number,
  kind: GiftKind,
  username: string
): Promise<void> => {
  const key = keys.gifts(seasonId, night);
  await store.hIncrBy(key, `${kind}:count`, 1);
  await store.hSetNX(key, `${kind}:first`, username);
  await store.hSetNX(key, `${kind}:by:${username}`, '1');
};

export type GiftTally = {
  count: number;
  first: string | null;
  gardeners: number;
};

export const loadGifts = async (
  store: Store,
  seasonId: number,
  night: number
): Promise<Record<GiftKind, GiftTally>> => {
  const raw = await store.hGetAll(keys.gifts(seasonId, night));
  const fields = Object.keys(raw);
  const read = (kind: GiftKind): GiftTally => ({
    count: Number(raw[`${kind}:count`] ?? '0'),
    first: raw[`${kind}:first`] ?? null,
    gardeners: fields.filter((f) => f.startsWith(`${kind}:by:`)).length,
  });
  return { oil: read('oil'), reveal: read('reveal'), bridge: read('bridge') };
};

export const addContribution = async (
  store: Store,
  seasonId: number,
  username: string,
  light: number
): Promise<void> => {
  await store.zIncrBy(keys.leaderboard(seasonId), username, light);
};

export const topContributors = async (
  store: Store,
  seasonId: number,
  limit: number
): Promise<Array<{ username: string; light: number }>> => {
  const rows = await store.zRange(keys.leaderboard(seasonId), 0, limit - 1, {
    by: 'rank',
    reverse: true,
  });
  return rows.map((r) => ({ username: r.member, light: r.score }));
};

export type NightTally = Omit<PlayerTotals, 'nights'>;

const TALLY_FIELDS = ['seeds', 'plants', 'light', 'gifts'] as const;

const addTally = async (
  store: Store,
  key: string,
  tally: NightTally
): Promise<void> => {
  await store.hIncrBy(key, 'nights', 1);
  for (const field of TALLY_FIELDS) {
    if (tally[field] !== 0) await store.hIncrBy(key, field, tally[field]);
  }
};

/**
 * Adds one finished night to the player's season and all-time totals. Each
 * night counts once, however many times it is reported.
 */
export const recordNight = async (
  store: Store,
  seasonId: number,
  night: number,
  userId: string,
  tally: NightTally
): Promise<void> => {
  const seasonKey = keys.playerSeason(seasonId, userId);
  if (!(await store.hSetNX(seasonKey, `night:${night}`, '1'))) return;
  const allKey = keys.playerAllTime(userId);
  await addTally(store, seasonKey, tally);
  await addTally(store, allKey, tally);
  if (await store.hSetNX(allKey, `season:${seasonId}`, '1'))
    await store.hIncrBy(allKey, 'seasons', 1);
};

const count = (raw: Record<string, string>, field: string): number =>
  Number(raw[field] ?? 0);

const totalsOf = (raw: Record<string, string>): PlayerTotals => ({
  nights: count(raw, 'nights'),
  seeds: count(raw, 'seeds'),
  plants: count(raw, 'plants'),
  light: count(raw, 'light'),
  gifts: count(raw, 'gifts'),
});

export const loadPlayerTotals = async (
  store: Store,
  seasonId: number,
  userId: string
): Promise<{ season: PlayerTotals; allTime: AllTimeTotals }> => {
  const [season, allTime] = await Promise.all([
    store.hGetAll(keys.playerSeason(seasonId, userId)),
    store.hGetAll(keys.playerAllTime(userId)),
  ]);
  return {
    season: totalsOf(season),
    allTime: { ...totalsOf(allTime), seasons: count(allTime, 'seasons') },
  };
};
