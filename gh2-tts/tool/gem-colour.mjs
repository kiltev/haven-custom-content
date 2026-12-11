import sharp from "sharp";

const DEFAULT_GEM = { centerX: 0.915, centerY: 0.904 };
const GEM_OVERRIDES = { WF2: { centerX: 0.925, centerY: 0.8 } };
const GEM_RADIUS_OF_WIDTH = 0.036;
const DARK_ICON_LIGHTNESS = 0.22 * 2 * 255;
const HEX_RADIX = 16;
const HEX_PAIR = 2;
const RGB_CHANNEL_COUNT = 3;

function gemRegion(info, classId) {
  const gem = GEM_OVERRIDES[classId] ?? DEFAULT_GEM;
  return { x: gem.centerX * info.width, y: gem.centerY * info.height, radius: GEM_RADIUS_OF_WIDTH * info.width };
}

function isGemFill(data, offset) {
  const channels = [data[offset], data[offset + 1], data[offset + 2]];
  return Math.max(...channels) + Math.min(...channels) >= DARK_ICON_LIGHTNESS;
}

function addPixel(sums, data, offset) {
  for (let channel = 0; channel < RGB_CHANNEL_COUNT; channel++) sums[channel] += data[offset + channel];
  sums[RGB_CHANNEL_COUNT] += 1;
}

function sumGemPixels({ data, info }, gem) {
  const sums = [0, 0, 0, 0];
  for (let row = Math.floor(gem.y - gem.radius); row < gem.y + gem.radius; row++) {
    for (let column = Math.floor(gem.x - gem.radius); column < gem.x + gem.radius; column++) {
      const offset = (row * info.width + column) * info.channels;
      if (Math.hypot(column - gem.x, row - gem.y) <= gem.radius && isGemFill(data, offset)) addPixel(sums, data, offset);
    }
  }
  return sums;
}

function averageHex(sums) {
  const count = sums[RGB_CHANNEL_COUNT];
  return `#${sums.slice(0, RGB_CHANNEL_COUNT).map((sum) => Math.round(sum / count).toString(HEX_RADIX).padStart(HEX_PAIR, "0")).join("")}`;
}

export async function gemColour(matBuffer, classId) {
  const raw = await sharp(matBuffer).raw().toBuffer({ resolveWithObject: true });
  return averageHex(sumGemPixels(raw, gemRegion(raw.info, classId)));
}
