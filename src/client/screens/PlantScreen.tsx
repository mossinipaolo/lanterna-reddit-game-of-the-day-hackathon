import { PLANTS } from '../../shared/config.ts';
import type { Dir, PlantRecord, SeedSpawn, Tile } from '../../shared/types.ts';
import { GameCanvas } from '../components/GameCanvas.tsx';
import { PlantInfo } from '../components/PlantInfo.tsx';
import { RarityIcon } from '../components/RarityIcon.tsx';
import { plantEffect, seedsLeftText } from '../game/copy.ts';
import { groupInventory } from '../game/inventory.ts';
import type { Scene } from '../render/scene.ts';

type Props = {
  night: number;
  scene: Scene;
  focus: Tile;
  inventory: readonly SeedSpawn[];
  selectedSeedId: string | null;
  inspected: PlantRecord | null;
  busy: boolean;
  onPan: (dir: Dir) => void;
  onTapTile: (tile: Tile) => void;
  onSelect: (id: string) => void;
  onFinish: () => void;
  onCloseInspect: () => void;
};

export const PlantScreen = (p: Props) => {
  const groups = groupInventory(p.inventory);
  const selected = p.inventory.find((s) => s.id === p.selectedSeedId) ?? null;
  return (
    <div className="relative h-full w-full overflow-hidden">
      <GameCanvas
        scene={p.scene}
        focus={p.focus}
        onDir={p.onPan}
        onTapTile={p.onTapTile}
        pannable
        label="The shared garden. Tiles marked with a dot can take your seed. Drag or use arrow keys to look around."
      />
      <header className="pointer-events-none absolute inset-x-0 top-0 flex items-baseline justify-between px-4 pt-3">
        <h1 className="font-display text-2xl italic text-ink">
          Night {p.night}
        </h1>
        <p className="text-sm text-ink-muted">
          {seedsLeftText(p.inventory.length)}
        </p>
      </header>
      {p.inspected && (
        <PlantInfo plant={p.inspected} onClose={p.onCloseInspect} />
      )}
      <footer className="absolute inset-x-0 bottom-0 flex flex-col gap-3 bg-gradient-to-t from-night via-night/85 to-transparent px-4 pb-5 pt-10">
        {selected && (
          <p className="text-center text-sm text-ink-muted" aria-live="polite">
            <span className="text-ink">{PLANTS[selected.plant].name}</span>{' '}
            &middot; {plantEffect(selected.plant)}
          </p>
        )}
        <div
          className="flex justify-center-safe gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          role="listbox"
          aria-label="Your seeds"
        >
          {groups.map((group) => {
            const def = PLANTS[group.plant];
            const isSelected = selected?.plant === group.plant;
            const first = group.ids[0];
            return (
              <button
                key={group.plant}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => first && p.onSelect(first)}
                className={`flex shrink-0 items-center gap-2 rounded-full border px-3 py-2 text-sm ${
                  isSelected
                    ? 'border-lantern bg-lantern/15 text-ink'
                    : 'border-ink-muted/30 text-ink-muted'
                }`}
              >
                <RarityIcon rarity={def.rarity} />
                {def.name}
                {group.ids.length > 1 && (
                  <span className="text-xs text-ink-muted">
                    &times;{group.ids.length}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          disabled={p.busy}
          onClick={p.onFinish}
          className="self-center text-sm text-ink-muted underline underline-offset-4 disabled:opacity-60"
        >
          Finish the night
        </button>
      </footer>
    </div>
  );
};
