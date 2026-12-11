import sharp from "sharp";

const RGBA_CHANNELS = 4;
const COLOR_CHANNELS = 3;
const FULL = 255;
const ICON_FILL_OPACITY = 0.75;
const BEVEL_DEPTH = 6;
const BEVEL_SOFTEN_SIGMA = 3;
const BEVEL_SHADOW_OPACITY = 0.8;
const BEVEL_HIGHLIGHT_OPACITY = 0.25;
const TRANSPARENT = { r: 0, g: 0, b: 0, alpha: 0 };

async function coverageOnCanvas(iconAlphaPng, info) {
  const canvas = { width: info.width, height: info.height, channels: 4, background: TRANSPARENT };
  return sharp({ create: canvas }).composite([{ input: iconAlphaPng, gravity: "center" }]).extractChannel(3).raw().toBuffer();
}

function blurredCoverage(coverage, info) {
  const raw = { width: info.width, height: info.height, channels: 1 };
  return sharp(coverage, { raw }).blur(BEVEL_SOFTEN_SIGMA).raw().toBuffer();
}

function sampleAt(map, info, column, row) {
  const clampedColumn = Math.min(info.width - 1, Math.max(0, column));
  const clampedRow = Math.min(info.height - 1, Math.max(0, row));
  return map[clampedRow * info.width + clampedColumn] / FULL;
}

function edgeStrengths(maps, info, index) {
  const column = index % info.width;
  const row = Math.floor(index / info.width);
  const inside = maps.coverage[index] / FULL;
  const shadow = inside * (1 - sampleAt(maps.blurred, info, column + BEVEL_DEPTH, row + BEVEL_DEPTH));
  const highlight = inside * (1 - sampleAt(maps.blurred, info, column - BEVEL_DEPTH, row - BEVEL_DEPTH));
  return { fill: inside * ICON_FILL_OPACITY, shadow: shadow * BEVEL_SHADOW_OPACITY, highlight: highlight * BEVEL_HIGHLIGHT_OPACITY };
}

function paintChannel(base, ink, strengths) {
  const filled = base + (ink - base) * strengths.fill;
  const shaded = filled * (1 - strengths.shadow);
  return Math.round(shaded + (FULL - shaded) * strengths.highlight);
}

function paintPixel(pixels, offset, ink, strengths) {
  for (let channel = 0; channel < COLOR_CHANNELS; channel++) {
    pixels[offset + channel] = paintChannel(pixels[offset + channel], ink[channel], strengths);
  }
}

export async function bevelledIconOver(baseBuffer, iconAlphaPng, ink) {
  const { data, info } = await sharp(baseBuffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const coverage = await coverageOnCanvas(iconAlphaPng, info);
  const maps = { coverage, blurred: await blurredCoverage(coverage, info) };
  for (let index = 0; index < info.width * info.height; index++) {
    paintPixel(data, index * RGBA_CHANNELS, ink, edgeStrengths(maps, info, index));
  }
  return sharp(data, { raw: info }).png().toBuffer();
}
