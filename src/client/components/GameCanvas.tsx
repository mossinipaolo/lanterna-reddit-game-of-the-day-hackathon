import { useEffect, useRef } from 'react';
import type { Dir, Tile } from '../../shared/types.ts';
import { DIRS } from '../../shared/world.ts';
import { glide, panFocus } from '../game/gesture.ts';
import type { Vec } from '../game/gesture.ts';
import { useInput } from '../game/useInput.ts';
import { createCamera, followTarget, screenToWorld } from '../render/camera.ts';
import type { Camera } from '../render/camera.ts';
import { createRenderer } from '../render/renderer.ts';
import type { Scene } from '../render/scene.ts';

type Props = {
  scene: Scene;
  focus: Tile;
  onDir?: (dir: Dir) => boolean | void;
  onTapTile?: (tile: Tile) => void;
  /** The map scrolls under the finger when dragged, and coasts on when flung. */
  pannable?: boolean;
  label: string;
};

const WALK_MS = 120;
const BUMP_MS = 220;
const BUMP_TILES = 0.2;
const STILL: Vec = { x: 0, y: 0 };

export const GameCanvas = ({
  scene,
  focus,
  onDir,
  onTapTile,
  pannable = false,
  label,
}: Props) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef(scene);
  const focusRef = useRef(focus);
  const camRef = useRef<Camera>(createCamera(1, 1, focus));
  /** How far the player has scrolled the view away from what it follows, in tiles. */
  const panRef = useRef<Tile>({ x: 0, y: 0 });
  /** Where the view was when the current drag began; null when not dragging. */
  const dragFromRef = useRef<Tile | null>(null);
  /** Speed of a flung map still coasting, in px per ms. */
  const flingRef = useRef<Vec>(STILL);
  /** What the view follows when nobody scrolls it: the explorer, or `focus`. */
  const baseRef = useRef<Tile>(focus);

  useEffect(() => {
    sceneRef.current = scene;
    focusRef.current = focus;
  }, [scene, focus]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const renderer = createRenderer(canvas);
    let cam = createCamera(
      canvas.clientWidth,
      canvas.clientHeight,
      focusRef.current
    );
    let walker: Tile | null = null;
    let lastPlayer: Tile | null = null;
    let last = performance.now();
    let raf = 0;

    const resize = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      renderer.resize(w, h, window.devicePixelRatio || 1);
      cam = createCamera(w, h, { x: cam.cx, y: cam.cy });
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const frame = (now: number) => {
      const dt = now - last;
      last = now;
      const s = sceneRef.current;
      const target = s.player;
      if (!target) {
        walker = null;
      } else if (!walker || s.reducedMotion) {
        walker = { ...target };
      } else {
        const dx = target.x - walker.x;
        const dy = target.y - walker.y;
        const d = Math.hypot(dx, dy);
        const stepLen = dt / WALK_MS;
        walker =
          d <= stepLen || d > 3
            ? { ...target }
            : {
                x: walker.x + (dx / d) * stepLen,
                y: walker.y + (dy / d) * stepLen,
              };
      }
      // When the explorer takes a step, the view comes back to them.
      if (target && (lastPlayer?.x !== target.x || lastPlayer.y !== target.y)) {
        if (lastPlayer && !dragFromRef.current) {
          panRef.current = { x: 0, y: 0 };
          flingRef.current = STILL;
        }
        lastPlayer = { ...target };
      }
      const base = walker ?? focusRef.current;
      baseRef.current = base;
      const fling = flingRef.current;
      const coasting = !dragFromRef.current && (fling.x !== 0 || fling.y !== 0);
      if (coasting) {
        const g = s.reducedMotion
          ? { moved: STILL, velocity: STILL }
          : glide(fling, dt);
        flingRef.current = g.velocity;
        const pan = panRef.current;
        const to = panFocus(
          { x: base.x + pan.x, y: base.y + pan.y },
          g.moved.x,
          g.moved.y,
          cam.tileSize
        );
        panRef.current = { x: to.x - base.x, y: to.y - base.y };
      }
      const look = {
        x: base.x + panRef.current.x,
        y: base.y + panRef.current.y,
      };
      // Under a finger or coasting, the view moves exactly; otherwise it eases.
      const ease = s.reducedMotion || dragFromRef.current || coasting ? 1 : 0.2;
      cam = followTarget(cam, look, ease);
      camRef.current = cam;
      let drawn = walker;
      const bump = s.bump;
      if (walker && bump && !s.reducedMotion) {
        const t = (now - bump.at) / BUMP_MS;
        if (t >= 0 && t < 1) {
          const k = Math.sin(Math.PI * t) * BUMP_TILES;
          drawn = {
            x: walker.x + DIRS[bump.dir].x * k,
            y: walker.y + DIRS[bump.dir].y * k,
          };
        }
      }
      renderer.draw({ ...s, player: drawn, timeMs: now }, cam);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, []);

  const onPan = (dx: number, dy: number, fling: Vec | null) => {
    const cam = camRef.current;
    const from = dragFromRef.current ?? { x: cam.cx, y: cam.cy };
    const to = panFocus(from, dx, dy, cam.tileSize);
    const base = baseRef.current;
    panRef.current = { x: to.x - base.x, y: to.y - base.y };
    dragFromRef.current = fling ? null : from;
    flingRef.current = fling ?? STILL;
  };
  const input = {
    ...(onDir ? { onDir } : {}),
    ...(onTapTile
      ? {
          onTapScreen: (sx: number, sy: number) =>
            onTapTile(screenToWorld(camRef.current, sx, sy)),
        }
      : {}),
    ...(pannable ? { onPan } : {}),
  };
  useInput(canvasRef, input);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={label}
      className="absolute inset-0 h-full w-full touch-none select-none"
    />
  );
};
