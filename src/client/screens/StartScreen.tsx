import { context, navigateTo } from '@devvit/web/client';
import type { NightView } from '../../shared/api.ts';
import type { NextZone } from '../../shared/types.ts';
import { GameCanvas } from '../components/GameCanvas.tsx';
import { HeartMeter } from '../components/HeartMeter.tsx';
import {
  finaleLine,
  goalLine,
  heartMeterText,
  nextZoneText,
} from '../game/copy.ts';
import type { Scene } from '../render/scene.ts';

/** Look a little below the hearth so it sits above the title and button. */
const START_FOCUS = { x: 0, y: 2 };

type Props = {
  view: NightView;
  scene: Scene;
  nextZone: NextZone | null;
  /** How far the shared light has come toward the heart, 0 to 1. */
  heart: number;
  notes: readonly string[];
  busy: boolean;
  onExplore: () => void;
  onStats: () => void;
};

export const StartScreen = ({
  view,
  scene,
  nextZone,
  heart,
  notes,
  busy,
  onExplore,
  onStats,
}: Props) => {
  const plants = view.garden.length;
  const finale = view.season.status === 'finale';
  const finalePostId = view.season.finalePostId;
  const status = finale
    ? `${finaleLine(view.season.heartLit)}.`
    : [`${plants} ${plants === 1 ? 'plant' : 'plants'}`, nextZoneText(nextZone)]
        .filter(Boolean)
        .join(' · ');
  const streak = view.me?.streak;
  const goal = finale ? null : goalLine(view.me);

  return (
    <div className="relative h-full w-full overflow-hidden">
      <GameCanvas
        scene={scene}
        focus={START_FOCUS}
        label="The shared garden glowing in the dark"
      />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-night via-night/70 to-transparent" />
      <main className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-3 px-6 pb-10 text-center">
        <h1 className="font-display text-5xl italic text-ink">
          {finale
            ? `Season ${view.season.id} complete`
            : `Night ${view.season.night}`}
        </h1>
        <p className="text-sm text-ink-muted">{status}</p>
        {!finale && (
          <HeartMeter progress={heart} label={heartMeterText(heart)} />
        )}
        {goal && (
          <p className="max-w-xs text-sm leading-relaxed text-ink">{goal}</p>
        )}
        {!finale &&
          notes.map((note) => (
            <p key={note} className="max-w-sm text-sm text-lantern">
              {note}
            </p>
          ))}
        {!finale && streak && streak.current > 1 && (
          <p className="text-sm text-lantern">
            {streak.current} nights in a row
          </p>
        )}
        {finale ? (
          finalePostId && (
            <button
              type="button"
              onClick={() =>
                navigateTo(
                  `https://www.reddit.com/r/${context.subredditName}/comments/${finalePostId}`
                )
              }
              className="mt-2 rounded-full bg-lantern px-7 py-3 font-medium text-night"
            >
              See the finale
            </button>
          )
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={onExplore}
            className="mt-2 rounded-full bg-lantern px-7 py-3 font-medium text-night disabled:opacity-60"
          >
            Explore tonight
          </button>
        )}
        <button
          type="button"
          onClick={onStats}
          className="text-sm text-ink-muted underline underline-offset-4"
        >
          Your stats and the keepers
        </button>
      </main>
    </div>
  );
};
