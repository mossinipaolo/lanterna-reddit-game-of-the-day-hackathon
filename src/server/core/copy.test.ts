import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEMO_GARDENER } from '../../shared/config.ts';
import { gardenerLabel } from '../../shared/copy.ts';
import { finaleComment, heroLine, nightTitle, recapComment } from './copy.ts';

test('nightTitle names the night and the game', () => {
  assert.equal(nightTitle(1), 'Night 1 · Lanterna');
});

test('gardenerLabel credits demo plants honestly', () => {
  assert.equal(gardenerLabel(DEMO_GARDENER), 'the founding gardeners');
  assert.equal(gardenerLabel('ana'), 'u/ana');
});

test('heroLine thanks the first planter of an oil gift', () => {
  assert.equal(
    heroLine({ kind: 'oil', username: 'ana', others: 5, strength: 3 }),
    'Thanks to u/ana and 5 others, tonight everyone has +3 oil.'
  );
  assert.equal(
    heroLine({ kind: 'oil', username: 'ana', others: 0, strength: 2 }),
    'Thanks to u/ana, tonight everyone has +2 oil.'
  );
});

test('heroLine describes revealed rare seeds', () => {
  assert.equal(
    heroLine({ kind: 'reveal', username: 'ana', others: 0, strength: 1 }),
    "Thanks to u/ana, a rare seed is marked on tonight's map."
  );
  assert.equal(
    heroLine({ kind: 'reveal', username: 'ana', others: 9, strength: 2 }),
    "Thanks to u/ana and 9 others, 2 rare seeds are marked on tonight's map."
  );
});

test('heroLine announces root bridges', () => {
  assert.equal(
    heroLine({ kind: 'bridge', username: DEMO_GARDENER, others: 0, strength: 1 }),
    'Thanks to the founding gardeners, a root bridge crosses the water tonight.'
  );
});

test('recapComment counts in the singular when there is one of something', () => {
  const text = recapComment(
    { night: 3, players: 1, rareFound: 1, plants: 1, newZones: 1, zonesReached: 1, reachedOpensOn: 5 },
    [],
    false
  );
  assert.equal(
    text,
    [
      '**Night 3 is over.**',
      '',
      '- 1 gardener explored the dark',
      '- 1 rare seed found',
      '- 1 new plant in the garden',
      '- 1 zone woke fully',
      `- The light reached 1 new zone. Explore and plant there now; it wakes fully on night 5.`,
    ].join('\n')
  );
});

test('recapComment says when several touched zones will open', () => {
  const text = recapComment(
    { night: 5, players: 2, rareFound: 0, plants: 3, newZones: 0, zonesReached: 2, reachedOpensOn: 10 },
    [],
    false
  );
  assert.ok(
    text.endsWith(
      `- The light reached 2 new zones. Explore and plant there now; they wake fully on night 10.`
    )
  );
});

test('recapComment counts in the plural and skips zones the light did not reach', () => {
  const text = recapComment({ night: 2, players: 5, rareFound: 0, plants: 4, newZones: 0 }, [], true);
  assert.equal(
    text,
    [
      '**Night 2 is over.**',
      '',
      '- 5 gardeners explored the dark',
      '- 0 rare seeds found',
      '- 4 new plants in the garden',
      '',
      'The heart of the world is lit.',
    ].join('\n')
  );
});

test('heroLine counts one other planter in the singular', () => {
  assert.equal(
    heroLine({ kind: 'bridge', username: 'ana', others: 1, strength: 1 }),
    'Thanks to u/ana and 1 other, a root bridge crosses the water tonight.'
  );
});

test('finaleComment celebrates the heart only when the light reached it', () => {
  const top = [{ username: 'ana', light: 1 }];
  assert.equal(
    finaleComment(top, 9, true),
    [
      '**The light has reached the heart of the world.** The season ends after 9 nights.',
      '',
      'Keepers who brought the most light:',
      '1. u/ana — 1 tile',
      '',
      'Thank you, gardeners. A new season begins soon.',
    ].join('\n')
  );
  assert.equal(
    finaleComment([], 6, false),
    [
      '**The season closes before the light reached the heart.** It ran for 6 nights.',
      '',
      'Thank you, gardeners. A new season begins soon.',
    ].join('\n')
  );
});
