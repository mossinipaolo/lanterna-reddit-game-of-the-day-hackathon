import type { Store } from './store.ts';

/** In-memory Store for tests. */
export const createMemoryStore = (): Store => {
  const strings = new Map<string, string>();
  const hashes = new Map<string, Map<string, string>>();
  const zsets = new Map<string, Map<string, number>>();

  const hash = (key: string): Map<string, string> => {
    const existing = hashes.get(key);
    if (existing) return existing;
    const created = new Map<string, string>();
    hashes.set(key, created);
    return created;
  };
  const zset = (key: string): Map<string, number> => {
    const existing = zsets.get(key);
    if (existing) return existing;
    const created = new Map<string, number>();
    zsets.set(key, created);
    return created;
  };

  return {
    get: async (key) => strings.get(key),
    set: async (key, value) => {
      strings.set(key, value);
      return 'OK';
    },
    del: async (...keys) => {
      for (const k of keys) {
        strings.delete(k);
        hashes.delete(k);
        zsets.delete(k);
      }
    },
    hGet: async (key, field) => hashes.get(key)?.get(field),
    hGetAll: async (key) => Object.fromEntries(hashes.get(key) ?? []),
    hSet: async (key, fieldValues) => {
      const h = hash(key);
      let added = 0;
      for (const [f, v] of Object.entries(fieldValues)) {
        if (!h.has(f)) added++;
        h.set(f, v);
      }
      return added;
    },
    hSetNX: async (key, field, value) => {
      const h = hash(key);
      if (h.has(field)) return 0;
      h.set(field, value);
      return 1;
    },
    hDel: async (key, fields) => {
      const h = hashes.get(key);
      let removed = 0;
      for (const f of fields) if (h?.delete(f)) removed++;
      return removed;
    },
    hIncrBy: async (key, field, value) => {
      const h = hash(key);
      const next = Number(h.get(field) ?? '0') + value;
      h.set(field, String(next));
      return next;
    },
    zIncrBy: async (key, member, value) => {
      const z = zset(key);
      const next = (z.get(member) ?? 0) + value;
      z.set(member, next);
      return next;
    },
    zRange: async (key, start, stop, options) => {
      const sorted = [...(zsets.get(key) ?? [])]
        .map(([member, score]) => ({ member, score }))
        .sort((a, b) => a.score - b.score || a.member.localeCompare(b.member));
      if (options.reverse) sorted.reverse();
      const end = stop < 0 ? sorted.length + stop : stop;
      return sorted.slice(start, end + 1);
    },
  };
};
