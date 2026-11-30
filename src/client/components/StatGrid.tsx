import type { ResultStat } from '../game/copy.ts';

type Props = { stats: readonly ResultStat[] };

/** Big number over a small label, in cards; four stats sit two by two. */
export const StatGrid = ({ stats }: Props) => (
  <dl
    className={`grid w-full max-w-sm gap-2 ${stats.length === 4 ? 'grid-cols-2' : 'grid-cols-3'}`}
  >
    {stats.map((s) => (
      <div
        key={s.label}
        className="flex flex-col-reverse justify-end rounded-2xl border border-ink-muted/15 bg-silhouette/60 px-3 py-3"
      >
        <dt className="text-xs text-ink-muted">{s.label}</dt>
        <dd className="font-display text-3xl text-lantern">{s.value}</dd>
      </div>
    ))}
  </dl>
);
