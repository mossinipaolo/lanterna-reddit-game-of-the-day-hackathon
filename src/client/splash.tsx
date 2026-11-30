import './index.css';

import { requestExpandedMode } from '@devvit/web/client';
import { StrictMode, useEffect, useMemo, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import { createRoot } from 'react-dom/client';
import type { ApiError, GardenResponse } from '../shared/api.ts';
import { generateWorld } from '../shared/world.ts';
import { finaleLine, heartPercent, nextZoneText } from './game/copy.ts';
import { useReducedMotion } from './game/useReducedMotion.ts';
import { api } from './lib/api.ts';
import { createGardenSnapshot } from './render/gardenSnapshot.ts';

const countdown = (ms: number): string => {
  const total = Math.max(0, Math.floor(ms / 60_000));
  return `${Math.floor(total / 60)}h ${total % 60}m`;
};

export const Splash = () => {
  const [data, setData] = useState<GardenResponse | ApiError | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reducedMotion = useReducedMotion();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    void api.getGarden().then(setData);
  }, []);

  const garden = data?.status === 'ok' ? data : null;
  const world = useMemo(
    () => (garden ? generateWorld(garden.season.seed) : null),
    [garden]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !garden || !world) return;
    const snapshot = createGardenSnapshot(canvas);
    const resize = () =>
      snapshot.resize(
        canvas.clientWidth,
        canvas.clientHeight,
        window.devicePixelRatio || 1
      );
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    const unlocked = new Set(garden.unlockedZones);
    let raf = 0;
    const frame = (now: number) => {
      snapshot.draw({
        world,
        plants: garden.garden,
        unlocked,
        timeMs: now,
        reducedMotion,
        anchorY: 0.36,
      });
      if (!reducedMotion) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [garden, world, reducedMotion]);

  const open = (e: MouseEvent<HTMLButtonElement>) =>
    requestExpandedMode(e.nativeEvent, 'game');

  const finale = garden?.season.status === 'finale';
  const status = finale
    ? finaleLine(garden.season.heartLit)
    : garden
      ? [
          nextZoneText(garden.nextZone),
          `heart ${heartPercent(garden.heartProgress)}%`,
        ]
          .filter(Boolean)
          .join(' · ')
      : '';

  return (
    <div className="relative h-full w-full overflow-hidden">
      <canvas
        ref={canvasRef}
        role="img"
        aria-label="The shared garden glowing in the dark"
        className="absolute inset-0 h-full w-full"
      />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-night to-transparent" />
      <main className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-2 px-6 pb-6 text-center">
        <h1 className="font-display text-4xl italic text-ink">
          {garden
            ? finale
              ? `Season ${garden.season.id} complete`
              : `Night ${garden.season.night}`
            : 'Lanterna'}
        </h1>
        {status && <p className="text-sm text-ink-muted">{status}</p>}
        <button
          type="button"
          onClick={open}
          className={`mt-1 rounded-full px-6 py-2.5 font-medium ${
            garden?.played || finale
              ? 'border border-ink-muted/40 text-ink'
              : 'bg-lantern text-night'
          }`}
        >
          {finale
            ? 'See the garden'
            : garden?.played
              ? `Come back tomorrow · ${countdown(garden.nextNightAt - now)}`
              : 'Explore tonight'}
        </button>
      </main>
    </div>
  );
};

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <Splash />
    </StrictMode>
  );
}
