import {
  COMMON_SEEDS_PER_ZONE,
  PLANTS,
  RARE_SEEDS_PER_NIGHT,
  UNCOMMON_SEEDS_PER_ZONE,
} from './config.ts';
import type { Rng } from './rng.ts';
import { canEnter } from './run.ts';
import type { RunCtx } from './run.ts';
import type {
  GiftKind,
  NightState,
  PlantType,
  SeedSpawn,
  Tile,
  TileKey,
  World,
  ZoneKey,
} from './types.ts';
import {
  DIRS,
  inWorld,
  isWalkable,
  parseTileKey,
  terrainAt,
  tileKey,
  zoneBounds,
  zoneOf,
} from './world.ts';

const GIFT_PLANTS: readonly PlantType[] = ['oilberry', 'moonEye', 'rootBridge'];

/**
 * Zones explorers may walk in and find seeds in: open land, plus land the
 * light has reached that is still waking. Planting stays limited to open land.
 */
export const explorableZones = (
  night: Pick<NightState, 'unlockedZones' | 'waking'>
): Set<ZoneKey> =>
  new Set<ZoneKey>([
    ...night.unlockedZones,
    ...(night.waking ?? []).map((w) => w.zone),
  ]);
const MAX_BRIDGE_LENGTH = 4;

export const reachableTiles = (
  world: World,
  unlocked: ReadonlySet<ZoneKey>,
  bridges: ReadonlySet<TileKey>
): Set<TileKey> => {
  const ctx: RunCtx = { world, unlocked, bridges, lit: new Set(), seeds: [] };
  const seen = new Set<TileKey>([tileKey(0, 0)]);
  const queue: Tile[] = [{ x: 0, y: 0 }];
  for (let i = 0; i < queue.length; i++) {
    const t = queue[i];
    if (!t) continue;
    for (const d of Object.values(DIRS)) {
      const x = t.x + d.x;
      const y = t.y + d.y;
      const key = tileKey(x, y);
      if (seen.has(key) || !canEnter(ctx, x, y)) continue;
      seen.add(key);
      queue.push({ x, y });
    }
  }
  return seen;
};

export const pickBridges = (input: {
  world: World;
  unlocked: ReadonlySet<ZoneKey>;
  reachable: ReadonlySet<TileKey>;
  count: number;
  rng: Rng;
}): TileKey[] => {
  const { world, unlocked, reachable, count, rng } = input;
  if (count <= 0) return [];
  const usable = (x: number, y: number) => inWorld(x, y) && unlocked.has(zoneOf(x, y));
  const segments = new Map<string, TileKey[]>();
  for (const key of [...reachable].sort()) {
    const from = parseTileKey(key);
    for (const d of Object.values(DIRS)) {
      const tiles: TileKey[] = [];
      for (let k = 1; k <= MAX_BRIDGE_LENGTH + 1; k++) {
        const x = from.x + d.x * k;
        const y = from.y + d.y * k;
        if (!usable(x, y)) break;
        const terrain = terrainAt(world, x, y);
        if (terrain === 'water' && k <= MAX_BRIDGE_LENGTH) {
          tiles.push(tileKey(x, y));
          continue;
        }
        if (tiles.length > 0 && isWalkable(terrain) && !reachable.has(tileKey(x, y))) {
          segments.set(tiles.join('|'), tiles);
        }
        break;
      }
    }
  }
  const chosen = rng.shuffle([...segments.keys()].sort()).slice(0, count);
  const out = new Set<TileKey>();
  for (const id of chosen) for (const t of segments.get(id) ?? []) out.add(t);
  return [...out];
};

const distanceSq = (key: TileKey): number => {
  const { x, y } = parseTileKey(key);
  return x * x + y * y;
};

export const generateNightSeeds = (input: {
  world: World;
  lit: ReadonlySet<TileKey>;
  unlocked: ReadonlySet<ZoneKey>;
  reachable: ReadonlySet<TileKey>;
  night: number;
  rng: Rng;
}): SeedSpawn[] => {
  const { world, lit, unlocked, reachable, night, rng } = input;
  const placed: Array<{ key: TileKey; plant: PlantType }> = [];
  const pool: TileKey[] = [];
  for (const zone of [...unlocked].sort()) {
    const b = zoneBounds(zone);
    const candidates: TileKey[] = [];
    for (let y = b.minY; y <= b.maxY; y++) {
      for (let x = b.minX; x <= b.maxX; x++) {
        const key = tileKey(x, y);
        if (terrainAt(world, x, y) === 'grass' && reachable.has(key) && !lit.has(key)) {
          candidates.push(key);
        }
      }
    }
    const shuffled = rng.shuffle(candidates);
    shuffled.forEach((key, i) => {
      if (i < COMMON_SEEDS_PER_ZONE) {
        placed.push({ key, plant: rng.next() < 0.6 ? 'glowsprout' : 'lumenFern' });
      } else if (i < COMMON_SEEDS_PER_ZONE + UNCOMMON_SEEDS_PER_ZONE) {
        placed.push({ key, plant: 'beaconBloom' });
      } else {
        pool.push(key);
      }
    });
  }
  const far = [...pool]
    .sort((a, b) => distanceSq(b) - distanceSq(a) || a.localeCompare(b))
    .slice(0, Math.max(RARE_SEEDS_PER_NIGHT, Math.ceil(pool.length / 4)));
  for (const key of rng.shuffle(far).slice(0, RARE_SEEDS_PER_NIGHT)) {
    placed.push({ key, plant: rng.pick(GIFT_PLANTS) });
  }
  return placed.map(({ key, plant }, i) => {
    const { x, y } = parseTileKey(key);
    return { id: `${night}-${i}`, x, y, plant };
  });
};

export const giftStrength = (kind: GiftKind, count: number): number => {
  if (count <= 0) return 0;
  if (kind === 'oil') return count >= 20 ? 4 : count >= 5 ? 3 : 2;
  return count >= 10 ? 2 : 1;
};

export const pickRevealed = (
  seeds: readonly SeedSpawn[],
  count: number,
  rng: Rng
): string[] => {
  const rare = seeds.filter((s) => PLANTS[s.plant].rarity === 'rare');
  const other = seeds.filter((s) => PLANTS[s.plant].rarity !== 'rare');
  return [...rng.shuffle(rare), ...rng.shuffle(other)]
    .slice(0, Math.max(0, count))
    .map((s) => s.id);
};
