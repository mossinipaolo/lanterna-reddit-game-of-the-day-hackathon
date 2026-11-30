import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createCamera,
  edgeMarker,
  followTarget,
  screenToWorld,
  worldToScreen,
} from './camera.ts';

test('tile size scales with the viewport and is clamped to 24..56', () => {
  assert.equal(createCamera(300, 300, { x: 0, y: 0 }).tileSize, 27);
  assert.equal(createCamera(2000, 2000, { x: 0, y: 0 }).tileSize, 56);
  assert.equal(createCamera(200, 200, { x: 0, y: 0 }).tileSize, 24);
});

test('the camera centre is drawn at the centre of the screen', () => {
  const cam = createCamera(400, 600, { x: 3, y: -2 });
  const { sx, sy } = worldToScreen(cam, 3, -2);
  assert.equal(sx + cam.tileSize / 2, 200);
  assert.equal(sy + cam.tileSize / 2, 300);
});

test('screenToWorld inverts worldToScreen', () => {
  const cam = createCamera(375, 812, { x: 1, y: 1 });
  for (const [x, y] of [
    [0, 0],
    [4, -3],
    [-5, 6],
  ] as const) {
    const { sx, sy } = worldToScreen(cam, x, y);
    assert.deepEqual(
      screenToWorld(cam, sx + cam.tileSize / 2, sy + cam.tileSize / 2),
      { x, y }
    );
  }
});

test('followTarget with alpha 1 lands exactly on the target', () => {
  const cam = followTarget(
    createCamera(400, 400, { x: 0, y: 0 }),
    { x: 5, y: -7 },
    1
  );
  assert.equal(cam.cx, 5);
  assert.equal(cam.cy, -7);
});

const view = { cx: 0, cy: 0, tileSize: 40, width: 400, height: 800 };
const insets = { top: 60, right: 20, bottom: 100, left: 20 };

test('no edge marker when the target is on screen', () => {
  assert.equal(edgeMarker(view, { x: 2, y: 2 }, insets), null);
});

test('an off-screen target to the right is marked on the right edge, pointing right', () => {
  const m = edgeMarker(view, { x: 50, y: 0 }, insets);
  assert.ok(m);
  if (!m) return;
  assert.equal(Math.round(m.sx), 380);
  assert.ok(m.sy > 60 && m.sy < 700);
  assert.ok(Math.abs(m.angle) < 0.1);
});

test('an off-screen target straight up is marked under the header, pointing up', () => {
  const m = edgeMarker(view, { x: 0, y: -100 }, insets);
  assert.ok(m);
  if (!m) return;
  assert.equal(Math.round(m.sy), 60);
  assert.ok(Math.abs(m.angle + Math.PI / 2) < 0.1);
});
