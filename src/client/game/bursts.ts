import type { Rarity } from '../../shared/types.ts';

/** A short flourish on the map: sparks when a seed is picked up, a ring when one is planted. */
export type Burst = {
  x: number;
  y: number;
  rarity: Rarity;
  kind: 'pickup' | 'bloom';
  /** Light radius of a planted seed, in tiles; the bloom ring grows to it. */
  radius: number;
  at: number;
};

export const PICKUP_MS = 700;
export const BLOOM_MS = 1100;
export const BURST_MS = Math.max(PICKUP_MS, BLOOM_MS);

export const addBurst = (bursts: readonly Burst[], burst: Burst): Burst[] => [
  ...bursts.filter((b) => burst.at - b.at < BURST_MS),
  burst,
];
