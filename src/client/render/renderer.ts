import { GLOW_RANGE, PLANTS } from '../../shared/config.ts';
import type { Rarity, Terrain, Tile } from '../../shared/types.ts';
import { inWorld, terrainAt, tileKey, zoneOf } from '../../shared/world.ts';
import { edgeMarker, visibleRange, worldToScreen } from './camera.ts';
import type { Camera } from './camera.ts';
import { PALETTE, RARITY_COLOR } from './palette.ts';
import { BLOOM_MS, PICKUP_MS } from '../game/bursts.ts';
import type { Burst } from '../game/bursts.ts';
import type { Scene } from './scene.ts';
import {
  heartSize,
  lanternFlicker,
  pondCorners,
  showsGrassTufts,
} from './shapes.ts';

export type Renderer = {
  draw(scene: Scene, camera: Camera): void;
  resize(width: number, height: number, dpr: number): void;
};

/** Land still closed to explorers is nearly black; open land you have not seen yet is dimly there. */
const LOCKED_ALPHA = 0.97;
const UNSEEN_ALPHA = 0.86;
const VISITED_ALPHA = 0.55;
const FADE_MS = 400;

const TERRAIN_FILL: Record<Terrain, string> = {
  grass: PALETTE.ground,
  rock: PALETTE.ground,
  tree: PALETTE.ground,
  water: PALETTE.water,
  hearth: PALETTE.ground,
};

const HEARTH_STONE = '#3A4256';
const HEARTH_STONE_LIT = '#7A6550';
const EMBER = '#E8743B';
const FLAME_CORE = '#FFF1C1';
/** Warm amber at the heart of the lantern's pool, so it reads as firelight, not grey. */
const LANTERN_WARM = '#F2A65A';
const SHORE = '#2A4865';

const context2d = (canvas: HTMLCanvasElement): CanvasRenderingContext2D => {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D is not available');
  return ctx;
};

const distance = (a: Tile, x: number, y: number): number =>
  Math.hypot(a.x - x, a.y - y);

export const drawSeedShape = (
  ctx: CanvasRenderingContext2D,
  rarity: Rarity,
  cx: number,
  cy: number,
  size: number
): void => {
  ctx.fillStyle = RARITY_COLOR[rarity];
  ctx.beginPath();
  if (rarity === 'common') {
    ctx.arc(cx, cy, size * 0.55, 0, Math.PI * 2);
  } else if (rarity === 'uncommon') {
    ctx.moveTo(cx, cy - size * 0.75);
    ctx.lineTo(cx + size * 0.6, cy);
    ctx.lineTo(cx, cy + size * 0.75);
    ctx.lineTo(cx - size * 0.6, cy);
    ctx.closePath();
  } else {
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? size * 0.9 : size * 0.3;
      const a = (Math.PI / 4) * i - Math.PI / 2;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }
  ctx.fill();
};

const hexAlpha = (strength: number): string =>
  Math.round(Math.min(1, Math.max(0, strength)) * 255)
    .toString(16)
    .padStart(2, '0');

const glow = (
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color: string,
  strength: number
): void => {
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
  g.addColorStop(0, `${color}${hexAlpha(strength)}`);
  g.addColorStop(1, `${color}00`);
  ctx.fillStyle = g;
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
};

