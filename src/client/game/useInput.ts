import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import type { Dir } from '../../shared/types.ts';
import { isTap, releaseVelocity } from './gesture.ts';
import type { Sample, Vec } from './gesture.ts';

export type InputHandlers = {
  /** Arrow keys and WASD. */
  onDir?: (dir: Dir) => boolean | void;
  onTapScreen?: (sx: number, sy: number) => void;
  /**
   * Dragging scrolls the map: (dx, dy) is the finger's offset from where it
   * went down. On the last call `fling` is the finger's speed as it lifted
   * (px per ms), so the map can coast on; it is null while the drag goes on.
   */
  onPan?: (dx: number, dy: number, fling: Vec | null) => void;
};

const KEYS: Record<string, Dir> = {
  ArrowUp: 'n',
  KeyW: 'n',
  ArrowDown: 's',
  KeyS: 's',
  ArrowLeft: 'w',
  KeyA: 'w',
  ArrowRight: 'e',
  KeyD: 'e',
};

type Gesture = {
  id: number;
  x: number;
  y: number;
  panning: boolean;
  /** Recent finger positions relative to the start, for the fling speed. */
  samples: Sample[];
};

const NO_FLING: Vec = { x: 0, y: 0 };

export const useInput = (
  target: RefObject<HTMLElement | null>,
  handlers: InputHandlers
): void => {
  const latest = useRef(handlers);
  useEffect(() => {
    latest.current = handlers;
  });

  useEffect(() => {
    const el = target.current;
    let gesture: Gesture | null = null;

    const onKey = (e: KeyboardEvent) => {
      const dir = KEYS[e.code];
      const onDir = latest.current.onDir;
      if (!dir || !onDir) return;
      e.preventDefault();
      onDir(dir);
    };

    const onDown = (e: PointerEvent) => {
      // One finger drives; a second one (a pinch, a stray palm) is ignored.
      if (!e.isPrimary || gesture) return;
      // Keep receiving the gesture even if the finger slides over a button or the HUD.
      el?.setPointerCapture(e.pointerId);
      gesture = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        panning: false,
        samples: [{ t: e.timeStamp, x: 0, y: 0 }],
      };
    };

    const onMove = (e: PointerEvent) => {
      const g = gesture;
      if (!g || e.pointerId !== g.id) return;
      const dx = e.clientX - g.x;
      const dy = e.clientY - g.y;
      g.samples.push({ t: e.timeStamp, x: dx, y: dy });
      if (g.samples.length > 12) g.samples.shift();
      if (!g.panning && isTap(dx, dy)) return;
      g.panning = true;
      latest.current.onPan?.(dx, dy, null);
    };

    const onUp = (e: PointerEvent) => {
      const g = gesture;
      if (!g || e.pointerId !== g.id || !el) return;
      gesture = null;
      const dx = e.clientX - g.x;
      const dy = e.clientY - g.y;
      if (g.panning) {
        latest.current.onPan?.(dx, dy, releaseVelocity(g.samples, e.timeStamp));
        return;
      }
      if (isTap(dx, dy)) {
        const rect = el.getBoundingClientRect();
        latest.current.onTapScreen?.(
          e.clientX - rect.left,
          e.clientY - rect.top
        );
      }
    };

    const onCancel = (e: PointerEvent) => {
      const g = gesture;
      if (!g || e.pointerId !== g.id) return;
      gesture = null;
      const last = g.samples[g.samples.length - 1];
      if (g.panning && last) latest.current.onPan?.(last.x, last.y, NO_FLING);
    };

    window.addEventListener('keydown', onKey);
    el?.addEventListener('pointerdown', onDown);
    el?.addEventListener('pointermove', onMove);
    el?.addEventListener('pointerup', onUp);
    el?.addEventListener('pointercancel', onCancel);
    return () => {
      window.removeEventListener('keydown', onKey);
      el?.removeEventListener('pointerdown', onDown);
      el?.removeEventListener('pointermove', onMove);
      el?.removeEventListener('pointerup', onUp);
      el?.removeEventListener('pointercancel', onCancel);
    };
  }, [target]);
};
