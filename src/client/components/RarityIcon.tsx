import type { Rarity } from '../../shared/types.ts';
import { RARITY_COLOR } from '../render/palette.ts';

const PATHS: Record<Rarity, string> = {
  common: 'M12 5a7 7 0 1 1 0 14a7 7 0 1 1 0-14z',
  uncommon: 'M12 3l7 9l-7 9l-7-9z',
  rare: 'M12 2l2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6z',
};

export const RarityIcon = ({ rarity, size = 14 }: { rarity: Rarity; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    <path d={PATHS[rarity]} fill={RARITY_COLOR[rarity]} />
  </svg>
);
