import type { PlantDef, PlantType, Rarity } from './types.ts';

export const ZONE_SIZE = 12;
export const WORLD_ZONE_RADIUS = 3;
export const WORLD_MIN = -42;
export const WORLD_MAX = 41;
export const WORLD_SIZE = 84;

/**
 * Nights between the light first touching a closed zone and that zone opening
 * for planting, by ring of zones around the hearth (index 0 is the hearth's
 * own zone, the last ring holds the heart). Land near the hearth wakes fast,
 * so the first nights of a season have room to plant; land near the heart
 * wakes slowly. These waits, not the number of players, set how fast a
 * season can reach the heart: at the earliest on night 1 + 2 + 5 + 6 = 14.
 */
export const ZONE_WAKE_NIGHTS: readonly number[] = [0, 2, 5, 6];

export const HEARTH_LIGHT_RADIUS = 2;
export const LANTERN_RADIUS = 2;
export const BASE_OIL = 20;
export const MAX_PATH_STEPS = 300;

export const COMMON_SEEDS_PER_ZONE = 5;
export const UNCOMMON_SEEDS_PER_ZONE = 1;
export const RARE_SEEDS_PER_NIGHT = 2;

export const GLOW_RANGE: Record<Rarity, number> = {
  common: 0,
  uncommon: 4,
  rare: 7,
};

export const NIGHT_HOUR_UTC = 12;
export const DEMO_GARDENER = 'founding gardeners';
export const GAME_TITLE = 'Lanterna';

export const PLANTS: Record<PlantType, PlantDef> = {
  glowsprout: { name: 'Glowsprout', rarity: 'common', radius: 1, gift: null },
  lumenFern: { name: 'Lumen fern', rarity: 'common', radius: 2, gift: null },
  beaconBloom: {
    name: 'Beacon bloom',
    rarity: 'uncommon',
    radius: 3,
    gift: null,
  },
  oilberry: { name: 'Oilberry', rarity: 'rare', radius: 0, gift: 'oil' },
  moonEye: { name: 'Moon eye', rarity: 'rare', radius: 0, gift: 'reveal' },
  rootBridge: {
    name: 'Root bridge',
    rarity: 'rare',
    radius: 0,
    gift: 'bridge',
  },
};
