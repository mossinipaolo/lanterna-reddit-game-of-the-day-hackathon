import { MAX_PATH_STEPS } from './config.ts';
import type { Dir, SeedSpawn, Tile, TileKey, World, ZoneKey } from './types.ts';
import { DIRS, inWorld, isWalkable, terrainAt, tileKey, zoneOf } from './world.ts';

export type RunCtx = {
  world: World;
  lit: ReadonlySet<TileKey>;
  /** Zones explorers may walk in: open land and land that is waking (see explorableZones). */
  unlocked: ReadonlySet<ZoneKey>;
  bridges: ReadonlySet<TileKey>;
  seeds: readonly SeedSpawn[];
};

export type RunState = {
  pos: Tile;
  oil: number;
  collected: readonly string[];
  steps: number;
};

export type StepFailure = 'blocked' | 'noOil' | 'tooLong';
export type StepResult =
  | { ok: true; state: RunState; picked: SeedSpawn | null }
  | { ok: false; reason: StepFailure };
export type ReplayResult =
  | { ok: true; state: RunState; collected: SeedSpawn[] }
  | { ok: false; reason: StepFailure; atStep: number };

export const initialRunState = (oil: number): RunState => ({
  pos: { x: 0, y: 0 },
  oil,
  collected: [],
  steps: 0,
});

export const canEnter = (ctx: RunCtx, x: number, y: number): boolean => {
  if (!inWorld(x, y) || !ctx.unlocked.has(zoneOf(x, y))) return false;
  return isWalkable(terrainAt(ctx.world, x, y)) || ctx.bridges.has(tileKey(x, y));
};

export const stepCost = (ctx: RunCtx, x: number, y: number): number =>
  ctx.lit.has(tileKey(x, y)) ? 0 : 1;

export const step = (ctx: RunCtx, state: RunState, dir: Dir): StepResult => {
  if (state.steps >= MAX_PATH_STEPS) return { ok: false, reason: 'tooLong' };
  const d = DIRS[dir];
  const x = state.pos.x + d.x;
  const y = state.pos.y + d.y;
  if (!canEnter(ctx, x, y)) return { ok: false, reason: 'blocked' };
  const cost = stepCost(ctx, x, y);
  if (cost > state.oil) return { ok: false, reason: 'noOil' };
  const found = ctx.seeds.find((s) => s.x === x && s.y === y);
  const picked = found && !state.collected.includes(found.id) ? found : null;
  return {
    ok: true,
    picked,
    state: {
      pos: { x, y },
      oil: state.oil - cost,
      collected: picked ? [...state.collected, picked.id] : state.collected,
      steps: state.steps + 1,
    },
  };
};

export const replayPath = (ctx: RunCtx, oil: number, path: readonly Dir[]): ReplayResult => {
  let state = initialRunState(oil);
  const collected: SeedSpawn[] = [];
  for (let i = 0; i < path.length; i++) {
    const dir = path[i];
    if (dir === undefined) break;
    const r = step(ctx, state, dir);
    if (!r.ok) return { ok: false, reason: r.reason, atStep: i };
    if (r.picked) collected.push(r.picked);
    state = r.state;
  }
  return { ok: true, state, collected };
};
