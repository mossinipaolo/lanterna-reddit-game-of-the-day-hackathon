import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { SeedSpawn } from '../../shared/types.ts';
import { groupInventory } from './inventory.ts';

const seed = (id: string, plant: SeedSpawn['plant']): SeedSpawn => ({ id, x: 0, y: 0, plant });

test('seeds of the same plant share one group, in the order first found', () => {
  const groups = groupInventory([
    seed('a', 'lumenFern'),
    seed('b', 'glowsprout'),
    seed('c', 'lumenFern'),
  ]);
  assert.deepEqual(groups, [
    { plant: 'lumenFern', ids: ['a', 'c'] },
    { plant: 'glowsprout', ids: ['b'] },
  ]);
});

test('an empty inventory has no groups', () => {
  assert.deepEqual(groupInventory([]), []);
});
