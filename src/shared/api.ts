import type { PlantCheckReason } from './garden.ts';
import type {
  Dir,
  HintId,
  NextZone,
  NightState,
  PlantRecord,
  ResultCard,
  RunRecord,
  SeasonState,
  Streak,
  ZoneKey,
} from './types.ts';

export type PlayError =
  | 'login'
  | 'noSeason'
  | 'finale'
  | 'noRun'
  | 'wrongPhase'
  | 'invalidPath'
  | 'unknownSeed'
  | 'cannotPlant'
  | 'conflict'
  | 'network';
export type ApiError = {
  status: 'error';
  error: PlayError;
  reason?: PlantCheckReason;
  garden?: PlantRecord[];
};
export type MeView = {
  username: string;
  run: RunRecord | null;
  streak: Streak | null;
  hintsSeen: HintId[];
};
export type NightView = {
  status: 'ok';
  season: SeasonState;
  night: NightState;
  runNight: NightState | null;
  garden: PlantRecord[];
  me: MeView | null;
  nextNightAt: number;
};
export type RunResponse = { status: 'ok'; run: RunRecord };
export type SubmitPathResponse = {
  status: 'ok';
  run: RunRecord;
  result: ResultCard | null;
};
export type SubmitPathRequest = { path: Dir[] };
export type PlantRequest = { seedId: string; x: number; y: number };
export type PlantResponse = {
  status: 'ok';
  run: RunRecord;
  plant: PlantRecord;
  garden: PlantRecord[];
  result: ResultCard | null;
};
export type FinishResponse = { status: 'ok'; result: ResultCard };
export type HintRequest = { id: HintId };
/** What one player has done over some stretch of nights. */
export type PlayerTotals = {
  nights: number;
  seeds: number;
  plants: number;
  light: number;
  gifts: number;
};
export type AllTimeTotals = PlayerTotals & { seasons: number };
export type Keeper = { rank: number; username: string; light: number };
export type StatsView = {
  status: 'ok';
  seasonId: number;
  me: {
    username: string;
    season: PlayerTotals;
    rank: number | null;
    allTime: AllTimeTotals;
    streak: Streak | null;
  } | null;
  /** The season's keepers, most light first; only the top few. */
  keepers: Keeper[];
  keeperCount: number;
};
export type GardenResponse = {
  status: 'ok';
  season: SeasonState;
  garden: PlantRecord[];
  unlockedZones: ZoneKey[];
  nextZone: NextZone | null;
  heartProgress: number;
  played: boolean;
  nextNightAt: number;
};
