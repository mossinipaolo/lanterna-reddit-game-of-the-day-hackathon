import type { Dir } from '../../shared/types.ts';

/** Local key for an unfinished walk, so a reload resumes it; one per gardener, night and season. */
export const pathKey = (seasonId: number, night: number, username: string) =>
  `lanterna:path:${seasonId}:${night}:${username}`;

export const readPath = (key: string): Dir[] => {
  try {
    const raw = window.localStorage.getItem(key);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter(
          (d): d is Dir => d === 'n' || d === 's' || d === 'e' || d === 'w'
        )
      : [];
  } catch {
    return [];
  }
};

export const writePath = (key: string, path: Dir[] | null): void => {
  try {
    if (path) window.localStorage.setItem(key, JSON.stringify(path));
    else window.localStorage.removeItem(key);
  } catch {
    // storage may be unavailable; resuming will restart from the hearth
  }
};
