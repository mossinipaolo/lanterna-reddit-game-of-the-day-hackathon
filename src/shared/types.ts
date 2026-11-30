export type Tile = { x: number; y: number };
export type TileKey = `${number},${number}`;
export type ZoneKey = `${number},${number}`;
export type Dir = 'n' | 's' | 'e' | 'w';
export type Terrain = 'grass' | 'rock' | 'tree' | 'water' | 'hearth';
export type Rarity = 'common' | 'uncommon' | 'rare';
export type GiftKind = 'oil' | 'reveal' | 'bridge';
export type PlantType =
  | 'glowsprout'
  | 'lumenFern'
  | 'beaconBloom'
  | 'oilberry'
  | 'moonEye'
  | 'rootBridge';
export type PlantDef = {
  name: string;
  rarity: Rarity;
  radius: number;
  gift: GiftKind | null;
};

/** terrain index: (y - WORLD_MIN) * WORLD_SIZE + (x - WORLD_MIN) */
export type World = { seed: number; heart: Tile; terrain: Terrain[] };

export type SeedSpawn = { id: string; x: number; y: number; plant: PlantType };
export type PlantRecord = {
  x: number;
  y: number;
  plant: PlantType;
  username: string;
  night: number;
  radius: number;
  plantedAt: number;
};

export type SeasonState = {
  id: number;
  seed: number;
  startedAt: number;
  night: number;
  status: 'active' | 'finale';
  heartLit: boolean;
  lightBoost: number;
  finalePostId?: string;
};
export type GiftHero = {
  kind: GiftKind;
  username: string;
  others: number;
  strength: number;
};
export type NightRecap = {
  night: number;
  players: number;
  rareFound: number;
  plants: number;
  /** Zones that opened as this night ended. */
  newZones: number;
  /** Closed zones the light touched for the first time this night. Missing on older recaps. */
  zonesReached?: number;
  /** The first night planting opens in any of those zones. */
  reachedOpensOn?: number;
};
/** A closed zone the light has reached, and the night it opens. */
export type ZoneWake = { zone: ZoneKey; opensOn: number };
/** What the garden is waiting for next: tiles of light still to grow, or nights until land opens. */
export type NextZone =
  { kind: 'tiles'; tiles: number } | { kind: 'wakes'; nights: number };
export type NightState = {
  seasonId: number;
  night: number;
  startedAt: number;
  postId: string | null;
  unlockedZones: ZoneKey[];
  seeds: SeedSpawn[];
  bonusOil: number;
  revealedSeedIds: string[];
  bridges: TileKey[];
  heroes: GiftHero[];
  recap: NightRecap | null;
  /** Missing on nights saved before zones woke slowly. */
  waking?: ZoneWake[];
};

export type RunStatus = 'exploring' | 'planting' | 'done';
export type RunRecord = {
  night: number;
  status: RunStatus;
  startedAt: number;
  oil: number;
  inventory: SeedSpawn[];
  planted: PlantRecord[];
  collected: number;
  lightAdded: number;
};
export type Streak = { lastDay: number; current: number; best: number };
export type HintId = 'walk' | 'glow' | 'oilLow' | 'plant';
export type UserRecord = { streak: Streak | null; hintsSeen: HintId[] };
export type NightStats = { players: number; rareFound: number; plants: number };
export type ResultCard = {
  collected: number;
  planted: PlantRecord[];
  lightAdded: number;
  streak: Streak;
  rank: number | null;
};
