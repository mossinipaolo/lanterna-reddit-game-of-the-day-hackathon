import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeLit,
  discTiles,
  distanceToNextZone,
  heartProgress,
  isHeartLit,
  lightBoost,
  nextZone,
  openLight,
  wakeNightsFor,
  wakeZones,
  zonesReachedByLight,
} from './light.ts';
import { flatWorld } from './test-helpers.ts';
import { tileKey } from './world.ts';
import type { ZoneKey } from './types.ts';

test('discTiles uses dx^2 + dy^2 <= r^2 + r and is empty for radius 0', () => {
  assert.equal(discTiles(0, 0, 1).length, 9);
  assert.equal(discTiles(0, 0, 2).length, 21);
  assert.equal(discTiles(0, 0, 0).length, 0);
});

test('computeLit always includes the hearth disc of radius 2', () => {
  const lit = computeLit([]);
  assert.equal(lit.size, 21);
  assert.ok(lit.has('0,0') && lit.has('2,0'));
  assert.ok(!lit.has('2,2'));
});

test('computeLit adds the light of each plant', () => {
  assert.ok(computeLit([{ x: 3, y: 0, radius: 1 }]).has('4,0'));
});

test('plants keep their own light however few gardeners there are', () => {
  // the waking land sets the pace now; a bigger light for small groups only
  // filled the open land faster and left later seeds with nowhere useful to go
  assert.equal(lightBoost(0), 0);
  assert.equal(lightBoost(9), 0);
  assert.equal(lightBoost(50), 0);
});

test('zonesReachedByLight lists locked zones that contain lit tiles', () => {
  const lit = computeLit([{ x: 5, y: 0, radius: 2 }]);
  assert.deepEqual(zonesReachedByLight(lit, new Set<ZoneKey>(['0,0'])), [
    '1,0',
  ]);
});

test('heartProgress goes from 0 with only the hearth to 1 when the heart is lit', () => {
  const w = flatWorld();
  assert.equal(heartProgress(w, computeLit([])), 0);
  assert.equal(heartProgress(w, computeLit([{ x: 36, y: 0, radius: 1 }])), 1);
});

test('isHeartLit is false with only the hearth', () => {
  assert.equal(isHeartLit(flatWorld(), computeLit([])), false);
  assert.equal(
    isHeartLit(flatWorld(), computeLit([{ x: 36, y: 0, radius: 1 }])),
    true
  );
});

test('distanceToNextZone measures from the light to the nearest locked zone', () => {
  assert.equal(
    distanceToNextZone(computeLit([]), new Set<ZoneKey>(['0,0'])),
    4
  );
});

test('a zone the light reaches wakes some nights later and keeps that date', () => {
  // a plant at (5, 0) spills light into the closed zone to the east
  const lit = computeLit([{ x: 5, y: 0, radius: 2 }]);
  const unlocked = new Set<ZoneKey>(['0,0']);
  const first = wakeZones(lit, unlocked, [], 4);
  assert.deepEqual(first, [{ zone: '1,0', opensOn: 4 + wakeNightsFor('1,0') }]);
  assert.deepEqual(wakeZones(lit, unlocked, first, 6), first);
});

test('nextZone counts tiles to closed land, then nights until it opens', () => {
  const unlocked = new Set<ZoneKey>(['0,0']);
  assert.deepEqual(nextZone(computeLit([]), unlocked, [], 1), {
    kind: 'tiles',
    tiles: 4,
  });
  const lit = computeLit([{ x: 5, y: 0, radius: 2 }]);
  assert.deepEqual(nextZone(lit, unlocked, [], 1), {
    kind: 'wakes',
    nights: wakeNightsFor('1,0'),
  });
  assert.deepEqual(nextZone(lit, unlocked, [{ zone: '1,0', opensOn: 3 }], 2), {
    kind: 'wakes',
    nights: 1,
  });
});

test('land near the hearth wakes in a couple of nights, land near the heart takes longest', () => {
  assert.equal(wakeNightsFor('1,0'), 2);
  assert.equal(wakeNightsFor('-1,1'), 2);
  assert.equal(wakeNightsFor('2,-1'), 5);
  assert.equal(wakeNightsFor('3,3'), 6);
});

test('openLight leaves out plants growing in land that is not open yet', () => {
  // (3, 0) grows in the hearth's zone; (9, 0) in the zone to the east
  const plants = [
    { x: 3, y: 0, radius: 1 },
    { x: 9, y: 0, radius: 1 },
  ];
  const lit = openLight(plants, new Set<ZoneKey>(['0,0']));
  assert.ok(lit.has(tileKey(4, 0)));
  assert.ok(!lit.has(tileKey(9, 0)));
  assert.ok(
    openLight(plants, new Set<ZoneKey>(['0,0', '1,0'])).has(tileKey(9, 0))
  );
});
