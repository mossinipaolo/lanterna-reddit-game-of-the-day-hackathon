import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flatWorld } from '../../shared/test-helpers.ts';
import type { PlantRecord, ZoneKey } from '../../shared/types.ts';
import { heartShift } from './heart.ts';

const everywhere = new Set<ZoneKey>(['-1,0', '0,0', '1,0', '2,0']);

const plant = (x: number, y: number, username = 'me'): PlantRecord => ({
  x,
  y,
  plant: 'lumenFern',
  username,
  night: 1,
  radius: 1,
  plantedAt: 0,
});

test('heartShift measures the light without and with tonight’s plants', () => {
  // flatWorld puts the heart at (36, 0); the hearth lights out to x = 2.
  const mine = plant(19, 0);
  const shift = heartShift(flatWorld(), [mine], [mine], everywhere);
  assert.equal(shift.before, 0);
  assert.equal(shift.after, 1 - 16 / 34);
});

test('heartShift keeps other gardeners’ plants in both measures', () => {
  const theirs = plant(9, 0, 'other');
  const mine = plant(-10, 0);
  const shift = heartShift(flatWorld(), [theirs, mine], [mine], everywhere);
  assert.equal(shift.before, 1 - 26 / 34);
  assert.equal(shift.after, shift.before);
});

test('heartShift does not count light growing in land that is not open yet', () => {
  const mine = plant(19, 0);
  const shift = heartShift(
    flatWorld(),
    [mine],
    [mine],
    new Set<ZoneKey>(['0,0'])
  );
  assert.equal(shift.after, shift.before);
});
