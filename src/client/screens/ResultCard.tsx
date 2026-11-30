import { context, navigateTo } from '@devvit/web/client';
import { useEffect, useMemo, useState } from 'react';
import { PLANTS } from '../../shared/config.ts';
import type {
  PlantRecord,
  ResultCard as Result,
  World,
  ZoneKey,
} from '../../shared/types.ts';
import { GardenSnapshotCanvas } from '../components/GardenSnapshotCanvas.tsx';
import { HeartMeter } from '../components/HeartMeter.tsx';
import { RarityIcon } from '../components/RarityIcon.tsx';
import { StatGrid } from '../components/StatGrid.tsx';
import { heartShiftText, resultHeadline, resultStats } from '../game/copy.ts';
import { heartShift } from '../game/heart.ts';

type Props = {
  night: number;
  result: Result;
  nextNightAt: number;
  world: World;
  garden: readonly PlantRecord[];
  unlocked: readonly ZoneKey[];
  reducedMotion: boolean;
  onStats: () => void;
};

const countdown = (ms: number): string => {
  const total = Math.max(0, Math.floor(ms / 60_000));
  return `${Math.floor(total / 60)}h ${total % 60}m`;
};

export const ResultCard = ({
  night,
  result,
  nextNightAt,
  world,
  garden,
  unlocked,
  reducedMotion,
  onStats,
}: Props) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);
  const sub = context.subredditName;
  const stats = resultStats(result);
  const shift = useMemo(
    () => heartShift(world, garden, result.planted, new Set(unlocked)),
    [world, garden, result.planted, unlocked]
  );

  return (
    <main className="flex h-full flex-col overflow-y-auto">
      <div className="relative h-[40%] min-h-44 shrink-0">
        <GardenSnapshotCanvas
          world={world}
          plants={garden}
          unlocked={unlocked}
          reducedMotion={reducedMotion}
          label={`The shared garden after night ${night}, with ${garden.length} plants`}
          className="absolute inset-0 h-full w-full"
        />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-night to-transparent" />
      </div>
      <section className="flex flex-1 flex-col items-center gap-5 px-6 pb-6 text-center">
        <header className="flex flex-col gap-1">
          <p className="text-xs uppercase tracking-[0.25em] text-ink-muted">
            Night {night}
          </p>
          <h1 className="font-display text-4xl italic leading-tight text-ink">
            {resultHeadline(result)}
          </h1>
        </header>
        <StatGrid stats={stats} />
        <HeartMeter
          progress={shift.after}
          from={shift.before}
          label={heartShiftText(shift)}
          reducedMotion={reducedMotion}
        />
        {result.planted.length > 0 && (
          <div
            className="flex flex-wrap justify-center gap-2"
            aria-label="Plants you planted tonight"
          >
            {result.planted.map((p) => (
              <span
                key={`${p.x},${p.y}`}
                className="flex items-center gap-1 rounded-full border border-ink-muted/25 px-3 py-1 text-xs text-ink-muted"
              >
                <RarityIcon rarity={PLANTS[p.plant].rarity} size={12} />
                {PLANTS[p.plant].name}
              </span>
            ))}
          </div>
        )}
        <div className="flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={() =>
              navigateTo(
                `https://www.reddit.com/r/${sub}/comments/${context.postId}`
              )
            }
            className="rounded-full bg-lantern px-7 py-3 font-medium text-night"
          >
            Discuss tonight
          </button>
          <button
            type="button"
            onClick={onStats}
            className="text-sm text-ink underline underline-offset-4"
          >
            Your stats and the keepers
          </button>
          <button
            type="button"
            onClick={() => navigateTo(`https://www.reddit.com/r/${sub}`)}
            className="text-sm text-ink-muted underline underline-offset-4"
          >
            Join r/{sub}
          </button>
        </div>
        <p className="text-sm text-ink-muted">
          Next night in {countdown(nextNightAt - now)}
        </p>
      </section>
    </main>
  );
};
