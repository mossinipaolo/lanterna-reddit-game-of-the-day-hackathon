import { heartProgress, openLight } from '../../shared/light.ts';
import type { PlantRecord, World, ZoneKey } from '../../shared/types.ts';
import { tileKey } from '../../shared/world.ts';

export type HeartShift = { before: number; after: number };

/**
 * How far the light stood toward the heart without, then with, tonight's
 * plants. Only light growing in open land counts toward the heart.
 */
export const heartShift = (
  world: World,
  garden: readonly PlantRecord[],
  planted: readonly PlantRecord[],
  unlocked: ReadonlySet<ZoneKey>
): HeartShift => {
  const mine = new Set(planted.map((p) => tileKey(p.x, p.y)));
  const others = garden.filter((p) => !mine.has(tileKey(p.x, p.y)));
  return {
    before: heartProgress(world, openLight(others, unlocked)),
    after: heartProgress(world, openLight(garden, unlocked)),
  };
};
