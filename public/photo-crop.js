// The maths of the crop screen, kept apart from the page so `node --test` can check it.
// A view is { zoom, x, y }. Zoom 1 just covers the frame; x and y (0 to 1) are the point of the picture
// that sits in the middle of the frame. It holds no pixels, so it still fits after the phone is turned.
// `ratio` is always the frame's width divided by its height.

export const maxZoom = 4;
export const startView = { zoom: 1, x: 0.5, y: 0.5 };

function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

// How much of the picture's width and height the frame shows, each from 0 to 1.
export function visibleShare(picture, ratio, zoom) {
  const pictureRatio = picture.width / picture.height;
  return {
    width: Math.min(1, ratio / pictureRatio) / zoom,
    height: Math.min(1, pictureRatio / ratio) / zoom,
  };
}

// Every change goes through here, so the picture can never be dragged far enough to show an empty edge.
export function clampView(view, picture, ratio) {
  const zoom = clamp(view.zoom, 1, maxZoom);
  const share = visibleShare(picture, ratio, zoom);
  return {
    zoom,
    x: clamp(view.x, share.width / 2, 1 - share.width / 2),
    y: clamp(view.y, share.height / 2, 1 - share.height / 2),
  };
}

// dx and dy are how far the finger moved, as a share of the frame's width and height.
export function moveView(view, picture, ratio, dx, dy) {
  const share = visibleShare(picture, ratio, view.zoom);
  return clampView({ zoom: view.zoom, x: view.x - dx * share.width, y: view.y - dy * share.height }, picture, ratio);
}

// `at` is the spot to zoom towards, measured from the frame's middle (-0.5 to 0.5), so the part of the
// picture between two pinching fingers stays between them.
export function zoomView(view, picture, ratio, zoom, at = { x: 0, y: 0 }) {
  const nextZoom = clamp(zoom, 1, maxZoom);
  const before = visibleShare(picture, ratio, view.zoom);
  const after = visibleShare(picture, ratio, nextZoom);
  return clampView({
    zoom: nextZoom,
    x: view.x + at.x * (before.width - after.width),
    y: view.y + at.y * (before.height - after.height),
  }, picture, ratio);
}

// The pixels of the picture to keep.
export function cropRect(view, picture, ratio) {
  const { zoom, x, y } = clampView(view, picture, ratio);
  const share = visibleShare(picture, ratio, zoom);
  return {
    left: (x - share.width / 2) * picture.width,
    top: (y - share.height / 2) * picture.height,
    width: share.width * picture.width,
    height: share.height * picture.height,
  };
}
