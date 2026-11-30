import { WORLD_MAX, WORLD_MIN } from '../../shared/config.ts';
import type { Tile } from '../../shared/types.ts';

/** A touch that moves less than this is a tap. */
export const TAP_SLOP_PX = 10;
/** Only the finger's last moments decide how hard the map was flung. */
const VELOCITY_WINDOW_MS = 100;
/** A finger still for this long before lifting meant to stop, not to fling. */
const STOPPED_MS = 80;
/** How quickly a flung map slows down; larger glides further. */
const GLIDE_MS = 325;
/** Below this speed (px per ms) a glide stops. */
export const GLIDE_STOP_SPEED = 0.02;

export type Vec = { x: number; y: number };
export type Sample = { t: number; x: number; y: number };

const ZERO: Vec = { x: 0, y: 0 };

export const isTap = (dx: number, dy: number): boolean =>
  Math.hypot(dx, dy) < TAP_SLOP_PX;

const clamp = (v: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, v));

/** Where the view looks after dragging the map by (dx, dy) pixels: the map follows the finger. */
export const panFocus = (
  start: Tile,
  dx: number,
  dy: number,
  tileSize: number
): Tile => ({
  x: clamp(start.x - dx / tileSize, WORLD_MIN, WORLD_MAX),
  y: clamp(start.y - dy / tileSize, WORLD_MIN, WORLD_MAX),
});

/**
 * The finger's speed when it lifted, in px per ms, from its last moves; zero
 * if it rested for a moment before lifting. `samples` are the moves only, not
 * the lift itself, which repeats the last position and would read as a stop.
 */
export const releaseVelocity = (
  samples: readonly Sample[],
  upAt: number
): Vec => {
  const last = samples[samples.length - 1];
  if (!last || upAt - last.t > STOPPED_MS) return ZERO;
  const recent = samples.filter((s) => last.t - s.t <= VELOCITY_WINDOW_MS);
  const first = recent[0];
  if (!first || last.t <= first.t) return ZERO;
  const dt = last.t - first.t;
  return { x: (last.x - first.x) / dt, y: (last.y - first.y) / dt };
};

/**
 * One frame of a flung map coasting to a stop: how far it moves in `dt` ms
 * (in px, the way the finger was going) and how fast it is still going.
 */
export const glide = (
  velocity: Vec,
  dt: number
): { moved: Vec; velocity: Vec } => {
  if (Math.hypot(velocity.x, velocity.y) < GLIDE_STOP_SPEED)
    return { moved: ZERO, velocity: ZERO };
  const decay = Math.exp(-dt / GLIDE_MS);
  const travel = GLIDE_MS * (1 - decay);
  const next = { x: velocity.x * decay, y: velocity.y * decay };
  return {
    moved: { x: velocity.x * travel, y: velocity.y * travel },
    velocity: Math.hypot(next.x, next.y) < GLIDE_STOP_SPEED ? ZERO : next,
  };
};
