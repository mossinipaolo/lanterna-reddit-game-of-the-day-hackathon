import { PLANTS } from '../../shared/config.ts';
import type { Rarity, SeedSpawn } from '../../shared/types.ts';
import { RarityIcon } from './RarityIcon.tsx';

type Props = {
  night: number;
  oil: number;
  initialOil: number;
  collected: readonly SeedSpawn[];
  busy: boolean;
  onReturn: () => void;
};

const RARITIES: readonly Rarity[] = ['common', 'uncommon', 'rare'];

export const Hud = ({
  night,
  oil,
  initialOil,
  collected,
  busy,
  onReturn,
}: Props) => {
  const counts = RARITIES.map((r) => ({
    rarity: r,
    count: collected.filter((s) => PLANTS[s.plant].rarity === r).length,
  })).filter((c) => c.count > 0);

  return (
    <>
      <header className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between gap-3 px-4 pt-3">
        <h1 className="font-display text-2xl italic text-ink">Night {night}</h1>
        <div
          className="flex gap-[3px]"
          role="meter"
          aria-label="Lantern oil"
          aria-valuemin={0}
          aria-valuemax={initialOil}
          aria-valuenow={oil}
        >
          {Array.from({ length: initialOil }, (_, i) => (
            <span
              key={i}
              className={`h-3 w-1.5 rounded-sm ${i < oil ? 'bg-lantern' : 'bg-oil-empty'}`}
            />
          ))}
        </div>
      </header>
      {counts.length > 0 && (
        <div className="pointer-events-none absolute left-4 top-12 flex gap-3 text-sm text-ink-muted">
          {counts.map((c) => (
            <span key={c.rarity} className="flex items-center gap-1">
              <span key={c.count} className="inline-flex animate-pop">
                <RarityIcon rarity={c.rarity} />
              </span>
              {c.count}
            </span>
          ))}
        </div>
      )}
      <div className="absolute inset-x-0 bottom-0 flex justify-center pb-5">
        <button
          type="button"
          disabled={busy}
          onClick={onReturn}
          className="rounded-full border border-ink-muted/40 bg-night/80 px-5 py-2 text-sm text-ink backdrop-blur disabled:opacity-60"
        >
          Return to the garden
        </button>
      </div>
    </>
  );
};
