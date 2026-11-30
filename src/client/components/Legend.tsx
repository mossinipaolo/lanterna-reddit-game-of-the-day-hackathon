import { useEffect, useRef } from 'react';
import { PLANTS } from '../../shared/config.ts';
import type { PlantType } from '../../shared/types.ts';
import { plantEffect, rarityText } from '../game/copy.ts';
import { RarityIcon } from './RarityIcon.tsx';

type Props = { onClose: () => void };

type Group = { title: string; note: string; plants: readonly PlantType[] };

/** The widest light a plant can have, for the small light-size dots. */
const MAX_RADIUS = Math.max(...Object.values(PLANTS).map((p) => p.radius));

const GROUPS: readonly Group[] = [
  {
    title: 'Light',
    note: 'Plant these to push back the dark tonight.',
    plants: ['glowsprout', 'lumenFern', 'beaconBloom'],
  },
  {
    title: 'Gifts',
    note: 'No light tonight. They help every gardener tomorrow.',
    plants: ['oilberry', 'moonEye', 'rootBridge'],
  },
];

/** What each seed looks like in the dark and what it grows into. */
export const Legend = ({ onClose }: Props) => {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="absolute inset-0 z-20 flex items-end justify-center bg-night/70 backdrop-blur-sm sm:items-center"
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="legend-title"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[85%] w-full max-w-md flex-col gap-4 overflow-y-auto rounded-t-3xl border border-ink-muted/20 bg-silhouette px-5 pb-6 pt-5 sm:rounded-3xl"
      >
        <header className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="legend-title"
              className="font-display text-3xl italic text-ink"
            >
              Seeds and plants
            </h2>
            <p className="text-sm text-ink-muted">
              Seeds glow in the dark. Plant them when you are back at the
              garden.
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close the legend"
            className="shrink-0 rounded-full border border-ink-muted/30 px-3 py-1 text-sm text-ink"
          >
            Close
          </button>
        </header>
        {GROUPS.map((group) => (
          <div key={group.title} className="flex flex-col gap-2">
            <div>
              <h3 className="text-xs uppercase tracking-[0.2em] text-lantern">
                {group.title}
              </h3>
              <p className="text-xs text-ink-muted">{group.note}</p>
            </div>
            <ul className="flex flex-col gap-2">
              {group.plants.map((plant) => {
                const def = PLANTS[plant];
                return (
                  <li
                    key={plant}
                    className="flex items-start gap-3 rounded-2xl bg-night/50 px-3 py-2.5"
                  >
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-night">
                      <RarityIcon rarity={def.rarity} size={16} />
                    </span>
                    <div className="flex flex-col">
                      <span className="flex items-center gap-2 text-sm text-ink">
                        {def.name}
                        {def.radius > 0 && (
                          <span
                            className="flex gap-0.5"
                            aria-hidden="true"
                            title={`Light size ${def.radius} of ${MAX_RADIUS}`}
                          >
                            {Array.from({ length: MAX_RADIUS }, (_, i) => (
                              <span
                                key={i}
                                className={`h-1.5 w-1.5 rounded-full ${i < def.radius ? 'bg-lantern' : 'bg-ink-muted/30'}`}
                              />
                            ))}
                          </span>
                        )}
                      </span>
                      <span className="text-xs text-ink-muted">
                        {rarityText(def.rarity)}
                      </span>
                      <span className="text-sm text-ink">
                        {plantEffect(plant)}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </section>
    </div>
  );
};

/** The small round button that opens the legend. */
export const LegendButton = ({ onOpen }: { onOpen: () => void }) => (
  <button
    type="button"
    onClick={onOpen}
    aria-label="Seeds and plants"
    className="absolute right-3 top-11 z-10 flex h-8 w-8 items-center justify-center rounded-full border border-ink-muted/30 bg-night/70 font-display text-lg italic text-ink backdrop-blur"
  >
    ?
  </button>
);
