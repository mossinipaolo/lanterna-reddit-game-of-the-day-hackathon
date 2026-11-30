import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HINT_COPY, nextHint } from './hints.ts';

const base = { phase: 'explore', oil: 20, seenSeedGlow: false, hintsSeen: [] } as const;

test('the walk hint comes first when exploring', () => {
  assert.equal(nextHint(base), 'walk');
});

test('the glow hint appears once a glow is in view', () => {
  assert.equal(nextHint({ ...base, hintsSeen: ['walk'], seenSeedGlow: true }), 'glow');
  assert.equal(nextHint({ ...base, hintsSeen: ['walk'] }), null);
});

test('the oil hint appears at 5 oil or less', () => {
  assert.equal(nextHint({ ...base, hintsSeen: ['walk'], oil: 5 }), 'oilLow');
  assert.equal(nextHint({ ...base, hintsSeen: ['walk'], oil: 6 }), null);
});

test('the plant hint appears when planting starts', () => {
  assert.equal(nextHint({ ...base, phase: 'plant' }), 'plant');
});

test('a hint already seen never comes back', () => {
  assert.equal(nextHint({ ...base, phase: 'plant', hintsSeen: ['plant'] }), null);
  assert.equal(nextHint({ ...base, phase: 'start' }), null);
});

test('hint copy matches the spec', () => {
  assert.equal(HINT_COPY.walk, 'Tap a tile to walk');
  assert.equal(HINT_COPY.glow, 'Seeds glow — rarer ones shine farther');
  assert.equal(HINT_COPY.oilLow, 'Your oil is running low');
  assert.equal(HINT_COPY.plant, 'Plant it where you want the light to grow');
});
