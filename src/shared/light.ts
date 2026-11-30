import {
  HEARTH_LIGHT_RADIUS,
  WORLD_ZONE_RADIUS,
  ZONE_WAKE_NIGHTS,
} from './config.ts';
import type {
  NextZone,
  PlantRecord,
  Tile,
  TileKey,
  World,
  ZoneKey,
  ZoneWake,
} from './types.ts';
import {
  inWorld,
  parseTileKey,
  parseZoneKey,
  tileKey,
  zoneBounds,
  zoneKey,
  zoneOf,
} from './world.ts';

export const discTiles = (cx: number, cy: number, radius: number): Tile[] => {
  if (radius <= 0) return [];
  const tiles: Tile[] = [];
  const limit = radius * radius + radius;
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (dx * dx + dy * dy <= limit) tiles.push({ x: cx + dx, y: cy + dy });
    }
  }
  return tiles;
};

export const computeLit = (
  plants: ReadonlyArray<Pick<PlantRecord, 'x' | 'y' | 'radius'>>
): Set<TileKey> => {
  const lit = new Set<TileKey>();
  const sources = [{ x: 0, y: 0, radius: HEARTH_LIGHT_RADIUS }, ...plants];
  for (const s of sources) {
    for (const t of discTiles(s.x, s.y, s.radius)) {
      if (inWorld(t.x, t.y)) lit.add(tileKey(t.x, t.y));
    }
  }
  return lit;
};

/**
 * Light from the hearth and from plants growing in open land only. Plants in
 * land that is still waking light their surroundings, but only open land's
 * light wakes the land beyond and counts toward the heart.
 */
export const openLight = (
  plants: ReadonlyArray<Pick<PlantRecord, 'x' | 'y' | 'radius'>>,
  unlocked: ReadonlySet<ZoneKey>
): Set<TileKey> =>
  computeLit(plants.filter((p) => unlocked.has(zoneOf(p.x, p.y))));

/**
 * Extra light radius for small groups. Kept at zero: the waking land sets the
 * season's pace now, and a bigger light only filled the open land faster,
 * leaving later seeds nowhere useful to grow. The season keeps the field so
 * the rule can return if a community ever needs it.
 */
export const lightBoost = (_activePlayers: number): number => 0;

export const zonesReachedByLight = (
  lit: ReadonlySet<TileKey>,
  unlocked: ReadonlySet<ZoneKey>
): ZoneKey[] => {
  const reached = new Set<ZoneKey>();
  for (const key of lit) {
    const { x, y } = parseTileKey(key);
    const zone = zoneOf(x, y);
    if (!unlocked.has(zone)) reached.add(zone);
  }
  return [...reached].sort();
};

export const isHeartLit = (world: World, lit: ReadonlySet<TileKey>): boolean =>
  lit.has(tileKey(world.heart.x, world.heart.y));

const chebyshev = (a: Tile, b: Tile): number =>
  Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

const distanceToRect = (
  t: Tile,
  r: { minX: number; minY: number; maxX: number; maxY: number }
): number => {
  const dx = t.x < r.minX ? r.minX - t.x : t.x > r.maxX ? t.x - r.maxX : 0;
  const dy = t.y < r.minY ? r.minY - t.y : t.y > r.maxY ? t.y - r.maxY : 0;
  return Math.max(dx, dy);
};

export const distanceToNextZone = (
  lit: ReadonlySet<TileKey>,
  unlocked: ReadonlySet<ZoneKey>
): number | null => {
  const tiles = [...lit].map(parseTileKey);
  let best: number | null = null;
  for (let zy = -WORLD_ZONE_RADIUS; zy <= WORLD_ZONE_RADIUS; zy++) {
    for (let zx = -WORLD_ZONE_RADIUS; zx <= WORLD_ZONE_RADIUS; zx++) {
      const zone = zoneKey(zx, zy);
      if (unlocked.has(zone)) continue;
      const rect = zoneBounds(zone);
      for (const t of tiles) {
        const d = distanceToRect(t, rect);
        if (best === null || d < best) best = d;
      }
    }
  }
  return best;
};

export const heartProgress = (
  world: World,
  lit: ReadonlySet<TileKey>
): number => {
  const origin = { x: 0, y: 0 };
  const d0 = chebyshev(origin, world.heart) - HEARTH_LIGHT_RADIUS;
  let d = Infinity;
  for (const key of lit)
    d = Math.min(d, chebyshev(parseTileKey(key), world.heart));
  if (d0 <= 0) return 1;
  return Math.min(1, Math.max(0, 1 - d / d0));
};

/** How many nights a zone takes to open once the light reaches it; outer rings take longer. */
export const wakeNightsFor = (zone: ZoneKey): number => {
  const { zx, zy } = parseZoneKey(zone);
  const ring = Math.max(Math.abs(zx), Math.abs(zy));
  return (
    ZONE_WAKE_NIGHTS[Math.min(ring, ZONE_WAKE_NIGHTS.length - 1)] ??
    ZONE_WAKE_NIGHTS.length
  );
};

/**
 * Closed zones the light has reached, each with the night it opens. A zone
 * first reached during `night` opens wakeNightsFor(zone) later; one that is
 * already waking keeps its date.
 */
export const wakeZones = (
  lit: ReadonlySet<TileKey>,
  unlocked: ReadonlySet<ZoneKey>,
  waking: readonly ZoneWake[],
  night: number
): ZoneWake[] => {
  const known = new Map(waking.map((w) => [w.zone, w.opensOn]));
  return zonesReachedByLight(lit, unlocked).map((zone) => ({
    zone,
    opensOn: known.get(zone) ?? night + wakeNightsFor(zone),
  }));
};

/** Nights until the next zone opens, or tiles of light still needed to reach one. */
export const nextZone = (
  lit: ReadonlySet<TileKey>,
  unlocked: ReadonlySet<ZoneKey>,
  waking: readonly ZoneWake[],
  night: number
): NextZone | null => {
  const wakes = wakeZones(lit, unlocked, waking, night);
  if (wakes.length > 0) {
    const opensOn = Math.min(...wakes.map((w) => w.opensOn));
    return { kind: 'wakes', nights: Math.max(1, opensOn - night) };
  }
  const tiles = distanceToNextZone(lit, unlocked);
  return tiles === null ? null : { kind: 'tiles', tiles };
};
