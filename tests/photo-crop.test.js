import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { clampView, cropRect, maxZoom, moveView, startView, zoomView } from '../public/photo-crop.js';

const pictures = {
  screenshot: { width: 1179, height: 2556 },
  landscape: { width: 4032, height: 3024 },
  square: { width: 900, height: 900 },
  tiny: { width: 40, height: 30 },
};
const ratios = { main: 20 / 21, square: 1 };

function near(actual, expected, message) {
  assert.ok(Math.abs(actual - expected) < 1e-6, `${message ?? ''} expected ${expected}, got ${actual}`);
}

function eachCase(run) {
  for (const [pictureName, picture] of Object.entries(pictures)) {
    for (const [frameName, ratio] of Object.entries(ratios)) run(picture, ratio, `${pictureName} in ${frameName}`);
  }
}

describe('Batch 7: framing a photo', () => {
  test('untouched, the crop is the largest centred part with the frame\'s shape', () => {
    for (const [picture, expected] of [
      [pictures.screenshot, { left: 0, top: 688.5, width: 1179, height: 1179 }],
      [pictures.landscape, { left: 504, top: 0, width: 3024, height: 3024 }],
      [pictures.square, { left: 0, top: 0, width: 900, height: 900 }],
    ]) {
      const rect = cropRect(startView, picture, 1);
      for (const side of Object.keys(expected)) near(rect[side], expected[side], side);
    }
  });

  test('however it is dragged and zoomed, the crop keeps the frame\'s shape and stays inside the picture', () => {
    eachCase((picture, ratio, name) => {
      let view = startView;
      for (const [dx, dy, zoom] of [[9, 9, 1], [-9, -9, 2.5], [0.3, -0.2, 99], [-50, 50, 1.2], [5, 5, 0.01]]) {
        view = zoomView(moveView(view, picture, ratio, dx, dy), picture, ratio, zoom, { x: 0.5, y: -0.5 });
        const rect = cropRect(view, picture, ratio);
        near(rect.width / rect.height, ratio, `${name} shape`);
        assert.ok(rect.left >= -1e-6 && rect.top >= -1e-6, `${name} starts inside`);
        assert.ok(rect.left + rect.width <= picture.width + 1e-6 && rect.top + rect.height <= picture.height + 1e-6, `${name} ends inside`);
        assert.ok(view.zoom >= 1 && view.zoom <= maxZoom, `${name} zoom`);
      }
    });
  });

  test('the picture follows the finger: dragging it down shows what was above', () => {
    const top = cropRect(moveView(startView, pictures.screenshot, 1, 0, 0.5), pictures.screenshot, 1).top;
    near(top, 688.5 - 1179 / 2);
    assert.equal(cropRect(moveView(startView, pictures.screenshot, 1, 0, 10), pictures.screenshot, 1).top, 0);
  });

  test('zooming in can leave a screenshot\'s status bar out', () => {
    const view = zoomView(startView, pictures.screenshot, ratios.main, 2);
    const rect = cropRect(moveView(view, pictures.screenshot, ratios.main, 0, 0.4), pictures.screenshot, ratios.main);
    assert.ok(rect.top > 150);
    near(rect.width, 1179 / 2);
  });

  test('a pinch keeps the spot between the fingers where it is', () => {
    const at = { x: 0.3, y: -0.2 };
    const spot = (view) => {
      const rect = cropRect(view, pictures.landscape, 1);
      return [rect.left + (at.x + 0.5) * rect.width, rect.top + (at.y + 0.5) * rect.height];
    };
    const start = clampView({ zoom: 1.5, x: 0.5, y: 0.5 }, pictures.landscape, 1);
    const [x, y] = spot(start);
    const [nextX, nextY] = spot(zoomView(start, pictures.landscape, 1, 3, at));
    near(nextX, x);
    near(nextY, y);
  });

  test('a saved view is brought back inside if it no longer fits', () => {
    assert.deepEqual(clampView({ zoom: 0.2, x: -3, y: 7 }, pictures.square, 1), startView);
  });
});
