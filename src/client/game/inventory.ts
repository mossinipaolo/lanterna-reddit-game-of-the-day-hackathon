import type { PlantType, SeedSpawn } from '../../shared/types.ts';

export type SeedGroup = { plant: PlantType; ids: string[] };

/** Seeds of the same plant collapse into one chip, in the order they were found. */
export const groupInventory = (inventory: readonly SeedSpawn[]): SeedGroup[] => {
  const groups: SeedGroup[] = [];
  for (const seed of inventory) {
    const group = groups.find((g) => g.plant === seed.plant);
    if (group) group.ids.push(seed.id);
    else groups.push({ plant: seed.plant, ids: [seed.id] });
  }
  return groups;
};
