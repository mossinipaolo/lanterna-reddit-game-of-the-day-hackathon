import {
  WORLD_MAX,
  WORLD_MIN,
  WORLD_SIZE,
  WORLD_ZONE_RADIUS,
  ZONE_SIZE,
} from './config.ts';
import { createRng, hashSeed } from './rng.ts';
import type { Dir, Terrain, Tile, TileKey, World, ZoneKey } from './types.ts';

const HALF_ZONE = ZONE_SIZE / 2;

export const DIRS: Record<Dir, Tile> = {
  n: { x: 0, y: -1 },
  s: { x: 0, y: 1 },
  e: { x: 1, y: 0 },
  w: { x: -1, y: 0 },
};

export const tileKey = (x: number, y: number): TileKey => `${x},${y}`;

export const parseTileKey = (key: TileKey): Tile => {
  const [x = 0, y = 0] = key.split(',').map(Number);
  return { x, y };
};

export const zoneKey = (zx: number, zy: number): ZoneKey => `${zx},${zy}`;

export const parseZoneKey = (key: ZoneKey): { zx: number; zy: number } => {
  const [zx = 0, zy = 0] = key.split(',').map(Number);
  return { zx, zy };
};

const zoneCoord = (v: number): number =>
  Math.floor((v + HALF_ZONE) / ZONE_SIZE);

export const zoneOf = (x: number, y: number): ZoneKey =>
  zoneKey(zoneCoord(x), zoneCoord(y));

export const zoneBounds = (
  zone: ZoneKey
): { minX: number; minY: number; maxX: number; maxY: number } => {
  const { zx, zy } = parseZoneKey(zone);
  return {
    minX: zx * ZONE_SIZE - HALF_ZONE,
    minY: zy * ZONE_SIZE - HALF_ZONE,
    maxX: zx * ZONE_SIZE + HALF_ZONE - 1,
    maxY: zy * ZONE_SIZE + HALF_ZONE - 1,
  };
};

export const inWorld = (x: number, y: number): boolean =>
  x >= WORLD_MIN && x <= WORLD_MAX && y >= WORLD_MIN && y <= WORLD_MAX;

const indexOf = (x: number, y: number): number =>
  (y - WORLD_MIN) * WORLD_SIZE + (x - WORLD_MIN);

export const terrainAt = (
  world: World,
  x: number,
  y: number
): Terrain | null =>
  inWorld(x, y) ? (world.terrain[indexOf(x, y)] ?? null) : null;

export const isWalkable = (t: Terrain | null): boolean =>
  t === 'grass' || t === 'hearth';

const setTerrain = (
  terrain: Terrain[],
  x: number,
  y: number,
  t: Terrain
): void => {
  if (inWorld(x, y)) terrain[indexOf(x, y)] = t;
};

const ringZones = (ring: number): ZoneKey[] => {
  const zones: ZoneKey[] = [];
  for (let zy = -ring; zy <= ring; zy++) {
    for (let zx = -ring; zx <= ring; zx++) {
      if (Math.max(Math.abs(zx), Math.abs(zy)) === ring)
        zones.push(zoneKey(zx, zy));
    }
  }
  return zones;
};

const LAKE_STEPS: readonly Tile[] = Object.values(DIRS);

export const generateWorld = (seed: number): World => {
  const rng = createRng(hashSeed('world', seed));
  const { zx: hzx, zy: hzy } = parseZoneKey(
    rng.pick(ringZones(WORLD_ZONE_RADIUS))
  );
  const heart = { x: hzx * ZONE_SIZE, y: hzy * ZONE_SIZE };

  const terrain: Terrain[] = [];
  for (let y = WORLD_MIN; y <= WORLD_MAX; y++) {
    for (let x = WORLD_MIN; x <= WORLD_MAX; x++) {
      const roll = rng.next();
      terrain.push(roll < 0.07 ? 'rock' : roll < 0.16 ? 'tree' : 'grass');
    }
  }

  for (let zy = -WORLD_ZONE_RADIUS; zy <= WORLD_ZONE_RADIUS; zy++) {
    for (let zx = -WORLD_ZONE_RADIUS; zx <= WORLD_ZONE_RADIUS; zx++) {
      const b = zoneBounds(zoneKey(zx, zy));
      const lakes = rng.int(0, 2);
      for (let l = 0; l < lakes; l++) {
        let x = rng.int(b.minX, b.maxX);
        let y = rng.int(b.minY, b.maxY);
        const steps = rng.int(6, 14);
        for (let s = 0; s < steps; s++) {
          setTerrain(terrain, x, y, 'water');
          const d = rng.pick(LAKE_STEPS);
          x += d.x;
          y += d.y;
        }
      }
    }
  }

  for (let y = -2; y <= 2; y++) {
    for (let x = -2; x <= 2; x++) {
      setTerrain(
        terrain,
        x,
        y,
        Math.max(Math.abs(x), Math.abs(y)) <= 1 ? 'hearth' : 'grass'
      );
    }
  }
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++)
      setTerrain(terrain, heart.x + dx, heart.y + dy, 'grass');
  }

  return { seed, heart, terrain };
};
