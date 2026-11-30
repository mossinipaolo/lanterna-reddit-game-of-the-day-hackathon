import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { PlantRecord, ResultCard } from '../../shared/types.ts';
import {
  allTimeStats,
  blockedText,
  errorText,
  FIRST_NIGHT_GOAL,
  goalLine,
  finaleLine,
  heartMeterText,
  heartPercent,
  heartShiftText,
  keeperLight,
  nextZoneText,
  plantEffect,
  rarityText,
  resultHeadline,
  resultStats,
  seasonStats,
  seedsLeftText,
  tonightNotes,
  CLOSED_LAND_TEXT,
} from './copy.ts';

test('a finished season gets its own message', () => {
  assert.equal(
    errorText('finale'),
    'This season is complete. A new one begins soon.'
  );
});

test('a missing season tells the player the garden is asleep', () => {
  assert.equal(
    errorText('noSeason'),
    'The garden is still asleep. Check back soon.'
  );
});

test('tonight notes thank the gardeners whose gifts are active', () => {
  assert.deepEqual(
    tonightNotes({
      heroes: [{ kind: 'oil', username: 'ana', others: 0, strength: 2 }],
    }),
    ['Thanks to u/ana, tonight everyone has +2 oil.']
  );
});

test('no active gifts means no notes', () => {
  assert.deepEqual(tonightNotes({ heroes: [] }), []);
});

test('a blocked step says what is in the way', () => {
  assert.equal(blockedText('rock'), 'A rock blocks the way');
  assert.equal(blockedText('tree'), 'The trees grow too thick here');
  assert.equal(blockedText('water'), 'Water — a root bridge could cross it');
  assert.equal(
    blockedText('locked'),
    'Still dark beyond — grow the light to open this land'
  );
  assert.equal(blockedText('edge'), 'The world ends here');
});

test('the next zone line counts tiles, then the nights until the land opens', () => {
  assert.equal(nextZoneText(null), null);
  assert.equal(
    nextZoneText({ kind: 'tiles', tiles: 1 }),
    '1 tile to the next zone'
  );
  assert.equal(
    nextZoneText({ kind: 'tiles', tiles: 4 }),
    '4 tiles to the next zone'
  );
  assert.equal(
    nextZoneText({ kind: 'wakes', nights: 1 }),
    'New land wakes fully next night'
  );
  assert.equal(
    nextZoneText({ kind: 'wakes', nights: 3 }),
    'New land wakes fully in 3 nights'
  );
});

test('every plant says what it does for the garden', () => {
  assert.equal(plantEffect('glowsprout'), 'Lights the tiles right around it');
  assert.equal(plantEffect('lumenFern'), 'Lights a small circle around it');
  assert.equal(plantEffect('beaconBloom'), 'Lights a wide circle around it');
  assert.equal(plantEffect('oilberry'), 'Tomorrow, everyone carries more oil');
  assert.equal(
    plantEffect('moonEye'),
    "Tomorrow, rare seeds are marked on everyone's map"
  );
  assert.equal(
    plantEffect('rootBridge'),
    'Tomorrow, roots bridge the water for everyone'
  );
});

test('the plant screen counts the seeds still to plant', () => {
  assert.equal(seedsLeftText(1), '1 seed to plant');
  assert.equal(seedsLeftText(3), '3 seeds to plant');
  assert.equal(seedsLeftText(0), 'All seeds planted');
});

const result = (overrides: Partial<ResultCard> = {}): ResultCard => ({
  collected: 2,
  planted: [],
  lightAdded: 0,
  streak: { lastDay: 1, current: 1, best: 1 },
  rank: null,
  ...overrides,
});
const planted: PlantRecord = {
  x: 1,
  y: 1,
  plant: 'rootBridge',
  username: 'ana',
  night: 1,
  radius: 0,
  plantedAt: 0,
};

test('the result headline tells the story of the night', () => {
  assert.equal(
    resultHeadline(result({ collected: 0 })),
    'The dark kept its seeds tonight'
  );
  assert.equal(
    resultHeadline(result()),
    'Your seeds faded before they took root'
  );
  assert.equal(
    resultHeadline(result({ planted: [planted], lightAdded: 1 })),
    'You lit 1 new tile'
  );
  assert.equal(
    resultHeadline(result({ planted: [planted, planted], lightAdded: 76 })),
    'You lit 76 new tiles'
  );
  assert.equal(
    resultHeadline(result({ planted: [planted] })),
    'Your gift wakes with the next night'
  );
});

