import type { Streak } from './types.ts';

export const updateStreak = (prev: Streak | null, day: number): Streak => {
  if (!prev) return { lastDay: day, current: 1, best: 1 };
  if (day === prev.lastDay) return prev;
  const current = day === prev.lastDay + 1 ? prev.current + 1 : 1;
  return { lastDay: day, current, best: Math.max(prev.best, current) };
};