/** Stone ring and ember bed around the origin, drawn under the darkness. */
const drawHearthBed = (
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  ts: number
): void => {
  const embers = ctx.createRadialGradient(cx, cy, 0, cx, cy, ts * 0.9);
  embers.addColorStop(0, `${EMBER}88`);
  embers.addColorStop(0.6, `${EMBER}22`);
  embers.addColorStop(1, `${EMBER}00`);
  ctx.fillStyle = embers;
  ctx.beginPath();
  ctx.arc(cx, cy, ts * 0.9, 0, Math.PI * 2);
  ctx.fill();
  const stones = 9;
  for (let i = 0; i < stones; i++) {
    const a = (Math.PI * 2 * i) / stones + 0.3;
    const sx = cx + Math.cos(a) * ts * 1.05;
    const sy = cy + Math.sin(a) * ts * 0.95;
    const w = ts * (0.2 + ((i * 37) % 7) * 0.01);
    const along = a + Math.PI / 2;
    ctx.fillStyle = HEARTH_STONE;
    ctx.beginPath();
    ctx.ellipse(sx, sy, w * 1.15, w * 0.85, along, 0, Math.PI * 2);
    ctx.fill();
    // firelight catches the inner face of each stone
    ctx.fillStyle = HEARTH_STONE_LIT;
    ctx.beginPath();
    ctx.ellipse(
      sx - Math.cos(a) * w * 0.45,
      sy - Math.sin(a) * w * 0.45,
      w * 0.8,
      w * 0.3,
      along,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }
};

const flameShape = (
  ctx: CanvasRenderingContext2D,
  cx: number,
  base: number,
  width: number,
  height: number,
  sway: number
): void => {
  const tipX = cx + sway;
  const tipY = base - height;
  ctx.beginPath();
  ctx.moveTo(cx - width, base);
  ctx.bezierCurveTo(
    cx - width * 1.1,
    base - height * 0.45,
    tipX - width * 0.35,
    tipY + height * 0.3,
    tipX,
    tipY
  );
  ctx.bezierCurveTo(
    tipX + width * 0.35,
    tipY + height * 0.3,
    cx + width * 1.1,
    base - height * 0.45,
    cx + width,
    base
  );
  ctx.quadraticCurveTo(cx, base + width * 0.6, cx - width, base);
  ctx.closePath();
};

/** The hearth fire, drawn above the darkness so it always reads as the source of light. */
const drawFlame = (
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  ts: number,
  timeMs: number,
  still: boolean
): void => {
  const t = still ? 0 : timeMs;
  const flicker = 1 + 0.09 * Math.sin(t / 95) + 0.05 * Math.sin(t / 41 + 1.3);
  const sway = ts * 0.06 * Math.sin(t / 210);
  const base = cy + ts * 0.28;
  const outer = ctx.createLinearGradient(cx, base, cx, base - ts * 1.05);
  outer.addColorStop(0, EMBER);
  outer.addColorStop(0.55, PALETTE.lantern);
  outer.addColorStop(1, `${PALETTE.lantern}00`);
  ctx.fillStyle = outer;
  flameShape(ctx, cx, base, ts * 0.3, ts * 1.0 * flicker, sway);
  ctx.fill();
  ctx.fillStyle = FLAME_CORE;
  flameShape(ctx, cx, base, ts * 0.14, ts * 0.5 * flicker, sway * 0.6);
  ctx.fill();
};

const GUIDE_INSETS = { top: 76, right: 26, bottom: 116, left: 26 };

const starPath = (
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number
): void => {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI / 4) * i - Math.PI / 2;
    const d = i % 2 === 0 ? r * (i % 4 === 0 ? 1.25 : 0.9) : r * 0.28;
    const px = cx + Math.cos(a) * d;
    const py = cy + Math.sin(a) * d;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
};

/** The heart of the world: a dim star glimmering through the dark until the light reaches it. */
const drawHeart = (
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  ts: number,
  lit: boolean,
  pulse: number
): void => {
  const r = heartSize(ts);
  ctx.globalCompositeOperation = 'lighter';
  glow(
    ctx,
    cx,
    cy,
    Math.max(ts * (lit ? 3.2 : 1.6), r * 4),
    PALETTE.lantern,
    lit ? 0.5 : 0.18 * pulse
  );
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = lit
    ? FLAME_CORE
    : `${PALETTE.lantern}${hexAlpha(0.35 + 0.25 * pulse)}`;
  starPath(ctx, cx, cy, r);
  ctx.fill();
  if (!lit) {
    ctx.strokeStyle = `${PALETTE.lantern}${hexAlpha(0.5 * pulse)}`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.65, 0, Math.PI * 2);
    ctx.stroke();
  }
};

