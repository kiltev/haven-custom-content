import sharp from "sharp";
import { hslToRgb } from "./colors.mjs";

const RGBA_CHANNELS = 4;
const COLOR_CHANNELS = 3;
const ALPHA_OFFSET = 3;
const GREY_PERCENT = 100 / 255;
const FULL_LIGHTNESS = 100;

function greyPercent(pixels, offset) {
  const total = pixels[offset] + pixels[offset + 1] + pixels[offset + 2];
  return (total / COLOR_CHANNELS) * GREY_PERCENT;
}

export function colorizePixel(pixels, offset, color) {
  pixels.set(hslToRgb(color.h, color.s, greyPercent(pixels, offset)), offset);
}

function meanLightness(pixels) {
  let weighted = 0;
  let coverage = 0;
  for (let offset = 0; offset < pixels.length; offset += RGBA_CHANNELS) {
    weighted += greyPercent(pixels, offset) * pixels[offset + ALPHA_OFFSET];
    coverage += pixels[offset + ALPHA_OFFSET];
  }
  return coverage ? weighted / coverage : 0;
}

function shiftedLightness(lightness) {
  return Math.max(0, Math.min(FULL_LIGHTNESS, lightness));
}

function paintPixel(pixels, offset, color, layerLightness) {
  const grey = greyPercent(pixels, offset);
  const lightness = layerLightness === null ? grey : shiftedLightness(grey + color.l - layerLightness);
  pixels.set(hslToRgb(color.h, color.s, lightness), offset);
}

export async function tonedImage(input, colorAt, { keepLightness = false } = {}) {
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const layerLightness = keepLightness ? null : meanLightness(data);
  for (let index = 0; index < info.width * info.height; index++) {
    paintPixel(data, index * RGBA_CHANNELS, colorAt(index % info.width, Math.floor(index / info.width)), layerLightness);
  }
  return sharp(data, { raw: info }).png().toBuffer();
}
