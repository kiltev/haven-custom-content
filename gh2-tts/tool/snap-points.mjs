const TILE_SNAP_HEIGHT = 0.1;
const CARD_SNAP_HEIGHT = 0.4;
const TILE_HALF_HEIGHT = 1;
const CARD_HALF_WIDTH = 1.056;
const CARD_HALF_HEIGHT = 1.526;
const DECIMALS = 4;

function rounded(value) {
  return Number(value.toFixed(DECIMALS));
}

function localPoint([across, down], halfWidth, halfHeight) {
  return { x: rounded((1 - 2 * across) * halfWidth), z: rounded((2 * down - 1) * halfHeight) };
}

function snapPoint(point, halfWidth, halfHeight, height) {
  const { x, z } = localPoint(point, halfWidth, halfHeight);
  return { Position: { x, y: height, z } };
}

export function tileSnapPoints(points, aspect) {
  return points.map((point) => snapPoint(point, aspect, TILE_HALF_HEIGHT, TILE_SNAP_HEIGHT));
}

export function cardSnapPoints(points) {
  return points.map((point) => snapPoint(point, CARD_HALF_WIDTH, CARD_HALF_HEIGHT, CARD_SNAP_HEIGHT));
}

export function cardPosition(point) {
  const { x, z } = localPoint(point, CARD_HALF_WIDTH, CARD_HALF_HEIGHT);
  return [x, z];
}
