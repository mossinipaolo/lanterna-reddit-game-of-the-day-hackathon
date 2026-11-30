import { useEffect, useState } from 'react';
import { heartPercent } from '../game/copy.ts';

type Props = {
  /** Where the light stands now, 0 to 1. */
  progress: number;
  /** Where it stood before tonight; the stretch gained since glows brighter. */
  from?: number;
  label: string;
  reducedMotion?: boolean;
};

const GROW_DELAY_MS = 450;

const width = (n: number): string => `${Math.min(100, Math.max(0, n * 100))}%`;

/** The heart of the world, drawn as the same star the map uses. */
const HeartStar = ({ lit }: { lit: boolean }) => (
  <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
    <path
      d="M12 2.5l2.6 6.1 6.6.5-5 4.3 1.6 6.4L12 16.4l-5.8 3.4 1.6-6.4-5-4.3 6.6-.5z"
      className={
        lit
          ? 'fill-lantern stroke-lantern'
          : 'fill-lantern/15 stroke-lantern/70'
      }
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
  </svg>
);

export const HeartMeter = ({
  progress,
  from = progress,
  label,
  reducedMotion = false,
}: Props) => {
  const gained = progress > from;
  const [grown, setGrown] = useState(reducedMotion || !gained);
  useEffect(() => {
    if (grown) return;
    const id = window.setTimeout(() => setGrown(true), GROW_DELAY_MS);
    return () => window.clearTimeout(id);
  }, [grown]);

  return (
    <div className="flex w-full max-w-64 flex-col items-center gap-1.5">
      <div className="flex w-full items-center gap-2">
        <div
          role="progressbar"
          aria-label="Light on the way to the heart of the world"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={heartPercent(progress)}
          aria-valuetext={label}
          className="relative h-1.5 flex-1 rounded-full bg-ink-muted/20"
        >
          {gained ? (
            <>
              <div
                className="absolute inset-y-0 left-0 rounded-l-full bg-lantern/45"
                style={{ width: width(from) }}
              />
              <div
                className="absolute inset-y-0 rounded-r-full bg-lantern shadow-[0_0_8px_var(--color-lantern)] transition-[width] duration-1000 ease-out"
                style={{
                  left: width(from),
                  width: width(grown ? progress - from : 0),
                }}
              />
            </>
          ) : (
            <div
              className="absolute inset-y-0 left-0 rounded-full bg-lantern"
              style={{ width: width(progress) }}
            />
          )}
        </div>
        <HeartStar lit={progress >= 1} />
      </div>
      <p className="text-xs text-ink-muted">{label}</p>
    </div>
  );
};
