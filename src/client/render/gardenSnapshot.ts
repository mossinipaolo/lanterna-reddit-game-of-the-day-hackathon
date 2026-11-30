import { LANTERN_RADIUS } from '../../shared/config.ts';
import { computeLit, isHeartLit, openLight } from '../../shared/light.ts';
import type { PlantRecord, TileKey, World, ZoneKey } from '../../shared/types.ts';
import { parseTileKey } from '../../shared/world.ts';
import type { Camera } from './camera.ts';
import { createRenderer } from './renderer.ts';

export type GardenSnapshotInput = {
  world: World;
  plants: readonly PlantRecord[];
  unlocked: ReadonlySet<ZoneKey>;
  timeMs: number;
  reducedMotion: boolean;
  /** Where the garden's centre sits, as a fraction of the height (0.5 = middle). */
  anchorY?: number;
};

const NO_TILES: ReadonlySet<TileKey> = new Set();
const NO_FADE: ReadonlyMap<TileKey, number> = new Map();

/** Frames the lit garden so it fills about 70% of the shorter side. */
const frameCamera = (
  lit: ReadonlySet<TileKey>,
  width: number,
  height: number,
  anchorY: number
): Camera => {
  let minX = 0;
  let maxX = 0;
  let minY = 0;
  let maxY = 0;
  for (const key of lit) {
    const { x, y } = parseTileKey(key);
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  const span = Math.max(maxX - minX + 1, maxY - minY + 1);
  const tileSize = Math.max(6, Math.min(56, Math.floor((0.7 * Math.min(width, height)) / span)));
  const shift = ((0.5 - anchorY) * height) / tileSize;
  return { cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 + shift, tileSize, width, height };
};

export const createGardenSnapshot = (canvas: HTMLCanvasElement) => {
  const renderer = createRenderer(canvas);
  let size = { width: 0, height: 0 };
  return {
    resize(width: number, height: number, dpr: number) {
      size = { width, height };
      renderer.resize(width, height, dpr);
    },
    draw(input: GardenSnapshotInput) {
      const lit = computeLit(input.plants);
      renderer.draw(
        {
          world: input.world,
          lit,
          heartLit: isHeartLit(
            input.world,
            openLight(input.plants, input.unlocked)
          ),
          unlocked: input.unlocked,
          bridges: NO_TILES,
          plants: input.plants,
          seeds: [],
          revealedSeedIds: new Set(),
          player: null,
          visited: NO_TILES,
          lanternRadius: LANTERN_RADIUS,
          plantable: null,
          selected: null,
          freshLight: NO_FADE,
          bump: null,
          bursts: [],
          guide: false,
          timeMs: input.timeMs,
          reducedMotion: input.reducedMotion,
        },
        frameCamera(lit, size.width, size.height, input.anchorY ?? 0.5)
      );
    },
  };
};
