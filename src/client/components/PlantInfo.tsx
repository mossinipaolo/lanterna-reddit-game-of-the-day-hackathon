import { PLANTS } from '../../shared/config.ts';
import { gardenerLabel } from '../../shared/copy.ts';
import type { PlantRecord } from '../../shared/types.ts';
import { RarityIcon } from './RarityIcon.tsx';

export const PlantInfo = ({
  plant,
  onClose,
}: {
  plant: PlantRecord;
  onClose: () => void;
}) => {
  const def = PLANTS[plant.plant];
  return (
    <button
      type="button"
      onClick={onClose}
      aria-label="Close plant details"
      className="absolute inset-x-4 top-14 mx-auto flex max-w-sm items-center gap-3 rounded-2xl border border-ink-muted/25 bg-night/90 px-4 py-3 text-left backdrop-blur"
    >
      <RarityIcon rarity={def.rarity} size={20} />
      <span className="flex flex-col">
        <span className="text-sm font-medium text-ink">{def.name}</span>
        <span className="text-xs text-ink-muted">
          planted by {gardenerLabel(plant.username)} · night {plant.night}
        </span>
      </span>
    </button>
  );
};
