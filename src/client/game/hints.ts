import type { HintId } from '../../shared/types.ts';

export const HINT_COPY: Record<HintId, string> = {
  walk: 'Tap a tile to walk',
  glow: 'Seeds glow — rarer ones shine farther',
  oilLow: 'Your oil is running low',
  plant: 'Plant it where you want the light to grow',
};

export const OIL_LOW_AT = 5;

export const nextHint = (state: {
  phase: string;
  oil: number;
  seenSeedGlow: boolean;
  hintsSeen: readonly HintId[];
}): HintId | null => {
  const fresh = (id: HintId) => !state.hintsSeen.includes(id);
  if (state.phase === 'plant') return fresh('plant') ? 'plant' : null;
  if (state.phase !== 'explore') return null;
  if (fresh('walk')) return 'walk';
  if (state.oil <= OIL_LOW_AT && fresh('oilLow')) return 'oilLow';
  if (state.seenSeedGlow && fresh('glow')) return 'glow';
  return null;
};