/** A small badge on the screen edge pointing toward the heart. */
const drawHeartMarker = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  pulse: number
): void => {
  ctx.fillStyle = `${PALETTE.night}d0`;
  ctx.beginPath();
  ctx.arc(x, y, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = `${PALETTE.lantern}${hexAlpha(0.35 + 0.35 * pulse)}`;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = PALETTE.lantern;
  starPath(ctx, x, y, 6);
  ctx.fill();
  const tipX = x + Math.cos(angle) * 23;
  const tipY = y + Math.sin(angle) * 23;
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.lineTo(
    tipX - Math.cos(angle - 0.55) * 8,
    tipY - Math.sin(angle - 0.55) * 8
  );
  ctx.lineTo(
    tipX - Math.cos(angle + 0.55) * 8,
    tipY - Math.sin(angle + 0.55) * 8
  );
  ctx.closePath();
  ctx.fill();
  ctx.font = "500 10px 'Bricolage Grotesque', system-ui, sans-serif";
  ctx.textAlign = 'center';
  ctx.fillStyle = `${PALETTE.lantern}${hexAlpha(0.6 + 0.3 * pulse)}`;
  // Keep the label on the side away from the arrow.
  const below = Math.sin(angle) < 0.3;
  ctx.textBaseline = below ? 'top' : 'bottom';
  ctx.fillText('heart', x, below ? y + 18 : y - 18);
};

/** Stable per-tile noise so decoration never flickers between frames. */
const tileHash = (x: number, y: number): number => {
  let h = Math.imul(x, 73856093) ^ Math.imul(y, 19349663);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
};

const GROUND_ALT = '#17243B';
const TREE_CANOPY = '#173230';
const TREE_LIGHT = '#21463F';
const TREE_TRUNK = '#1B1A22';
const ROCK_DARK = '#28364D';
const ROCK_LIGHT = '#4A5D78';
const CLOAK = '#D9D2BE';
const CLOAK_SHADE = '#B3AB95';

const drawGrassTuft = (
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  ts: number,
  h: number
): void => {
  const bx = sx + ts * (0.25 + ((h >>> 4) % 50) / 100);
  const by = sy + ts * (0.55 + ((h >>> 10) % 30) / 100);
  ctx.strokeStyle = PALETTE.grass;
  ctx.lineWidth = Math.max(1, ts * 0.035);
  ctx.beginPath();
  for (const lean of [-0.12, 0.02, 0.14]) {
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(
      bx + ts * lean * 0.4,
      by - ts * 0.12,
      bx + ts * lean,
      by - ts * 0.2
    );
  }
  ctx.stroke();
};

const drawRock = (
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  ts: number,
  h: number
): void => {
  const cx = sx + ts * (0.45 + (h % 10) / 100);
  const cy = sy + ts * 0.58;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + ts * 0.14, ts * 0.32, ts * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = ROCK_DARK;
  ctx.beginPath();
  ctx.ellipse(cx, cy, ts * 0.33, ts * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = ROCK_LIGHT;
  ctx.beginPath();
  ctx.ellipse(
    cx - ts * 0.08,
    cy - ts * 0.08,
    ts * 0.17,
    ts * 0.1,
    -0.3,
    0,
    Math.PI * 2
  );
  ctx.fill();
  if (h % 3 === 0) {
    ctx.fillStyle = ROCK_DARK;
    ctx.beginPath();
    ctx.ellipse(
      cx + ts * 0.3,
      cy + ts * 0.1,
      ts * 0.12,
      ts * 0.09,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }
};

const drawTree = (
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  ts: number,
  h: number
): void => {
  const cx = sx + ts / 2 + ts * (((h >>> 3) % 10) - 5) * 0.01;
  const cy = sy + ts * 0.42;
  ctx.fillStyle = TREE_TRUNK;
  ctx.fillRect(cx - ts * 0.05, cy + ts * 0.15, ts * 0.1, ts * 0.3);
  ctx.fillStyle = TREE_CANOPY;
  ctx.beginPath();
  ctx.arc(cx - ts * 0.17, cy + ts * 0.06, ts * 0.24, 0, Math.PI * 2);
  ctx.arc(cx + ts * 0.18, cy + ts * 0.08, ts * 0.23, 0, Math.PI * 2);
  ctx.arc(cx, cy - ts * 0.12, ts * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = TREE_LIGHT;
  ctx.beginPath();
  ctx.arc(cx - ts * 0.08, cy - ts * 0.2, ts * 0.12, 0, Math.PI * 2);
  ctx.fill();
};

/** Water as ponds: rounded where it meets land, with a pale shore line. */
const drawPond = (
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  ts: number,
  isWater: (dx: number, dy: number) => boolean
): void => {
  const corners = pondCorners(isWater);
  const r = ts * 0.42;
  const inset = Math.max(1, ts * 0.07);
  const size = ts + 0.5;
  ctx.fillStyle = SHORE;
  ctx.beginPath();
  ctx.roundRect(
    sx,
    sy,
    size,
    size,
    corners.map((round) => (round ? r : 0))
  );
  ctx.fill();
  const left = isWater(-1, 0) ? 0 : inset;
  const top = isWater(0, -1) ? 0 : inset;
  const right = isWater(1, 0) ? 0 : inset;
  const bottom = isWater(0, 1) ? 0 : inset;
  const inner = Math.max(0, r - inset);
  ctx.fillStyle = PALETTE.water;
  ctx.beginPath();
  ctx.roundRect(
    sx + left,
    sy + top,
    size - left - right,
    size - top - bottom,
    corners.map((round) => (round ? inner : 0))
  );
  ctx.fill();
};

/** A hooded gardener carrying a lantern on a short pole; returns where the lantern hangs. */
const drawExplorer = (
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  ts: number,
  timeMs: number,
  still: boolean
): Tile => {
  const sway = still ? 0 : Math.sin(timeMs / 420) * ts * 0.025;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + ts * 0.3, ts * 0.2, ts * 0.06, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = CLOAK;
  ctx.beginPath();
  ctx.moveTo(cx, cy - ts * 0.24);
  ctx.quadraticCurveTo(
    cx + ts * 0.22,
    cy + ts * 0.02,
    cx + ts * 0.18,
    cy + ts * 0.29
  );
  ctx.lineTo(cx - ts * 0.18, cy + ts * 0.29);
  ctx.quadraticCurveTo(cx - ts * 0.22, cy + ts * 0.02, cx, cy - ts * 0.24);
  ctx.fill();
  ctx.fillStyle = CLOAK_SHADE;
  ctx.beginPath();
  ctx.moveTo(cx - ts * 0.02, cy - ts * 0.05);
  ctx.quadraticCurveTo(
    cx - ts * 0.18,
    cy + ts * 0.1,
    cx - ts * 0.16,
    cy + ts * 0.29
  );
  ctx.lineTo(cx - ts * 0.04, cy + ts * 0.29);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = CLOAK;
  ctx.beginPath();
  ctx.arc(cx, cy - ts * 0.2, ts * 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2E3142';
  ctx.beginPath();
  ctx.arc(cx + ts * 0.03, cy - ts * 0.18, ts * 0.06, 0, Math.PI * 2);
  ctx.fill();
  const lx = cx + ts * 0.27 + sway;
  const ly = cy - ts * 0.05;
  ctx.strokeStyle = '#8A7A60';
  ctx.lineWidth = Math.max(1, ts * 0.035);
  ctx.beginPath();
  ctx.moveTo(cx + ts * 0.1, cy + ts * 0.06);
  ctx.lineTo(lx, ly - ts * 0.08);
  ctx.stroke();
  ctx.fillStyle = PALETTE.lantern;
  ctx.beginPath();
  ctx.roundRect(lx - ts * 0.05, ly - ts * 0.07, ts * 0.1, ts * 0.13, ts * 0.03);
  ctx.fill();
  ctx.fillStyle = FLAME_CORE;
  ctx.beginPath();
  ctx.arc(lx, ly - ts * 0.005, ts * 0.025, 0, Math.PI * 2);
  ctx.fill();
  return { x: lx, y: ly };
};

const easeOut = (t: number): number => 1 - (1 - t) * (1 - t) * (1 - t);

/** Sparks when a seed is picked up, an expanding ring of light when one is planted. */
const drawBurst = (
  ctx: CanvasRenderingContext2D,
  burst: Burst,
  cx: number,
  cy: number,
  ts: number,
  timeMs: number
): void => {
  const duration = burst.kind === 'pickup' ? PICKUP_MS : BLOOM_MS;
  const t = (timeMs - burst.at) / duration;
  if (t < 0 || t >= 1) return;
  const color = RARITY_COLOR[burst.rarity];
  const e = easeOut(t);
  const fade = 1 - t;
  if (burst.kind === 'pickup') {
    glow(ctx, cx, cy, ts * (0.7 + e), color, 0.65 * fade);
    ctx.strokeStyle = `${color}${hexAlpha(fade)}`;
    ctx.lineWidth = Math.max(1, ts * 0.09 * fade);
    ctx.beginPath();
    ctx.arc(cx, cy, ts * (0.25 + 0.9 * e), 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = `${color}${hexAlpha(fade)}`;
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI / 4) * i + 0.4;
      const d = ts * (0.2 + 1.2 * e);
      ctx.beginPath();
      ctx.arc(
        cx + Math.cos(a) * d,
        cy + Math.sin(a) * d - ts * 0.3 * e,
        ts * 0.1 * fade + 0.8,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
    return;
  }
  glow(ctx, cx, cy, ts * (0.8 + 0.6 * (1 - e)), color, 0.7 * fade);
  for (const lag of [0, 0.18]) {
    const k = Math.max(0, Math.min(1, (t - lag) / (1 - lag)));
    if (k <= 0) continue;
    ctx.strokeStyle = `${color}${hexAlpha(0.8 * (1 - k))}`;
    ctx.lineWidth = Math.max(1, ts * 0.1 * (1 - k));
    ctx.beginPath();
    ctx.arc(
      cx,
      cy,
      ts * (0.3 + (burst.radius + 0.5) * easeOut(k)),
      0,
      Math.PI * 2
    );
    ctx.stroke();
  }
};

export const createRenderer = (canvas: HTMLCanvasElement): Renderer => {
  const ctx = context2d(canvas);
  const darkCanvas = document.createElement('canvas');
  const dark = context2d(darkCanvas);
  let dpr = 1;
  let cssWidth = canvas.clientWidth;
  let cssHeight = canvas.clientHeight;

  const resize = (width: number, height: number, ratio: number) => {
    dpr = ratio;
    cssWidth = width;
    cssHeight = height;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  };

  const draw = (scene: Scene, cam: Camera) => {
    const ts = cam.tileSize;
    const range = visibleRange(cam);
    const pulse = scene.reducedMotion
      ? 1
      : 0.85 + 0.15 * Math.sin(scene.timeMs / 600);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = PALETTE.night;
    ctx.fillRect(0, 0, cssWidth, cssHeight);

    // 1. terrain
    const tufts = showsGrassTufts(ts);
    for (let y = range.minY; y <= range.maxY; y++) {
      for (let x = range.minX; x <= range.maxX; x++) {
        if (!inWorld(x, y) || !scene.unlocked.has(zoneOf(x, y))) continue;
        const t = terrainAt(scene.world, x, y);
        if (!t) continue;
        const { sx, sy } = worldToScreen(cam, x, y);
        const h = tileHash(x, y);
        ctx.fillStyle =
          t === 'water'
            ? PALETTE.ground
            : h % 5 === 0
              ? GROUND_ALT
              : TERRAIN_FILL[t];
        ctx.fillRect(sx, sy, ts + 0.5, ts + 0.5);
        if (t === 'grass' && tufts && h % 100 < 38) {
          drawGrassTuft(ctx, sx, sy, ts, h);
        } else if (t === 'rock') {
          drawRock(ctx, sx, sy, ts, h);
        } else if (t === 'tree') {
          drawTree(ctx, sx, sy, ts, h);
        } else if (t === 'water') {
          drawPond(
            ctx,
            sx,
            sy,
            ts,
            (dx, dy) => terrainAt(scene.world, x + dx, y + dy) === 'water'
          );
          const phase = scene.reducedMotion
            ? 0
            : scene.timeMs / 900 + (x * 3 + y * 5);
          ctx.strokeStyle = `${PALETTE.uncommon}${hexAlpha(0.18 + 0.12 * Math.sin(phase))}`;
          ctx.lineWidth = Math.max(1, ts * 0.04);
          ctx.beginPath();
          const off = ((x * 11 + y * 7) % 3) * ts * 0.12;
          ctx.moveTo(sx + ts * 0.18 + off, sy + ts * 0.38);
          ctx.lineTo(sx + ts * 0.48 + off, sy + ts * 0.38);
          ctx.moveTo(sx + ts * 0.42 - off, sy + ts * 0.66);
          ctx.lineTo(sx + ts * 0.78 - off, sy + ts * 0.66);
          ctx.stroke();
        }
        if (scene.bridges.has(tileKey(x, y))) {
          ctx.strokeStyle = '#7A6448';
          ctx.lineWidth = Math.max(1, ts * 0.08);
          for (let i = 1; i < 4; i++) {
            ctx.beginPath();
            ctx.moveTo(sx + (ts * i) / 4, sy + ts * 0.15);
            ctx.lineTo(sx + (ts * i) / 4, sy + ts * 0.85);
            ctx.stroke();
          }
        }
      }
    }

    const hearthAt = worldToScreen(cam, 0, 0);
    const hearthX = hearthAt.sx + ts / 2;
    const hearthY = hearthAt.sy + ts / 2;
    drawHearthBed(ctx, hearthX, hearthY, ts);

    // 2. plants
    const inRange = (t: Tile) =>
      t.x >= range.minX &&
      t.x <= range.maxX &&
      t.y >= range.minY &&
      t.y <= range.maxY;
    for (const p of scene.plants) {
      if (!inRange(p)) continue;
      const { sx, sy } = worldToScreen(cam, p.x, p.y);
      const rarity = PLANTS[p.plant].rarity;
      ctx.strokeStyle = PALETTE.grass;
      ctx.lineWidth = Math.max(1.5, ts * 0.06);
      ctx.beginPath();
      ctx.moveTo(sx + ts / 2, sy + ts * 0.85);
      ctx.lineTo(sx + ts / 2, sy + ts * 0.45);
      ctx.stroke();
      drawSeedShape(ctx, rarity, sx + ts / 2, sy + ts * 0.38, ts * 0.22);
    }

    // 3. seeds that can be seen clearly
    const player = scene.player;
    const seedVisible = (x: number, y: number, id: string) =>
      scene.lit.has(tileKey(x, y)) ||
      scene.revealedSeedIds.has(id) ||
      (player !== null && distance(player, x, y) <= scene.lanternRadius + 0.5);
    for (const s of scene.seeds) {
      if (!inRange(s) || !seedVisible(s.x, s.y, s.id)) continue;
      const { sx, sy } = worldToScreen(cam, s.x, s.y);
      drawSeedShape(
        ctx,
        PLANTS[s.plant].rarity,
        sx + ts / 2,
        sy + ts / 2,
        ts * 0.28
      );
    }

    // 4. darkness: one pixel per tile, scaled up with smoothing for soft edges
    const cols = range.maxX - range.minX + 1;
    const rows = range.maxY - range.minY + 1;
    if (darkCanvas.width !== cols || darkCanvas.height !== rows) {
      darkCanvas.width = cols;
      darkCanvas.height = rows;
    }
    const image = dark.createImageData(cols, rows);
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const x = range.minX + col;
        const y = range.minY + row;
        const key = tileKey(x, y);
        let alpha = LOCKED_ALPHA;
        if (scene.unlocked.has(zoneOf(x, y)) && inWorld(x, y)) {
          alpha = UNSEEN_ALPHA;
          if (scene.lit.has(key)) {
            const start = scene.freshLight.get(key);
            alpha =
              start === undefined || scene.reducedMotion
                ? 0
                : UNSEEN_ALPHA *
                  Math.max(0, 1 - (scene.timeMs - start) / FADE_MS);
          } else if (player) {
            const d = distance(player, x, y);
            if (d <= scene.lanternRadius) alpha = 0;
            else if (d <= scene.lanternRadius + 1) alpha = 0.5;
            else if (scene.visited.has(key)) alpha = VISITED_ALPHA;
          } else if (scene.visited.has(key)) {
            alpha = VISITED_ALPHA;
          }
        }
        const i = (row * cols + col) * 4;
        image.data[i] = 13;
        image.data[i + 1] = 22;
        image.data[i + 2] = 38;
        image.data[i + 3] = Math.round(alpha * 255);
      }
    }
    dark.putImageData(image, 0, 0);
    const origin = worldToScreen(cam, range.minX, range.minY);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(darkCanvas, origin.sx, origin.sy, cols * ts, rows * ts);

    // the frontier: a faint dashed line where open land meets land still closed to the dark
    if (scene.guide) {
      ctx.strokeStyle = `${PALETTE.lantern}38`;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 5]);
      for (let y = range.minY; y <= range.maxY; y++) {
        for (let x = range.minX; x <= range.maxX; x++) {
          if (!inWorld(x, y) || !scene.unlocked.has(zoneOf(x, y))) continue;
          const { sx, sy } = worldToScreen(cam, x, y);
          const edges: Array<[number, number, number, number, number, number]> =
            [
              [x + 1, y, sx + ts, sy, sx + ts, sy + ts],
              [x - 1, y, sx, sy, sx, sy + ts],
              [x, y + 1, sx, sy + ts, sx + ts, sy + ts],
              [x, y - 1, sx, sy, sx + ts, sy],
            ];
          for (const [nx, ny, x1, y1, x2, y2] of edges) {
            if (inWorld(nx, ny) && scene.unlocked.has(zoneOf(nx, ny))) continue;
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();
          }
        }
      }
      ctx.setLineDash([]);
    }

    // 5. glows
    ctx.globalCompositeOperation = 'lighter';
    const fire = scene.reducedMotion
      ? 1
      : 0.92 + 0.08 * Math.sin(scene.timeMs / 130);
    glow(ctx, hearthX, hearthY, ts * 3.4, PALETTE.lantern, 0.2 * fire);
    glow(ctx, hearthX, hearthY, ts * 1.4, EMBER, 0.28 * fire);
    for (const p of scene.plants) {
      if (!inRange(p)) continue;
      const { sx, sy } = worldToScreen(cam, p.x, p.y);
      const color = RARITY_COLOR[PLANTS[p.plant].rarity];
      if (p.radius > 0)
        glow(
          ctx,
          sx + ts / 2,
          sy + ts / 2,
          ts * (p.radius + 0.9),
          color,
          0.1 * pulse
        );
      glow(
        ctx,
        sx + ts / 2,
        sy + ts * 0.38,
        ts * (0.7 + p.radius * 0.25),
        color,
        0.28 * pulse
      );
    }
    for (const s of scene.seeds) {
      if (!inRange(s)) continue;
      const rarity = PLANTS[s.plant].rarity;
      const near =
        player !== null && distance(player, s.x, s.y) <= GLOW_RANGE[rarity];
      if (!near && !seedVisible(s.x, s.y, s.id)) continue;
      const { sx, sy } = worldToScreen(cam, s.x, s.y);
      const strength =
        rarity === 'rare' ? 0.55 : rarity === 'uncommon' ? 0.4 : 0.25;
      glow(
        ctx,
        sx + ts / 2,
        sy + ts / 2,
        ts * 0.9,
        RARITY_COLOR[rarity],
        strength * pulse
      );
    }
    const flicker = scene.reducedMotion ? 1 : lanternFlicker(scene.timeMs);
    if (player) {
      const p = worldToScreen(cam, player.x, player.y);
      glow(
        ctx,
        p.sx + ts / 2,
        p.sy + ts / 2,
        ts * (scene.lanternRadius + 1.4),
        PALETTE.lantern,
        0.24 * flicker
      );
      glow(
        ctx,
        p.sx + ts / 2,
        p.sy + ts / 2,
        ts * (scene.lanternRadius * 0.7 + 0.6),
        LANTERN_WARM,
        0.16 * flicker
      );
    }
    if (!scene.reducedMotion) {
      for (const b of scene.bursts) {
        const { sx, sy } = worldToScreen(cam, b.x, b.y);
        drawBurst(ctx, b, sx + ts / 2, sy + ts / 2, ts, scene.timeMs);
      }
    }
    ctx.globalCompositeOperation = 'source-over';
    drawFlame(ctx, hearthX, hearthY, ts, scene.timeMs, scene.reducedMotion);

    // the heart of the world, or the way to it
    const heart = scene.world.heart;
    const heartLit = scene.heartLit;
    const slow = scene.reducedMotion
      ? 1
      : 0.5 + 0.5 * Math.sin(scene.timeMs / 700);
    const heartAt = worldToScreen(cam, heart.x, heart.y);
    if (inRange(heart))
      drawHeart(
        ctx,
        heartAt.sx + ts / 2,
        heartAt.sy + ts / 2,
        ts,
        heartLit,
        slow
      );
    if (scene.guide) {
      const marker = edgeMarker(cam, heart, GUIDE_INSETS);
      if (marker)
        drawHeartMarker(ctx, marker.sx, marker.sy, marker.angle, slow);
    }

    // 6. planting overlay: a soft seed-bed mark on every tile that can take a seed
    if (scene.plantable) {
      const breath = scene.reducedMotion
        ? 1
        : 0.75 + 0.25 * Math.sin(scene.timeMs / 500);
      for (const key of scene.plantable) {
        const [px = 0, py = 0] = key.split(',').map(Number);
        if (!inRange({ x: px, y: py })) continue;
        const { sx, sy } = worldToScreen(cam, px, py);
        ctx.fillStyle = `${PALETTE.common}${hexAlpha(0.6 * breath)}`;
        ctx.beginPath();
        ctx.arc(
          sx + ts / 2,
          sy + ts / 2,
          Math.max(1.5, ts * 0.07),
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
    }
    if (scene.selected) {
      const { sx, sy } = worldToScreen(cam, scene.selected.x, scene.selected.y);
      ctx.strokeStyle = PALETTE.lantern;
      ctx.lineWidth = 2;
      ctx.strokeRect(sx + 2, sy + 2, ts - 4, ts - 4);
    }

    // 7. the explorer
    if (player) {
      const at = worldToScreen(cam, player.x, player.y);
      // On the hearth the explorer stands in front of the stone ring, not in the fire.
      const fromFire = Math.hypot(player.x, player.y);
      const sx = at.sx;
      const sy = at.sy + (fromFire < 1 ? (1 - fromFire) * 0.62 * ts : 0);
      const lamp = drawExplorer(
        ctx,
        sx + ts / 2,
        sy + ts / 2,
        ts,
        scene.timeMs,
        scene.reducedMotion
      );
      ctx.globalCompositeOperation = 'lighter';
      glow(ctx, lamp.x, lamp.y, ts * 0.6, PALETTE.lantern, 0.5 * flicker);
      ctx.globalCompositeOperation = 'source-over';
    }
  };

  return { draw, resize };
};
