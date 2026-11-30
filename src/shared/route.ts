import { WORLD_MIN, WORLD_SIZE } from './config.ts';
import { canEnter } from './run.ts';
import type { RunCtx } from './run.ts';
import type { Dir, Tile } from './types.ts';
import { DIRS, inWorld, terrainAt, zoneOf, tileKey } from './world.ts';

export type BlockReason = 'edge' | 'locked' | 'rock' | 'tree' | 'water';

/** Why the explorer cannot step onto (x, y), or null when the tile is open. */
export const whyBlocked = (ctx: RunCtx, x: number, y: number): BlockReason | null => {
  if (!inWorld(x, y)) return 'edge';
  if (!ctx.unlocked.has(zoneOf(x, y))) return 'locked';
  if (canEnter(ctx, x, y)) return null;
  const t = terrainAt(ctx.world, x, y);
  return t === 'rock' || t === 'tree' || t === 'water' ? t : null;
};

/** A step into the dark weighs as much as this many steps in the light. */
const DARK_STEP_WEIGHT = 5;
const DIR_ORDER: readonly Dir[] = ['n', 'e', 's', 'w'];

const indexOf = (x: number, y: number): number => (y - WORLD_MIN) * WORLD_SIZE + (x - WORLD_MIN);

type Node = { cost: number; x: number; y: number };

const push = (heap: Node[], node: Node): void => {
  heap.push(node);
  let i = heap.length - 1;
  while (i > 0) {
    const parent = (i - 1) >> 1;
    const p = heap[parent];
    const c = heap[i];
    if (!p || !c || p.cost <= c.cost) break;
    heap[parent] = c;
    heap[i] = p;
    i = parent;
  }
};

const pop = (heap: Node[]): Node | undefined => {
  const top = heap[0];
  const last = heap.pop();
  if (heap.length === 0 || !last) return top;
  heap[0] = last;
  let i = 0;
  for (;;) {
    const l = i * 2 + 1;
    const r = l + 1;
    let min = i;
    const at = (k: number) => heap[k]?.cost ?? Number.POSITIVE_INFINITY;
    if (at(l) < at(min)) min = l;
    if (at(r) < at(min)) min = r;
    if (min === i) break;
    const a = heap[i];
    const b = heap[min];
    if (!a || !b) break;
    heap[i] = b;
    heap[min] = a;
    i = min;
  }
  return top;
};

/**
 * Steps from `from` to `to` for tap-to-walk, favouring lit tiles so a tap
 * does not spend oil the explorer could have kept. Null when the target
 * cannot be stood on or cannot be reached.
 */
export const planRoute = (ctx: RunCtx, from: Tile, to: Tile): Dir[] | null => {
  if (from.x === to.x && from.y === to.y) return [];
  if (!inWorld(from.x, from.y) || !canEnter(ctx, to.x, to.y)) return null;
  const cost = new Float64Array(WORLD_SIZE * WORLD_SIZE).fill(Number.POSITIVE_INFINITY);
  const via = new Int8Array(WORLD_SIZE * WORLD_SIZE).fill(-1);
  cost[indexOf(from.x, from.y)] = 0;
  const heap: Node[] = [{ cost: 0, x: from.x, y: from.y }];
  const target = indexOf(to.x, to.y);
  for (let node = pop(heap); node; node = pop(heap)) {
    const here = indexOf(node.x, node.y);
    if (node.cost > (cost[here] ?? 0)) continue;
    if (here === target) break;
    DIR_ORDER.forEach((dir, d) => {
      const nx = node.x + DIRS[dir].x;
      const ny = node.y + DIRS[dir].y;
      if (!canEnter(ctx, nx, ny)) return;
      const next = node.cost + (ctx.lit.has(tileKey(nx, ny)) ? 1 : DARK_STEP_WEIGHT);
      const ni = indexOf(nx, ny);
      if (next >= (cost[ni] ?? 0)) return;
      cost[ni] = next;
      via[ni] = d;
      push(heap, { cost: next, x: nx, y: ny });
    });
  }
  if (!Number.isFinite(cost[target] ?? Number.POSITIVE_INFINITY)) return null;
  const route: Dir[] = [];
  let x = to.x;
  let y = to.y;
  while (x !== from.x || y !== from.y) {
    const dir = DIR_ORDER[via[indexOf(x, y)] ?? -1];
    if (!dir) return null;
    route.push(dir);
    x -= DIRS[dir].x;
    y -= DIRS[dir].y;
  }
  return route.reverse();
};
