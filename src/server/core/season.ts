import { DEMO_GARDENER } from '../../shared/config.ts';
import {
  computeLit,
  isHeartLit,
  lightBoost,
  openLight,
  wakeZones,
} from '../../shared/light.ts';
import {
  explorableZones,
  generateNightSeeds,
  giftStrength,
  pickBridges,
  pickRevealed,
  reachableTiles,
} from '../../shared/night.ts';
import { createRng, hashSeed } from '../../shared/rng.ts';
import type {
  GiftHero,
  GiftKind,
  NightState,
  SeasonState,
  TileKey,
  World,
  ZoneKey,
} from '../../shared/types.ts';
import { generateWorld } from '../../shared/world.ts';
import {
  finaleComment,
  finaleTitle,
  nightTitle,
  recapComment,
} from './copy.ts';
import type { Deps } from './deps.ts';
import {
  loadGarden,
  loadGifts,
  loadNight,
  loadSeason,
  loadStats,
  saveNight,
  saveSeason,
  topContributors,
} from './repo.ts';

const worldCache = new Map<number, World>();

export const loadWorld = (season: SeasonState): World => {
  const cached = worldCache.get(season.seed);
  if (cached) return cached;
  const world = generateWorld(season.seed);
  worldCache.set(season.seed, world);
  return world;
};

export const worldFor = (deps: Deps, season: SeasonState): World =>
  deps.world?.(season) ?? loadWorld(season);

const GIFT_KINDS: readonly GiftKind[] = ['oil', 'reveal', 'bridge'];
const ORIGIN_ZONE: ZoneKey = '0,0';

export const startSeason = async (
  deps: Deps
): Promise<{ season: SeasonState; night: NightState }> => {
  const prev = await loadSeason(deps.store);
  const id = (prev?.id ?? 0) + 1;
  const now = deps.now();
  const season: SeasonState = {
    id,
    seed: hashSeed('season', id, now),
    startedAt: now,
    night: 1,
    status: 'active',
    heartLit: false,
    lightBoost: lightBoost(0),
  };
  const world = worldFor(deps, season);
  const unlocked = new Set<ZoneKey>([ORIGIN_ZONE]);
  const seeds = generateNightSeeds({
    world,
    lit: computeLit([]),
    unlocked,
    reachable: reachableTiles(world, unlocked, new Set()),
    night: 1,
    rng: createRng(hashSeed(season.seed, 1)),
  });
  const postId = await deps.posts.createNightPost({
    title: nightTitle(1),
    postData: { night: 1, seasonId: id },
  });
  const night: NightState = {
    seasonId: id,
    night: 1,
    startedAt: now,
    postId,
    unlockedZones: [ORIGIN_ZONE],
    seeds,
    bonusOil: 0,
    revealedSeedIds: [],
    bridges: [],
    heroes: [],
    recap: null,
    waking: [],
  };
  await saveNight(deps.store, night);
  await saveSeason(deps.store, season);
  return { season, night };
};

