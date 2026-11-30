import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pathKey } from './pathStore.ts';

test('each gardener resumes only their own walk', () => {
  assert.notEqual(pathKey(1, 3, 'ana'), pathKey(1, 3, 'bo'));
});

test('a walk belongs to one night of one season', () => {
  assert.notEqual(pathKey(1, 3, 'ana'), pathKey(1, 4, 'ana'));
  assert.notEqual(pathKey(1, 3, 'ana'), pathKey(2, 3, 'ana'));
});
