import type { Rarity } from '../../shared/types.ts';

export const PALETTE = {
  night: '#0D1626',
  silhouette: '#142036',
  ground: '#16233A',
  grass: '#4E7A5E',
  rock: '#33445C',
  water: '#1B3550',
  lantern: '#F3C969',
  common: '#5EE6C8',
  uncommon: '#9DB7FF',
  rare: '#F28AC0',
  text: '#E9E4D4',
  textMuted: '#9FB2C8',
  oilEmpty: '#2A3550',
} as const;

export const RARITY_COLOR: Record<Rarity, string> = {
  common: PALETTE.common,
  uncommon: PALETTE.uncommon,
  rare: PALETTE.rare,
};