test('result stats show seeds, light, streak and rank when there is one', () => {
  assert.deepEqual(resultStats(result({ collected: 1, lightAdded: 9 })), [
    { value: '1', label: 'seed found' },
    { value: '9', label: 'tiles lit' },
    { value: '1', label: 'night streak' },
  ]);
  assert.deepEqual(
    resultStats(
      result({
        lightAdded: 1,
        streak: { lastDay: 3, current: 2, best: 5 },
        rank: 3,
      })
    ),
    [
      { value: '2', label: 'seeds found' },
      { value: '1', label: 'tile lit' },
      { value: '2', label: 'night streak, best 5' },
      // the rank comes from the season's keepers, not from tonight alone
      { value: '#3', label: 'this season' },
    ]
  );
});

test('the finale line only claims the heart when it was lit', () => {
  assert.equal(finaleLine(true), 'The light reached the heart of the world');
  assert.equal(
    finaleLine(false),
    'The season closed before the light reached the heart'
  );
});

test('the goal line is for players who have not finished a night yet', () => {
  assert.equal(goalLine(null), FIRST_NIGHT_GOAL);
  assert.equal(
    goalLine({ username: 'ana', run: null, streak: null, hintsSeen: [] }),
    FIRST_NIGHT_GOAL
  );
  assert.equal(
    goalLine({
      username: 'ana',
      run: null,
      streak: { lastDay: 1, current: 1, best: 1 },
      hintsSeen: [],
    }),
    null
  );
});

test('heartPercent rounds down, so 100% only ever means the heart is lit', () => {
  assert.equal(heartPercent(0.58), 58);
  assert.equal(heartPercent(0.999), 99);
  assert.equal(heartPercent(1), 100);
});

test('heartMeterText says how far the light has come', () => {
  assert.equal(heartMeterText(0.41), '41% of the way to the heart');
  assert.equal(heartMeterText(1), 'The light reached the heart');
});

test('heartShiftText credits the player only when the light moved', () => {
  assert.equal(
    heartShiftText({ before: 0.41, after: 0.43 }),
    'You carried the light from 41% to 43% of the way to the heart'
  );
  assert.equal(
    heartShiftText({ before: 0.41, after: 0.414 }),
    '41% of the way to the heart'
  );
  assert.equal(
    heartShiftText({ before: 0.97, after: 1 }),
    'Your light reached the heart of the world'
  );
  assert.equal(
    heartShiftText({ before: 1, after: 1 }),
    'The light reached the heart'
  );
});

const statsMe = {
  username: 'ana',
  season: { nights: 1, seeds: 3, plants: 2, light: 14, gifts: 1 },
  rank: 2,
  allTime: {
    nights: 6,
    seeds: 20,
    plants: 15,
    light: 90,
    gifts: 3,
    seasons: 2,
  },
  streak: { lastDay: 10, current: 1, best: 4 },
};

test('season stats count the nights and place the player among the keepers', () => {
  assert.deepEqual(seasonStats(statsMe, 14), [
    { value: '1', label: 'night played' },
    { value: '3', label: 'seeds found' },
    { value: '2', label: 'plants grown' },
    { value: '14', label: 'tiles lit' },
    { value: '1', label: 'gift given' },
    { value: '#2', label: 'of 14 keepers' },
  ]);
});

test('a player with no light yet is not ranked', () => {
  const stats = seasonStats({ ...statsMe, rank: null }, 3);
  assert.deepEqual(stats.at(-1), { value: '-', label: 'not ranked yet' });
});

test('all-time stats add up every season and the best streak', () => {
  assert.deepEqual(allTimeStats(statsMe), [
    { value: '2', label: 'seasons' },
    { value: '6', label: 'nights played' },
    { value: '20', label: 'seeds found' },
    { value: '15', label: 'plants grown' },
    { value: '90', label: 'tiles lit' },
    { value: '4', label: 'best night streak' },
  ]);
});

test('a keeper row says how much light they added', () => {
  assert.equal(keeperLight(1), '1 tile');
  assert.equal(keeperLight(52), '52 tiles');
});

test('dropping a seed on land that has not started to wake says so', () => {
  assert.equal(CLOSED_LAND_TEXT, 'This land has not started to wake yet');
});

test('the legend says how far each kind of seed glows', () => {
  assert.equal(
    rarityText('common'),
    "Common · seen only in your lantern's light"
  );
  assert.equal(rarityText('uncommon'), 'Uncommon · glows from 4 tiles away');
  assert.equal(rarityText('rare'), 'Rare · glows from 7 tiles away');
});
