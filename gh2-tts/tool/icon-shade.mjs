import sharp from "sharp";
import { hexToHsl, hslToRgb } from "./colors.mjs";

const RGBA_CHANNELS = 4;
const COLOR_CHANNELS = 3;
const FULL = 255;
const ICON_FILL_OPACITY = 0.7;
const ICON_SHADE_LIGHTNESS = 15;
const ICON_SHADE_SATURATION_BOOST = 1.2;
const FULL_SATURATION = 100;
const TRANSPARENT = { r: 0, g: 0, b: 0, alpha: 0 };

function iconShade(classColor) {
  const { h: hue, s: saturation } = hexToHsl(classColor);
  return hslToRgb(hue, Math.min(FULL_SATURATION, saturation * ICON_SHADE_SATURATION_BOOST), ICON_SHADE_LIGHTNESS);
}

async function coverageOnCanvas(iconAlphaPng, info) {
  const canvas = { width: info.width, height: info.height, channels: 4, background: TRANSPARENT };
  return sharp({ create: canvas }).composite([{ input: iconAlphaPng, gravity: "center" }]).extractChannel(3).raw().toBuffer();
}

function doubleMultiplied(base, ink) {
  return base * (ink / FULL) ** 2;
}

function paintPixel(pixels, offset, shade, fill) {
  for (let channel = 0; channel < COLOR_CHANNELS; channel++) {
    const base = pixels[offset + channel];
    pixels[offset + channel] = Math.round(base + (doubleMultiplied(base, shade[channel]) - base) * fill);
  }
}

export async function shadedIconOver(baseBuffer, iconAlphaPng, classColor) {
  const { data, info } = await sharp(baseBuffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const coverage = await coverageOnCanvas(iconAlphaPng, info);
  const shade = iconShade(classColor);
  for (let index = 0; index < info.width * info.height; index++) {
    paintPixel(data, index * RGBA_CHANNELS, shade, (coverage[index] / FULL) * ICON_FILL_OPACITY);
  }
  return sharp(data, { raw: info }).png().toBuffer();
}
