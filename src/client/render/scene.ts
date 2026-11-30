import type {
  Dir,
  PlantRecord,
  SeedSpawn,
  Tile,
  TileKey,
  World,
  ZoneKey,
} from '../../shared/types.ts';
import type { Burst } from '../game/bursts.ts';

export type Scene = {
  world: World;
  lit: ReadonlySet<TileKey>;
  /** Whether light from open land has reached the heart (light in waking land does not count). */
  heartLit: boolean;
  unlocked: ReadonlySet<ZoneKey>;
  bridges: ReadonlySet<TileKey>;
  plants: readonly PlantRecord[];
  seeds: readonly SeedSpawn[];
  revealedSeedIds: ReadonlySet<string>;
  /** May hold fractional coordinates while the walk animation runs. */
  player: Tile | null;
  visited: ReadonlySet<TileKey>;
  lanternRadius: number;
  plantable: ReadonlySet<TileKey> | null;
  selected: Tile | null;
  /** Tiles that should fade in as new light (key -> start time in ms). */
  freshLight: ReadonlyMap<TileKey, number>;
  /** The explorer nudging against something it cannot cross (start time in ms). */
  bump: { dir: Dir; at: number } | null;
  bursts: readonly Burst[];
  /** Point the way to the heart of the world when it is off screen. */
  guide: boolean;
  timeMs: number;
  reducedMotion: boolean;
};
