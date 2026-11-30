import type { Tile } from '../../shared/types.ts';

export type Camera = {
  cx: number;
  cy: number;
  tileSize: number;
  width: number;
  height: number;
};

export const createCamera = (
  width: number,
  height: number,
  center: Tile
): Camera => ({
  cx: center.x,
  cy: center.y,
  tileSize: Math.min(
    56,
    Math.max(24, Math.floor(Math.min(width, height) / 11))
  ),
  width,
  height,
});

/** Top-left corner of tile (x, y) on screen. */
export const worldToScreen = (
  cam: Camera,
  x: number,
  y: number
): { sx: number; sy: number } => ({
  sx: cam.width / 2 + (x - cam.cx) * cam.tileSize - cam.tileSize / 2,
  sy: cam.height / 2 + (y - cam.cy) * cam.tileSize - cam.tileSize / 2,
});

export const screenToWorld = (cam: Camera, sx: number, sy: number): Tile => ({
  x: Math.floor(cam.cx + (sx - cam.width / 2) / cam.tileSize + 0.5),
  y: Math.floor(cam.cy + (sy - cam.height / 2) / cam.tileSize + 0.5),
});

export const followTarget = (
  cam: Camera,
  target: Tile,
  alpha: number
): Camera => ({
  ...cam,
  cx: cam.cx + (target.x - cam.cx) * alpha,
  cy: cam.cy + (target.y - cam.cy) * alpha,
});

export const visibleRange = (
  cam: Camera
): { minX: number; maxX: number; minY: number; maxY: number } => {
  const halfW = cam.width / 2 / cam.tileSize + 1;
  const halfH = cam.height / 2 / cam.tileSize + 1;
  return {
    minX: Math.floor(cam.cx - halfW),
    maxX: Math.ceil(cam.cx + halfW),
    minY: Math.floor(cam.cy - halfH),
    maxY: Math.ceil(cam.cy + halfH),
  };
};

export type Insets = {
  top: number;
  right: number;
  bottom: number;
  left: number;
};

/**
 * Where to pin a marker for a target that is off screen: on the inset frame,
 * along the line from the frame's centre to the target. Null when on screen.
 */
export const edgeMarker = (
  cam: Camera,
  target: Tile,
  insets: Insets
): { sx: number; sy: number; angle: number } | null => {
  const at = worldToScreen(cam, target.x, target.y);
  const px = at.sx + cam.tileSize / 2;
  const py = at.sy + cam.tileSize / 2;
  const minX = insets.left;
  const maxX = cam.width - insets.right;
  const minY = insets.top;
  const maxY = cam.height - insets.bottom;
  if (px >= minX && px <= maxX && py >= minY && py <= maxY) return null;
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const dx = px - cx;
  const dy = py - cy;
  const toX =
    dx === 0 ? Number.POSITIVE_INFINITY : ((dx > 0 ? maxX : minX) - cx) / dx;
  const toY =
    dy === 0 ? Number.POSITIVE_INFINITY : ((dy > 0 ? maxY : minY) - cy) / dy;
  const k = Math.min(toX, toY);
  return { sx: cx + dx * k, sy: cy + dy * k, angle: Math.atan2(dy, dx) };
};
