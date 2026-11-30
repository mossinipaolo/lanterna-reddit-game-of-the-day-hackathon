import type { NightView } from '../../shared/api.ts';
import { LANTERN_RADIUS } from '../../shared/config.ts';
import { computeLit, isHeartLit, openLight } from '../../shared/light.ts';
import { explorableZones } from '../../shared/night.ts';
import type { Dir, PlantRecord, Tile, TileKey, World } from '../../shared/types.ts';
import type { Scene } from '../render/scene.ts';
import type { Burst } from './bursts.ts';
import type { Explore } from './useGame.ts';
import { runNightOf } from './useGame.ts';

const NO_TILES: ReadonlySet<TileKey> = new Set();
const NO_FADE: ReadonlyMap<TileKey, number> = new Map();

export const sceneFor = (input: {
  world: World;
  view: NightView;
  garden: PlantRecord[];
  explore: Explore | null;
  reducedMotion: boolean;
  plantable?: ReadonlySet<TileKey> | null;
  selected?: Tile | null;
  freshLight?: ReadonlyMap<TileKey, number>;
  bump?: { dir: Dir; at: number } | null;
  bursts?: readonly Burst[];
}): Scene => {
  const night = input.explore ? runNightOf(input.view) : input.view.night;
  const collected = new Set(input.explore?.state.collected ?? []);
  return {
    world: input.world,
    lit: computeLit(input.garden),
    heartLit: isHeartLit(
      input.world,
      openLight(input.garden, new Set(night.unlockedZones))
    ),
    // waking land is drawn like open land: dark, but there to explore
    unlocked: explorableZones(night),
    bridges: new Set(night.bridges),
    plants: input.garden,
    seeds: input.explore ? night.seeds.filter((s) => !collected.has(s.id)) : [],
    revealedSeedIds: new Set(night.revealedSeedIds),
    player: input.explore?.state.pos ?? null,
    visited: input.explore?.visited ?? NO_TILES,
    lanternRadius: LANTERN_RADIUS,
    plantable: input.plantable ?? null,
    selected: input.selected ?? null,
    freshLight: input.freshLight ?? NO_FADE,
    bump: input.bump ?? null,
    bursts: input.bursts ?? [],
    guide: true,
    timeMs: 0,
    reducedMotion: input.reducedMotion,
  };
};
