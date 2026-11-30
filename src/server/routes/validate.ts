import type { PlantRequest } from '../../shared/api.ts';
import type { Dir, HintId } from '../../shared/types.ts';

const DIRS: readonly Dir[] = ['n', 's', 'e', 'w'];
const HINTS: readonly HintId[] = ['walk', 'glow', 'oilLow', 'plant'];

const isDir = (v: unknown): v is Dir => DIRS.some((d) => d === v);
const isHint = (v: unknown): v is HintId => HINTS.some((h) => h === v);

export const parsePath = (body: unknown): Dir[] | null => {
  if (typeof body !== 'object' || body === null || !('path' in body)) return null;
  const { path } = body;
  if (!Array.isArray(path) || !path.every(isDir)) return null;
  return path.filter(isDir);
};

export const parsePlant = (body: unknown): PlantRequest | null => {
  if (typeof body !== 'object' || body === null) return null;
  if (!('seedId' in body) || !('x' in body) || !('y' in body)) return null;
  const { seedId, x, y } = body;
  if (typeof seedId !== 'string' || !Number.isInteger(x) || !Number.isInteger(y)) return null;
  if (typeof x !== 'number' || typeof y !== 'number') return null;
  return { seedId, x, y };
};

export const parseHint = (body: unknown): HintId | null => {
  if (typeof body !== 'object' || body === null || !('id' in body)) return null;
  return isHint(body.id) ? body.id : null;
};
