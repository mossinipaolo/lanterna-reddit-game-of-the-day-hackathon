import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  generateWorld,
  inWorld,
  isWalkable,
  parseZoneKey,
  terrainAt,
  zoneOf,
} from './world.ts';

test('zoneOf maps tiles to 12x12 zones centred on the origin', () => {
  assert.equal(zoneOf(0, 0), '0,0');
  assert.equal(zoneOf(-6, -6), '0,0');
  assert.equal(zoneOf(5, 5), '0,0');
  assert.equal(zoneOf(6, 0), '1,0');
  assert.equal(zoneOf(-7, 0), '-1,0');
  assert.equal(zoneOf(-42, 41), '-3,3');
});

test('inWorld covers exactly -42..41 on both axes', () => {
  assert.ok(inWorld(-42, -42) && inWorld(41, 41));
  assert.ok(!inWorld(42, 0) && !inWorld(0, -43));
});

test('generateWorld is deterministic per seed', () => {
  assert.deepEqual(generateWorld(5).terrain, generateWorld(5).terrain);
  assert.notDeepEqual(generateWorld(5).terrain, generateWorld(6).terrain);
});

test('hearth occupies Chebyshev radius 1 and is ringed by grass', () => {
  const w = generateWorld(9);
  for (let y = -2; y <= 2; y++) {
    for (let x = -2; x <= 2; x++) {
      const inner = Math.max(Math.abs(x), Math.abs(y)) <= 1;
      assert.equal(terrainAt(w, x, y), inner ? 'hearth' : 'grass');
    }
  }
});

test('heart sits at the centre of a ring-3 zone, on grass with grass around it', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const w = generateWorld(seed);
    const { zx, zy } = parseZoneKey(zoneOf(w.heart.x, w.heart.y));
    assert.equal(Math.max(Math.abs(zx), Math.abs(zy)), 3);
    assert.deepEqual(w.heart, { x: zx * 12, y: zy * 12 });
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        assert.equal(terrainAt(w, w.heart.x + dx, w.heart.y + dy), 'grass');
      }
    }
  }
});

test('origin zone is at least 60% walkable', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const w = generateWorld(seed);
    let walk = 0;
    for (let y = -6; y <= 5; y++) {
      for (let x = -6; x <= 5; x++) {
        if (isWalkable(terrainAt(w, x, y))) walk++;
      }
    }
    assert.ok(walk / 144 >= 0.6, `seed ${seed}: ${walk}`);
  }
});

test('terrainAt returns null outside the world', () => {
  assert.equal(terrainAt(generateWorld(1), 100, 0), null);
});
