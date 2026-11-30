import { test } from 'node:test';
import assert from 'node:assert/strict';
import { updateStreak } from './streak.ts';

test('a first night starts a streak of 1', () => {
  assert.deepEqual(updateStreak(null, 100), { lastDay: 100, current: 1, best: 1 });
});

test('playing twice on the same day leaves the streak unchanged', () => {
  const s = { lastDay: 100, current: 3, best: 5 };
  assert.deepEqual(updateStreak(s, 100), s);
});

test('the next day extends the streak', () => {
  assert.deepEqual(updateStreak({ lastDay: 100, current: 1, best: 1 }, 101), {
    lastDay: 101,
    current: 2,
    best: 2,
  });
});

test('a gap resets the streak but keeps the best', () => {
  assert.deepEqual(updateStreak({ lastDay: 101, current: 4, best: 4 }, 105), {
    lastDay: 105,
    current: 1,
    best: 4,
  });
});
