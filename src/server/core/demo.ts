import {
  DEMO_GARDENER,
  HEARTH_LIGHT_RADIUS,
  PLANTS,
} from '../../shared/config.ts';
import { canPlant, plantRadius } from '../../shared/garden.ts';
import { computeLit } from '../../shared/light.ts';
import { createRng, hashSeed } from '../../shared/rng.ts';
import type {
  PlantRecord,
  PlantType,
  Tile,
  TileKey,
} from '../../shared/types.ts';
import { parseTileKey, tileKey } from '../../shared/world.ts';
import type { Deps } from './deps.ts';
import {
  claimTile,
  incrStat,
  loadGarden,
  loadNight,
  loadSeason,
  recordGift,
} from './repo.ts';
import { advanceNight, worldFor } from './season.ts';

const GIFTS: readonly PlantType[] = ['oilberry', 'moonEye', 'rootBridge'];
/** Share of demo plants that push toward the heart; the rest fill the garden out. */
const TRAIL_SHARE = 0.4;
const TRAIL_CHOICES = 10;
/** The demo never takes the garden further than this share of the way to the heart. */
export const DEMO_HEART_CAP = 0.4;

const chebyshev = (a: Tile, b: Tile): number =>
  Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

const pickType = (rng: ReturnType<typeof createRng>): PlantType => {
  const roll = rng.next();
  if (roll < 0.2) return 'beaconBloom';
  if (roll < 0.3) return rng.pick(GIFTS);
  return rng.next() < 0.5 ? 'glowsprout' : 'lumenFern';
};

/**
 * Plants an honest, clearly labelled demo garden so judges never open an empty
 * world: a garden grown out around the hearth with a trail toward the heart,
 * stopping well short of it so the season's goal is still ahead of them.
 */
export const seedDemoGarden = async (
  deps: Deps,
  input: { nights: number; plantsPerNight: number }
): Promise<{ planted: number }> => {
  let planted = 0;
  for (let n = 0; n < input.nights; n++) {
    const season = await loadSeason(deps.store);
    if (!season || season.status !== 'active') break;
    const night = await loadNight(deps.store, season.id, season.night);
    if (!night) break;
    const world = worldFor(deps, season);
    const unlocked = new Set(night.unlockedZones);
    const rng = createRng(hashSeed(season.seed, 'demo', season.night));
    const garden: PlantRecord[] = await loadGarden(deps.store, season.id);
    const distToHeart = (key: TileKey) =>
      chebyshev(parseTileKey(key), world.heart);
    const startGap = Math.max(
      1,
      chebyshev({ x: 0, y: 0 }, world.heart) - HEARTH_LIGHT_RADIUS
    );

    for (let i = 0; i < input.plantsPerNight; i++) {
      const lit = computeLit(garden);
      const occupied = new Set<TileKey>(garden.map((p) => tileKey(p.x, p.y)));
      const type = pickType(rng);
      const radius = plantRadius(type, season.lightBoost);
      let gap = Number.POSITIVE_INFINITY;
      for (const key of lit) gap = Math.min(gap, distToHeart(key));
      // A disc of radius r brings the light at most r tiles closer to the heart.
      const progressAfter = (key: TileKey) =>
        1 - Math.min(gap, Math.max(0, distToHeart(key) - radius)) / startGap;
      const candidates = [...lit]
        .filter((key) => {
          const { x, y } = parseTileKey(key);
          return canPlant({ world, lit, occupied, unlocked, x, y }).ok;
        })
        .filter((key) => progressAfter(key) <= DEMO_HEART_CAP)
        .sort((a, b) => distToHeart(a) - distToHeart(b) || a.localeCompare(b));
      const pool =
        rng.next() < TRAIL_SHARE
          ? candidates.slice(0, TRAIL_CHOICES)
          : candidates;
      const choice = pool[rng.int(0, pool.length - 1)];
      if (!choice) continue;
      const { x, y } = parseTileKey(choice);
      const plant: PlantRecord = {
        x,
        y,
        plant: type,
        username: DEMO_GARDENER,
        night: season.night,
        radius,
        plantedAt: deps.now() + planted,
      };
      if (!(await claimTile(deps.store, season.id, plant))) continue;
      garden.push(plant);
      planted++;
      await incrStat(deps.store, season.id, season.night, 'plants', 1);
      const gift = PLANTS[type].gift;
      if (gift)
        await recordGift(
          deps.store,
          season.id,
          season.night,
          gift,
          DEMO_GARDENER
        );
    }
    await advanceNight(deps);
  }
  return { planted };
};
