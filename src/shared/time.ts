import { NIGHT_HOUR_UTC } from './config.ts';

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;

export const dayIndex = (ms: number): number => Math.floor(ms / DAY_MS);

/** Calendar day a night belongs to: nights roll at NIGHT_HOUR_UTC, so shift before taking the day. */
export const nightDayIndex = (nightStartedAt: number): number =>
  dayIndex(nightStartedAt - NIGHT_HOUR_UTC * HOUR_MS);

export const nextNightAt = (nowMs: number): number => {
  const today = dayIndex(nowMs) * DAY_MS + NIGHT_HOUR_UTC * HOUR_MS;
  return nowMs < today ? today : today + DAY_MS;
};
