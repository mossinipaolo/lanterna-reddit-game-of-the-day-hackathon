import { PLANTS } from './config.ts';
import type { PlantType, TileKey, World, ZoneKey } from './types.ts';
import { inWorld, terrainAt, tileKey, zoneOf } from './world.ts';

export type PlantCheckReason =
  'outside' | 'locked' | 'notGrass' | 'occupied' | 'dark';
export type PlantCheck = { ok: true } | { ok: false; reason: PlantCheckReason };

export const plantRadius = (plant: PlantType, boost: number): number => {
  const base = PLANTS[plant].radius;
  return base === 0 ? 0 : base + boost;
};

export const canPlant = (input: {
  world: World;
  lit: ReadonlySet<TileKey>;
  occupied: ReadonlySet<TileKey>;
  unlocked: ReadonlySet<ZoneKey>;
  x: number;
  y: number;
}): PlantCheck => {
  const { world, lit, occupied, unlocked, x, y } = input;
  if (!inWorld(x, y)) return { ok: false, reason: 'outside' };
  if (!unlocked.has(zoneOf(x, y))) return { ok: false, reason: 'locked' };
  if (terrainAt(world, x, y) !== 'grass')
    return { ok: false, reason: 'notGrass' };
  const key = tileKey(x, y);
  if (occupied.has(key)) return { ok: false, reason: 'occupied' };
  if (!lit.has(key)) return { ok: false, reason: 'dark' };
  return { ok: true };
};

export const lightGain = (
  before: ReadonlySet<TileKey>,
  after: ReadonlySet<TileKey>
): number => {
  let gain = 0;
  for (const key of after) if (!before.has(key)) gain++;
  return gain;
};