export const advanceNight = async (
  deps: Deps
): Promise<{ season: SeasonState; night: NightState }> => {
  const season = await loadSeason(deps.store);
  if (!season) throw new Error('noSeason');
  if (season.status === 'finale') throw new Error('finale');
  const n = season.night;
  const prev = await loadNight(deps.store, season.id, n);
  if (!prev) throw new Error('noNight');

  const [stats, gifts, garden] = await Promise.all([
    loadStats(deps.store, season.id, n),
    loadGifts(deps.store, season.id, n),
    loadGarden(deps.store, season.id),
  ]);
  const world = worldFor(deps, season);
  const lit = computeLit(garden);
  const prevUnlocked = new Set<ZoneKey>(prev.unlockedZones);
  const prevWaking = prev.waking ?? [];
  // Only light growing in open land wakes the land beyond it.
  const waking = wakeZones(
    openLight(garden, prevUnlocked),
    prevUnlocked,
    prevWaking,
    n
  );
  const opening = waking.filter((w) => w.opensOn <= n + 1);
  const stillWaking = waking.filter((w) => w.opensOn > n + 1);
  const newZones = opening.map((w) => w.zone);
  const reached = stillWaking.filter(
    (w) => !prevWaking.some((p) => p.zone === w.zone)
  );
  const zonesReached = reached.length;
  const reachedOpensOn =
    reached.length > 0 ? Math.min(...reached.map((w) => w.opensOn)) : undefined;
  const unlockedList = [...prev.unlockedZones, ...newZones];
  // Seeds and bridges reach into land that is still waking: it can be
  // explored before it can be planted.
  const explorable = explorableZones({
    unlockedZones: unlockedList,
    waking: stillWaking,
  });
  const rng = createRng(hashSeed(season.seed, n + 1));

  const bridges = pickBridges({
    world,
    unlocked: explorable,
    reachable: reachableTiles(world, explorable, new Set()),
    count: giftStrength('bridge', gifts.bridge.count),
    rng,
  });
  const seeds = generateNightSeeds({
    world,
    lit,
    unlocked: explorable,
    reachable: reachableTiles(world, explorable, new Set<TileKey>(bridges)),
    night: n + 1,
    rng,
  });
  const revealedSeedIds = pickRevealed(
    seeds,
    giftStrength('reveal', gifts.reveal.count),
    rng
  );
  const heroes: GiftHero[] = GIFT_KINDS.flatMap((kind) => {
    const g = gifts[kind];
    return g.count > 0 && g.first
      ? [
          {
            kind,
            username: g.first,
            others: Math.max(0, g.gardeners - 1),
            strength: giftStrength(kind, g.count),
          },
        ]
      : [];
  });
  const recap = {
    night: n,
    players: stats.players,
    rareFound: stats.rareFound,
    plants: stats.plants,
    newZones: newZones.length,
    zonesReached,
    ...(reachedOpensOn === undefined ? {} : { reachedOpensOn }),
  };
  const heartLit = isHeartLit(
    world,
    openLight(garden, new Set<ZoneKey>(unlockedList))
  );

  const postId = await deps.posts.createNightPost({
    title: nightTitle(n + 1),
    postData: { night: n + 1, seasonId: season.id },
  });
  try {
    await deps.posts.comment(postId, recapComment(recap, heroes, heartLit));
  } catch (error) {
    console.error('Recap comment failed', error);
  }

  const night: NightState = {
    seasonId: season.id,
    night: n + 1,
    startedAt: deps.now(),
    postId,
    unlockedZones: unlockedList,
    seeds,
    bonusOil: giftStrength('oil', gifts.oil.count),
    revealedSeedIds,
    bridges,
    heroes,
    recap,
    waking: stillWaking,
  };
  const next: SeasonState = {
    ...season,
    night: n + 1,
    heartLit,
    lightBoost: lightBoost(stats.players),
  };
  await saveNight(deps.store, night);
  await saveSeason(deps.store, next);
  return { season: next, night };
};

export const triggerFinale = async (
  deps: Deps
): Promise<{ postId: string }> => {
  const season = await loadSeason(deps.store);
  if (!season) throw new Error('noSeason');
  if (season.status === 'finale') return { postId: season.finalePostId ?? '' };

  const top = await topContributors(deps.store, season.id, 10);
  const current = await loadNight(deps.store, season.id, season.night);
  const heartLit = isHeartLit(
    worldFor(deps, season),
    openLight(
      await loadGarden(deps.store, season.id),
      new Set<ZoneKey>(current?.unlockedZones ?? [])
    )
  );
  const postId = await deps.posts.createNightPost({
    title: finaleTitle(season.id),
    postData: { night: season.night, seasonId: season.id, finale: true },
  });
  try {
    await deps.posts.comment(
      postId,
      finaleComment(top, season.night, heartLit)
    );
  } catch (error) {
    console.error('Finale comment failed', error);
  }
  await saveSeason(deps.store, {
    ...season,
    status: 'finale',
    finalePostId: postId,
    heartLit,
  });

  const garden = await loadGarden(deps.store, season.id);
  const gardeners = [...new Set(garden.map((p) => p.username))].filter(
    (u) => u !== DEMO_GARDENER
  );
  for (const username of gardeners) {
    try {
      await deps.posts.setFlair(username, `Keeper of season ${season.id}`);
    } catch (error) {
      console.error(`Could not set flair for ${username}`, error);
    }
  }

  return { postId };
};
