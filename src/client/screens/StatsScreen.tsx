import { showLoginPrompt } from '@devvit/web/client';
import { useEffect, useState } from 'react';
import type { Keeper, StatsView } from '../../shared/api.ts';
import { StatGrid } from '../components/StatGrid.tsx';
import {
  allTimeStats,
  errorText,
  keeperLight,
  seasonStats,
} from '../game/copy.ts';
import { api } from '../lib/api.ts';

type Props = { onBack: () => void };
type Scope = 'season' | 'allTime';

const SCOPES: ReadonlyArray<{ value: Scope; label: string }> = [
  { value: 'season', label: 'This season' },
  { value: 'allTime', label: 'All time' },
];

const KeeperRow = ({ keeper, mine }: { keeper: Keeper; mine: boolean }) => (
  <li
    className={`flex items-center gap-3 rounded-xl px-3 py-2 text-left ${
      mine ? 'border border-lantern/40 bg-lantern/10' : ''
    }`}
  >
    <span className="w-8 font-display text-xl text-lantern">{keeper.rank}</span>
    <span
      className={`flex-1 truncate text-sm ${mine ? 'text-ink' : 'text-ink-muted'}`}
    >
      u/{keeper.username}
    </span>
    <span className="text-xs text-ink-muted">{keeperLight(keeper.light)}</span>
  </li>
);

export const StatsScreen = ({ onBack }: Props) => {
  const [stats, setStats] = useState<StatsView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [scope, setScope] = useState<Scope>('season');

  useEffect(() => {
    let live = true;
    void api.getStats().then((res) => {
      if (!live) return;
      if (res.status === 'ok') setStats(res);
      else setError(errorText(res.error));
    });
    return () => {
      live = false;
    };
  }, []);

  const me = stats?.me ?? null;
  const myRow: Keeper | null =
    me && me.rank !== null && stats
      ? (stats.keepers.find((k) => k.rank === me.rank) ?? {
          rank: me.rank,
          username: me.username,
          light: me.season.light,
        })
      : null;
  const outsideTop =
    myRow !== null && stats !== null && !stats.keepers.includes(myRow);

  return (
    <main className="flex h-full flex-col overflow-y-auto">
      <header className="flex items-center justify-between px-5 pt-5">
        <button
          type="button"
          onClick={onBack}
          className="rounded-full border border-ink-muted/25 px-4 py-1.5 text-sm text-ink"
        >
          &larr; Back
        </button>
        {stats && (
          <p className="text-xs uppercase tracking-[0.25em] text-ink-muted">
            Season {stats.seasonId}
          </p>
        )}
      </header>

      {!stats ? (
        <p className="m-auto px-8 text-center font-display text-2xl italic text-ink-muted">
          {error ?? 'Counting the light…'}
        </p>
      ) : (
        <div className="flex flex-col items-center gap-6 px-6 pb-8 pt-4 text-center">
          <section className="flex w-full flex-col items-center gap-4">
            <h1 className="font-display text-4xl italic text-ink">
              Your lantern
            </h1>
            {me ? (
              <>
                <div
                  className="flex rounded-full border border-ink-muted/20 p-1"
                  role="group"
                  aria-label="Which stats to show"
                >
                  {SCOPES.map(({ value, label }) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={scope === value}
                      onClick={() => setScope(value)}
                      className={`rounded-full px-4 py-1.5 text-sm ${
                        scope === value
                          ? 'bg-lantern font-medium text-night'
                          : 'text-ink-muted'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <StatGrid
                  stats={
                    scope === 'season'
                      ? seasonStats(me, stats.keeperCount)
                      : allTimeStats(me)
                  }
                />
                {scope === 'season' && me.season.nights === 0 && (
                  <p className="max-w-xs text-sm text-ink-muted">
                    Your first night of this season is still ahead of you.
                  </p>
                )}
              </>
            ) : (
              <>
                <p className="max-w-xs text-sm text-ink-muted">
                  Log in to keep a record of your nights.
                </p>
                <button
                  type="button"
                  onClick={() => showLoginPrompt()}
                  className="rounded-full bg-lantern px-6 py-2.5 font-medium text-night"
                >
                  Log in
                </button>
              </>
            )}
          </section>

          <section className="flex w-full max-w-sm flex-col gap-3">
            <header className="flex flex-col gap-1">
              <h2 className="font-display text-2xl italic text-ink">
                Keepers of season {stats.seasonId}
              </h2>
              <p className="text-xs text-ink-muted">
                The gardeners who added the most light
              </p>
            </header>
            {stats.keepers.length === 0 ? (
              <p className="text-sm text-ink-muted">
                No keepers yet. The first light planted tonight leads the
                season.
              </p>
            ) : (
              <ol
                className="flex flex-col gap-1"
                aria-label="Keepers of the season"
              >
                {stats.keepers.map((k) => (
                  <KeeperRow key={k.username} keeper={k} mine={k === myRow} />
                ))}
                {outsideTop && myRow && (
                  <>
                    <li aria-hidden="true" className="text-ink-muted">
                      &middot;&middot;&middot;
                    </li>
                    <KeeperRow keeper={myRow} mine />
                  </>
                )}
              </ol>
            )}
          </section>
        </div>
      )}
    </main>
  );
};
