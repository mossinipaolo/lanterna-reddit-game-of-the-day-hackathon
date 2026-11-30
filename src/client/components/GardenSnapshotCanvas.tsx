import { useEffect, useRef } from 'react';
import type { PlantRecord, World, ZoneKey } from '../../shared/types.ts';
import { createGardenSnapshot } from '../render/gardenSnapshot.ts';

type Props = {
  world: World;
  plants: readonly PlantRecord[];
  unlocked: readonly ZoneKey[];
  reducedMotion: boolean;
  label: string;
  className?: string;
};

/** The whole lit garden, framed to fit, gently breathing unless motion is reduced. */
export const GardenSnapshotCanvas = ({
  world,
  plants,
  unlocked,
  reducedMotion,
  label,
  className,
}: Props) => {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const snapshot = createGardenSnapshot(canvas);
    const zones = new Set(unlocked);
    const draw = (now: number) =>
      snapshot.draw({
        world,
        plants,
        unlocked: zones,
        timeMs: now,
        reducedMotion,
      });
    const resize = () => {
      snapshot.resize(
        canvas.clientWidth,
        canvas.clientHeight,
        window.devicePixelRatio || 1
      );
      draw(performance.now());
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    let raf = 0;
    const frame = (now: number) => {
      draw(now);
      raf = requestAnimationFrame(frame);
    };
    if (!reducedMotion) raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [world, plants, unlocked, reducedMotion]);

  return (
    <canvas ref={ref} role="img" aria-label={label} className={className} />
  );
};
