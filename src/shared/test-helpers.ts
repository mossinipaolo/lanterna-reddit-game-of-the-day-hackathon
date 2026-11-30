import { WORLD_MAX, WORLD_MIN, WORLD_SIZE } from './config.ts';
import type { Terrain, World } from './types.ts';

/** All-grass world for tests: hearth at Chebyshev <= 1 from the origin, heart at (36, 0). */
export const flatWorld = (
  overrides: Array<[number, number, Terrain]> = []
): World => {
  const terrain: Terrain[] = [];
  for (let y = WORLD_MIN; y <= WORLD_MAX; y++) {
    for (let x = WORLD_MIN; x <= WORLD_MAX; x++) {
      terrain.push(
        Math.max(Math.abs(x), Math.abs(y)) <= 1 ? 'hearth' : 'grass'
      );
    }
  }
  for (const [x, y, t] of overrides) {
    terrain[(y - WORLD_MIN) * WORLD_SIZE + (x - WORLD_MIN)] = t;
  }
  return { seed: 0, heart: { x: 36, y: 0 }, terrain };
};
