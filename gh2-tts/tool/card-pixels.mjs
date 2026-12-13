import sharp from "sharp";

export const CARD_WIDTH = 750;
export const CARD_HEIGHT = 1050;
export const CHANNELS = 3;

export class IntegralImage {
  constructor(values) {
    this.sums = new Float64Array((CARD_WIDTH + 1) * (CARD_HEIGHT + 1));
    for (let row = 0; row < CARD_HEIGHT; row++) this.addRow(values, row);
  }

  addRow(values, row) {
    let rowSum = 0;
    for (let column = 0; column < CARD_WIDTH; column++) {
      rowSum += values[row * CARD_WIDTH + column];
      this.sums[(row + 1) * (CARD_WIDTH + 1) + column + 1] = this.sums[row * (CARD_WIDTH + 1) + column + 1] + rowSum;
    }
  }

  at(column, row) {
    return this.sums[row * (CARD_WIDTH + 1) + column];
  }

  rectangleSum(left, top, right, bottom) {
    const clampedLeft = Math.max(0, left);
    const clampedTop = Math.max(0, top);
    const clampedRight = Math.min(CARD_WIDTH - 1, right) + 1;
    const clampedBottom = Math.min(CARD_HEIGHT - 1, bottom) + 1;
    return this.at(clampedRight, clampedBottom) - this.at(clampedRight, clampedTop) - this.at(clampedLeft, clampedBottom) + this.at(clampedLeft, clampedTop);
  }

  boxSum(centreX, centreY, radius) {
    return this.rectangleSum(centreX - radius, centreY - radius, centreX + radius, centreY + radius);
  }

  boxMean(centreX, centreY, radius) {
    return this.boxSum(centreX, centreY, radius) / (2 * radius + 1) ** 2;
  }

  ringSum(centreX, centreY, inner, outer) {
    return this.boxSum(centreX, centreY, outer) - this.boxSum(centreX, centreY, inner);
  }

  ringMean(centreX, centreY, inner, outer) {
    return this.ringSum(centreX, centreY, inner, outer) / ringArea(inner, outer);
  }
}

export function ringArea(inner, outer) {
  return (2 * outer + 1) ** 2 - (2 * inner + 1) ** 2;
}

function luminanceOf(rgb) {
  const luminance = new Float32Array(CARD_WIDTH * CARD_HEIGHT);
  for (let index = 0; index < luminance.length; index++) {
    luminance[index] = (rgb[index * CHANNELS] + rgb[index * CHANNELS + 1] + rgb[index * CHANNELS + 2]) / CHANNELS;
  }
  return luminance;
}

export function channel(rgb, offset) {
  return Float32Array.from({ length: CARD_WIDTH * CARD_HEIGHT }, (_, index) => rgb[index * CHANNELS + offset]);
}

export async function cardPixels(buffer) {
  const rgb = await sharp(buffer).resize(CARD_WIDTH, CARD_HEIGHT, { fit: "fill" }).removeAlpha().raw().toBuffer();
  return { rgb, luminance: luminanceOf(rgb) };
}

export function pixelAt(values, column, row) {
  const x = Math.round(column);
  const y = Math.round(row);
  if (x < 0 || y < 0 || x >= CARD_WIDTH || y >= CARD_HEIGHT) return 0;
  return values[y * CARD_WIDTH + x];
}

export function asFraction(point) {
  return [point.x / CARD_WIDTH, point.y / CARD_HEIGHT];
}

export function readingOrder(rowTolerance) {
  return (first, second) => (Math.abs(first.y - second.y) > rowTolerance ? first.y - second.y : first.x - second.x);
}
