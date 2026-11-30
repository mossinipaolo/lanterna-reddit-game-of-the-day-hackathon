import type { MeView, StatsView } from '../../shared/api.ts';
import { GLOW_RANGE } from '../../shared/config.ts';
import { heroLine } from '../../shared/copy.ts';
import type { BlockReason } from '../../shared/route.ts';
import type {
  NextZone,
  NightState,
  PlantType,
  Rarity,
  ResultCard,
} from '../../shared/types.ts';
import type { HeartShift } from './heart.ts';

export const errorText = (error: string): string => {
  if (error === 'noSeason')
    return 'The garden is still asleep. Check back soon.';
  if (error === 'finale')
    return 'This season is complete. A new one begins soon.';
  return 'The lantern flickered. Try again in a moment.';
};

export const tonightNotes = (night: Pick<NightState, 'heroes'>): string[] =>
  night.heroes.map(heroLine);

const BLOCKED_COPY: Record<BlockReason, string> = {
  rock: 'A rock blocks the way',
  tree: 'The trees grow too thick here',
  water: 'Water — a root bridge could cross it',
  locked: 'Still dark beyond — grow the light to open this land',
  edge: 'The world ends here',
};

export const finaleLine = (heartLit: boolean): string =>
  heartLit
    ? 'The light reached the heart of the world'
    : 'The season closed before the light reached the heart';

export const blockedText = (reason: BlockReason): string =>
  BLOCKED_COPY[reason];

export const nextZoneText = (next: NextZone | null): string | null => {
  if (next === null) return null;
  if (next.kind === 'tiles')
    return `${next.tiles} ${next.tiles === 1 ? 'tile' : 'tiles'} to the next zone`;
  return next.nights === 1
    ? 'New land wakes fully next night'
    : `New land wakes fully in ${next.nights} nights`;
};

/** Said when a seed is dropped on land the light has not woken at all. */
export const CLOSED_LAND_TEXT = 'This land has not started to wake yet';

const PLANT_EFFECT: Record<PlantType, string> = {
  glowsprout: 'Lights the tiles right around it',
  lumenFern: 'Lights a small circle around it',
  beaconBloom: 'Lights a wide circle around it',
  oilberry: 'Tomorrow, everyone carries more oil',
  moonEye: "Tomorrow, rare seeds are marked on everyone's map",
  rootBridge: 'Tomorrow, roots bridge the water for everyone',
};

export const plantEffect = (plant: PlantType): string => PLANT_EFFECT[plant];

const RARITY_NAME: Record<Rarity, string> = {
  common: 'Common',
  uncommon: 'Uncommon',
  rare: 'Rare',
};

/** How a seed shows itself in the dark, for the legend. */
export const rarityText = (rarity: Rarity): string => {
  const range = GLOW_RANGE[rarity];
  return range === 0
    ? `${RARITY_NAME[rarity]} · seen only in your lantern's light`
    : `${RARITY_NAME[rarity]} · glows from ${range} tiles away`;
};

export const seedsLeftText = (n: number): string =>
  n === 0 ? 'All seeds planted' : `${n} ${n === 1 ? 'seed' : 'seeds'} to plant`;

const plural = (n: number, one: string, many: string): string =>
  n === 1 ? one : many;

export const resultHeadline = (result: ResultCard): string => {
  if (result.planted.length === 0) {
    return result.collected === 0
      ? 'The dark kept its seeds tonight'
      : 'Your seeds faded before they took root';
  }
  if (result.lightAdded > 0) {
    return `You lit ${result.lightAdded} new ${plural(result.lightAdded, 'tile', 'tiles')}`;
  }
  return `Your ${plural(result.planted.length, 'gift wakes', 'gifts wake')} with the next night`;
};

export type ResultStat = { value: string; label: string };

export const resultStats = (result: ResultCard): ResultStat[] => {
  const { current, best } = result.streak;
  const stats: ResultStat[] = [
    {
      value: String(result.collected),
      label: plural(result.collected, 'seed found', 'seeds found'),
    },
    {
      value: String(result.lightAdded),
      label: plural(result.lightAdded, 'tile lit', 'tiles lit'),
    },
    {
      value: String(current),
      label: best > current ? `night streak, best ${best}` : 'night streak',
    },
  ];
  if (result.rank !== null)
    stats.push({ value: `#${result.rank}`, label: 'this season' });
  return stats;
};

type StatsMe = NonNullable<StatsView['me']>;

const stat = (n: number, one: string, many: string): ResultStat => ({
  value: String(n),
  label: plural(n, one, many),
});

export const seasonStats = (me: StatsMe, keeperCount: number): ResultStat[] => {
  const s = me.season;
  return [
    stat(s.nights, 'night played', 'nights played'),
    stat(s.seeds, 'seed found', 'seeds found'),
    stat(s.plants, 'plant grown', 'plants grown'),
    stat(s.light, 'tile lit', 'tiles lit'),
    stat(s.gifts, 'gift given', 'gifts given'),
    me.rank === null
      ? { value: '-', label: 'not ranked yet' }
      : {
          value: `#${me.rank}`,
          label: `of ${keeperCount} ${plural(keeperCount, 'keeper', 'keepers')}`,
        },
  ];
};

export const allTimeStats = (me: StatsMe): ResultStat[] => {
  const a = me.allTime;
  return [
    stat(a.seasons, 'season', 'seasons'),
    stat(a.nights, 'night played', 'nights played'),
    stat(a.seeds, 'seed found', 'seeds found'),
    stat(a.plants, 'plant grown', 'plants grown'),
    stat(a.light, 'tile lit', 'tiles lit'),
    { value: String(me.streak?.best ?? 0), label: 'best night streak' },
  ];
};

export const keeperLight = (light: number): string =>
  `${light} ${plural(light, 'tile', 'tiles')}`;

/** Rounded down (with a hair of slack for float error) so 100% means lit. */
export const heartPercent = (progress: number): number =>
  Math.floor(progress * 100 + 1e-6);

export const heartMeterText = (progress: number): string =>
  progress >= 1
    ? 'The light reached the heart'
    : `${heartPercent(progress)}% of the way to the heart`;

export const heartShiftText = ({ before, after }: HeartShift): string => {
  if (after >= 1 && before < 1)
    return 'Your light reached the heart of the world';
  const from = heartPercent(before);
  const to = heartPercent(after);
  if (to > from)
    return `You carried the light from ${from}% to ${to}% of the way to the heart`;
  return heartMeterText(after);
};

export const FIRST_NIGHT_GOAL =
  "Take the lantern into the dark, gather glowing seeds, and plant them to grow everyone's light toward the heart of the world.";

/** The one-line goal, shown until the player has finished a night. */
export const goalLine = (me: MeView | null): string | null =>
  me?.streak ? null : FIRST_NIGHT_GOAL;
