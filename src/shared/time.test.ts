import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayIndex, nextNightAt } from './time.ts';

test('nextNightAt is the next 12:00 UTC strictly after now', () => {
  assert.equal(nextNightAt(Date.UTC(2026, 10, 16, 11, 0)), Date.UTC(2026, 10, 16, 12, 0));
  assert.equal(nextNightAt(Date.UTC(2026, 10, 16, 12, 0)), Date.UTC(2026, 10, 17, 12, 0));
  assert.equal(nextNightAt(Date.UTC(2026, 10, 16, 23, 30)), Date.UTC(2026, 10, 17, 12, 0));
});

test('dayIndex counts whole UTC days', () => {
  assert.equal(dayIndex(Date.UTC(1970, 0, 2, 5)), 1);
});
