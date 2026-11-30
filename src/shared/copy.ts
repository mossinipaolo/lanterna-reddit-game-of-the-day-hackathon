import { DEMO_GARDENER } from './config.ts';
import type { GiftHero } from './types.ts';

export const gardenerLabel = (username: string): string =>
  username === DEMO_GARDENER ? 'the founding gardeners' : `u/${username}`;

export const heroLine = (hero: GiftHero): string => {
  const others =
    hero.others > 0 ? ` and ${hero.others} ${hero.others === 1 ? 'other' : 'others'}` : '';
  const subject = `Thanks to ${gardenerLabel(hero.username)}${others}`;
  if (hero.kind === 'oil') {
    return `${subject}, tonight everyone has +${hero.strength} oil.`;
  }
  if (hero.kind === 'reveal') {
    const what = hero.strength === 1 ? 'a rare seed is' : `${hero.strength} rare seeds are`;
    return `${subject}, ${what} marked on tonight's map.`;
  }
  return `${subject}, a root bridge crosses the water tonight.`;
};
