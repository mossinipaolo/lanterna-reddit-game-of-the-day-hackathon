import { GAME_TITLE } from '../../shared/config.ts';
import { gardenerLabel, heroLine } from '../../shared/copy.ts';

export { heroLine };
import type { GiftHero, NightRecap } from '../../shared/types.ts';

export const nightTitle = (n: number): string => `Night ${n} · ${GAME_TITLE}`;

export const finaleTitle = (seasonId: number): string =>
  `Season ${seasonId} finale · ${GAME_TITLE}`;

const count = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

export const recapComment = (
  recap: NightRecap,
  heroes: readonly GiftHero[],
  heartLit: boolean
): string => {
  const lines = [
    `**Night ${recap.night} is over.**`,
    '',
    `- ${count(recap.players, 'gardener', 'gardeners')} explored the dark`,
    `- ${count(recap.rareFound, 'rare seed', 'rare seeds')} found`,
    `- ${count(recap.plants, 'new plant', 'new plants')} in the garden`,
  ];
  if (recap.newZones > 0) {
    lines.push(`- ${count(recap.newZones, 'zone', 'zones')} woke fully`);
  }
  const reached = recap.zonesReached ?? 0;
  if (reached > 0) {
    const explore = `- The light reached ${count(reached, 'new zone', 'new zones')}. Explore and plant there now`;
    lines.push(
      recap.reachedOpensOn === undefined
        ? `${explore}.`
        : `${explore}; ${reached === 1 ? 'it wakes' : 'they wake'} fully on night ${recap.reachedOpensOn}.`
    );
  }
  if (heroes.length > 0) lines.push('', ...heroes.map(heroLine));
  if (heartLit) lines.push('', 'The heart of the world is lit.');
  return lines.join('\n');
};

export const finaleComment = (
  top: ReadonlyArray<{ username: string; light: number }>,
  nights: number,
  heartLit: boolean
): string => {
  const lines = [
    heartLit
      ? `**The light has reached the heart of the world.** The season ends after ${count(nights, 'night', 'nights')}.`
      : `**The season closes before the light reached the heart.** It ran for ${count(nights, 'night', 'nights')}.`,
  ];
  if (top.length > 0) {
    lines.push('', 'Keepers who brought the most light:');
    top.forEach((t, i) =>
      lines.push(
        `${i + 1}. ${gardenerLabel(t.username)} — ${count(t.light, 'tile', 'tiles')}`
      )
    );
  }
  lines.push('', 'Thank you, gardeners. A new season begins soon.');
  return lines.join('\n');
};
