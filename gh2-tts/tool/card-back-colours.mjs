import sharp from "sharp";
import { hexToHsl } from "./colors.mjs";

const ALL_PIXELS = 1;
const SURFACE_SHARE = 0.5;
const FH_BANNER_GAIN = 0.83;
const WHITE_RIM_LIGHTNESS = 250;
const RIM_REGIONS = { fh: { left: 0.056, top: 0.3, width: 0.016, height: 0.3 } };
const ICON_REGION = { left: 0.3, top: 0.3, width: 0.4, height: 0.35 };
const ICON_SHARE = 0.15;
const BACKGROUND_REGION = { left: 0.12, top: 0.62, width: 0.12, height: 0.12 };
const ORNAMENT_REGIONS = {
  gh2e: { left: 0.3, top: 0.9, width: 0.4, height: 0.05 },
  fh: { left: 0.005, top: 0.3, width: 0.035, height: 0.3 },
};
const GENERATOR_CHANNEL_RESPONSE = {
  gh2e: { background: { gain: 0.33, offset: 0, share: ALL_PIXELS }, ornament: { gain: 1, offset: 0, share: SURFACE_SHARE } },
  fh: {
    background: { gain: 0.245, offset: 0, share: ALL_PIXELS },
    ornament: { gain: FH_BANNER_GAIN, offset: 0, share: ALL_PIXELS },
    rim: { gain: 1, offset: 0, share: ALL_PIXELS, lightness: WHITE_RIM_LIGHTNESS },
  },
};
const CHANNEL_MAX = 255;
const HEX_RADIX = 16;
const HEX_PAIR = 2;
const RGB_CHANNEL_COUNT = 3;

function pixelRegion(fractions, size) {
  return {
    left: Math.round(fractions.left * size.width),
    top: Math.round(fractions.top * size.height),
    width: Math.round(fractions.width * size.width),
    height: Math.round(fractions.height * size.height),
  };
}

function brightness(pixel) {
  return pixel[0] + pixel[1] + pixel[2];
}

function vividness(pixel) {
  return brightness(pixel) + (Math.max(...pixel) - Math.min(...pixel)) * RGB_CHANNEL_COUNT;
}

function strongestPixels({ data }, share, strength) {
  const pixels = [];
  for (let offset = 0; offset < data.length; offset += RGB_CHANNEL_COUNT) pixels.push([data[offset], data[offset + 1], data[offset + 2]]);
  pixels.sort((first, second) => strength(first) - strength(second));
  return pixels.slice(Math.floor(pixels.length * (1 - share)));
}

async function regionMeanRgb(imageBuffer, fractions, share, strength = brightness) {
  const size = await sharp(imageBuffer).metadata();
  const raw = await sharp(imageBuffer).extract(pixelRegion(fractions, size)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const pixels = strongestPixels(raw, share, strength);
  return [0, 1, 2].map((channel) => pixels.reduce((sum, pixel) => sum + pixel[channel], 0) / pixels.length);
}

function hexOf(rgb) {
  return `#${rgb.map((channel) => Math.round(channel).toString(HEX_RADIX).padStart(HEX_PAIR, "0")).join("")}`;
}

function generatorColour(seenRgb, response) {
  const input = seenRgb.map((channel) => Math.max(0, (channel - response.offset) / response.gain));
  const overflow = Math.max(1, ...input.map((channel) => channel / CHANNEL_MAX));
  const colour = hexToHsl(hexOf(input.map((channel) => channel / overflow)));
  return response.lightness ? { ...colour, l: response.lightness } : colour;
}

export async function reminderBackColours(abilityBackBuffer, edition) {
  const response = GENERATOR_CHANNEL_RESPONSE[edition];
  const background = await regionMeanRgb(abilityBackBuffer, BACKGROUND_REGION, response.background.share);
  const ornament = await regionMeanRgb(abilityBackBuffer, ORNAMENT_REGIONS[edition], response.ornament.share);
  const icon = hexToHsl(hexOf(await regionMeanRgb(abilityBackBuffer, ICON_REGION, ICON_SHARE, vividness)));
  const colours = { background: generatorColour(background, response.background), ornament: generatorColour(ornament, response.ornament), icon };
  if (!RIM_REGIONS[edition]) return { ...colours, rim: colours.ornament };
  return { ...colours, rim: generatorColour(await regionMeanRgb(abilityBackBuffer, RIM_REGIONS[edition], ALL_PIXELS), response.rim) };
}
