/** Rounded corners of a water tile, in canvas roundRect order: top-left, top-right, bottom-right, bottom-left. */
export type Corners = [boolean, boolean, boolean, boolean];

/**
 * A corner rounds only when neither neighbour beside it holds water, so lone
 * tiles become little ponds and touching tiles join into one shape.
 */
export const pondCorners = (
  isWater: (dx: number, dy: number) => boolean
): Corners => {
  const up = isWater(0, -1);
  const down = isWater(0, 1);
  const left = isWater(-1, 0);
  const right = isWater(1, 0);
  return [!up && !left, !up && !right, !down && !right, !down && !left];
};

/** Below this tile size (CSS pixels) tufts turn into noise, so small maps skip them. */
const TUFT_MIN_TILE = 12;

export const showsGrassTufts = (tileSize: number): boolean =>
  tileSize >= TUFT_MIN_TILE;

/** Smallest star, in CSS pixels, so the heart still reads on the small feed map. */
export const HEART_MIN_PX = 5;

export const heartSize = (tileSize: number): number =>
  Math.max(tileSize * 0.42, HEART_MIN_PX);

/** Two unrelated waves, so the lantern breathes without a visible rhythm. */
export const lanternFlicker = (timeMs: number): number =>
  0.9 + 0.06 * Math.sin(timeMs / 170) + 0.04 * Math.sin(timeMs / 53 + 1.3);
