import sharp from "sharp";
import { hexToHsl } from "./colors.mjs";

const SAMPLE_REGIONS = {
  banner: { left: 0.06, top: 0.01, width: 0.08, height: 0.06 },
  background: { left: 0.06, top: 0.79, width: 0.29, height: 0.12 },
  decoration: { left: 0.045, top: 0.88, width: 0.035, height: 0.07 },
};
const SIDE_BANNER_SPAN = { top: 0.14, bottom: 0.84 };
const SIDE_SAMPLE_ROWS = [0.17, 0.25, 0.33, 0.62, 0.7, 0.78];
const SIDE_COLUMNS = { left: 0.004, right: 0.972 };
const SIDE_SAMPLE_SIZE = { width: 0.024, height: 0.05 };
const RGB_CHANNELS = [0, 1, 2];
const HEX_RADIX = 16;
const HEX_PAIR = 2;

function pixelRegion(fractions, size) {
  return {
    left: Math.round(fractions.left * size.width),
    top: Math.round(fractions.top * size.height),
    width: Math.round(fractions.width * size.width),
    height: Math.round(fractions.height * size.height),
  };
}

function hslOf(rgb) {
  return hexToHsl(`#${rgb.map((channel) => Math.round(channel).toString(HEX_RADIX).padStart(HEX_PAIR, "0")).join("")}`);
}

async function regionMean(matBuffer, size, fractions) {
  const region = await sharp(matBuffer).extract(pixelRegion(fractions, size)).toBuffer();
  const { channels } = await sharp(region).stats();
  return RGB_CHANNELS.map((channel) => channels[channel].mean);
}

function spanPosition(row) {
  return (row - SIDE_BANNER_SPAN.top) / (SIDE_BANNER_SPAN.bottom - SIDE_BANNER_SPAN.top);
}

async function sideStops(matBuffer, size, column) {
  const stops = SIDE_SAMPLE_ROWS.map(async (row) => {
    const region = { left: column, top: row - SIDE_SAMPLE_SIZE.height / 2, ...SIDE_SAMPLE_SIZE };
    return { position: spanPosition(row), rgb: await regionMean(matBuffer, size, region) };
  });
  return Promise.all(stops);
}

function blended(first, second, position) {
  const weight = (position - first.position) / (second.position - first.position);
  return RGB_CHANNELS.map((channel) => first.rgb[channel] + (second.rgb[channel] - first.rgb[channel]) * weight);
}

export function sideColorAt(stops, position) {
  if (position <= stops[0].position) return hslOf(stops[0].rgb);
  const after = stops.findIndex((stop) => stop.position >= position);
  if (after === -1) return hslOf(stops.at(-1).rgb);
  return hslOf(blended(stops[after - 1] ?? stops[after], stops[after], position));
}

async function sideBanners(matBuffer, size) {
  return { left: await sideStops(matBuffer, size, SIDE_COLUMNS.left), right: await sideStops(matBuffer, size, SIDE_COLUMNS.right) };
}

export async function matPalette(matBuffer) {
  const size = await sharp(matBuffer).metadata();
  const entries = await Promise.all(
    Object.entries(SAMPLE_REGIONS).map(async ([group, fractions]) => [group, hslOf(await regionMean(matBuffer, size, fractions))]),
  );
  return { ...Object.fromEntries(entries), sides: await sideBanners(matBuffer, size) };
}
