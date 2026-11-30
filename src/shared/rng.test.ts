import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng, hashSeed } from './rng.ts';

test('createRng is deterministic for the same seed', () => {
  const a = createRng(42);
  const b = createRng(42);
  assert.deepEqual(
    [a.next(), a.next(), a.next()],
    [b.next(), b.next(), b.next()]
  );
});

test('next stays in [0, 1)', () => {
  const r = createRng(1);
  for (let i = 0; i < 1000; i++) {
    const v = r.next();
    assert.ok(v >= 0 && v < 1);
  }
});

test('int is inclusive on both ends', () => {
  const r = createRng(7);
  const seen = new Set<number>();
  for (let i = 0; i < 500; i++) seen.add(r.int(1, 3));
  assert.deepEqual([...seen].sort(), [1, 2, 3]);
});

test('hashSeed is stable, non-negative and order-sensitive', () => {
  assert.equal(hashSeed('a', 1), hashSeed('a', 1));
  assert.notEqual(hashSeed('a', 1), hashSeed(1, 'a'));
  assert.ok(Number.isInteger(hashSeed('x')) && hashSeed('x') >= 0);
});

test('shuffle returns a permutation and leaves the input untouched', () => {
  const input = [1, 2, 3, 4, 5];
  const out = createRng(3).shuffle(input);
  assert.deepEqual(input, [1, 2, 3, 4, 5]);
  assert.deepEqual([...out].sort(), [1, 2, 3, 4, 5]);
});

test('pick throws on an empty list', () => {
  assert.throws(() => createRng(1).pick([]));
});
