import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WORLD_MAX, WORLD_MIN } from '../../shared/config.ts';
import {
  GLIDE_STOP_SPEED,
  TAP_SLOP_PX,
  glide,
  isTap,
  panFocus,
  releaseVelocity,
} from './gesture.ts';

test('a touch that barely moves is a tap', () => {
  assert.equal(isTap(3, 4), true);
  assert.equal(isTap(TAP_SLOP_PX, 0), false);
});

test('dragging the map moves the view against the finger and stays over the world', () => {
  assert.deepEqual(panFocus({ x: 5, y: 5 }, 40, -20, 20), { x: 3, y: 6 });
  assert.deepEqual(panFocus({ x: WORLD_MIN, y: WORLD_MAX }, 400, -400, 20), {
    x: WORLD_MIN,
    y: WORLD_MAX,
  });
});

test('the release speed comes from the last moments of the drag', () => {
  const samples = [
    { t: 0, x: 0, y: 0 },
    { t: 400, x: 10, y: 0 },
    { t: 450, x: 30, y: 10 },
    { t: 500, x: 50, y: 20 },
  ];
  // only the last 100 ms count: 40 px right and 20 px down in 100 ms
  assert.deepEqual(releaseVelocity(samples, 500), { x: 0.4, y: 0.2 });
});

test('a quick flick counts even when the moves arrive far apart', () => {
  // a slow device: the finger lifts 60 ms after its last move, still going
  const samples = [
    { t: 0, x: 0, y: 0 },
    { t: 60, x: 15, y: 0 },
    { t: 120, x: 30, y: 0 },
  ];
  assert.deepEqual(releaseVelocity(samples, 180), { x: 0.25, y: 0 });
});

test('a finger that stopped before lifting does not fling the map', () => {
  const samples = [
    { t: 0, x: 0, y: 0 },
    { t: 50, x: 40, y: 0 },
  ];
  assert.deepEqual(releaseVelocity(samples, 400), { x: 0, y: 0 });
  assert.deepEqual(releaseVelocity([{ t: 10, x: 5, y: 5 }], 20), {
    x: 0,
    y: 0,
  });
});

test('a fling glides on, slows down, and comes to rest', () => {
  const first = glide({ x: 1, y: 0 }, 16);
  assert.ok(first.moved.x > 15 && first.moved.x <= 16);
  assert.ok(first.velocity.x < 1 && first.velocity.x > 0.9);
  let v = first.velocity;
  let travelled = first.moved.x;
  for (let i = 0; i < 200 && (v.x !== 0 || v.y !== 0); i++) {
    const g = glide(v, 16);
    v = g.velocity;
    travelled += g.moved.x;
  }
  assert.deepEqual(v, { x: 0, y: 0 });
  assert.ok(travelled > 200 && travelled < 400, `travelled ${travelled}`);
});

test('a slow fling stops right away', () => {
  const g = glide({ x: GLIDE_STOP_SPEED / 2, y: 0 }, 16);
  assert.deepEqual(g.velocity, { x: 0, y: 0 });
  assert.deepEqual(g.moved, { x: 0, y: 0 });
});
