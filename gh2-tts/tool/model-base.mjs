import sharp from "sharp";
import { hexToHsl, hslToRgb } from "./colors.mjs";

const BASE_OBJECT = /^o BaseCylinder/;
const ANY_OBJECT = /^o /;
const TEXTURE_COORDINATE = /^vt /;
const FACE = /^f /;
const SEAM_STROKE = 4;
const RIM_REACH = 12;
const RIM_MINIMUM_GREY = 75;
const RGBA_CHANNELS = 4;
const COLOR_CHANNELS = 3;
const GREY_PERCENT = 100 / 255;
const FULL_LIGHTNESS = 100;
const MASK_THRESHOLD = 127;

function faceCorners(line, textureCoordinates) {
  return line.split(" ").slice(1).map((corner) => textureCoordinates[Number(corner.split("/")[1]) - 1]).filter(Boolean);
}

function baseFaces(objText) {
  const textureCoordinates = [];
  const faces = [];
  let isBase = false;
  for (const line of objText.split(/\r?\n/)) {
    if (ANY_OBJECT.test(line)) isBase = BASE_OBJECT.test(line);
    else if (TEXTURE_COORDINATE.test(line)) textureCoordinates.push(line.split(" ").slice(1).map(Number));
    else if (isBase && FACE.test(line)) faces.push(faceCorners(line, textureCoordinates));
  }
  return faces;
}

function facePolygon(corners, width, height, strokeWidth) {
  const points = corners.map(([across, up]) => `${(across * width).toFixed(1)},${((1 - up) * height).toFixed(1)}`).join(" ");
  return `<polygon points="${points}" fill="#fff" stroke="#fff" stroke-width="${strokeWidth}" stroke-linejoin="round"/>`;
}

function maskSvg(objText, width, height, strokeWidth) {
  const polygons = baseFaces(objText).map((corners) => facePolygon(corners, width, height, strokeWidth)).join("");
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="#000"/>${polygons}</svg>`);
}

async function baseMask(objText, width, height, strokeWidth) {
  return sharp(maskSvg(objText, width, height, strokeWidth)).extractChannel(0).raw().toBuffer();
}

function greyPercent(pixels, offset) {
  return ((pixels[offset] + pixels[offset + 1] + pixels[offset + 2]) / COLOR_CHANNELS) * GREY_PERCENT;
}

function maskedOffsets(mask, isIncluded = () => true) {
  const offsets = [];
  for (let index = 0; index < mask.length; index++) {
    if (mask[index] > MASK_THRESHOLD && isIncluded(index * RGBA_CHANNELS)) offsets.push(index * RGBA_CHANNELS);
  }
  return offsets;
}

function rimOffsets(pixels, rimMask, coreMask) {
  return maskedOffsets(rimMask, (offset) => coreMask[offset / RGBA_CHANNELS] <= MASK_THRESHOLD && greyPercent(pixels, offset) >= RIM_MINIMUM_GREY);
}

function meanLightness(pixels, offsets) {
  return offsets.reduce((total, offset) => total + greyPercent(pixels, offset), 0) / offsets.length;
}

function paintOffsets(pixels, offsets, classColor, baseLightness) {
  const color = hexToHsl(classColor);
  for (const offset of offsets) {
    const lightness = Math.max(0, Math.min(FULL_LIGHTNESS, greyPercent(pixels, offset) + color.l - baseLightness));
    pixels.set(hslToRgb(color.h, color.s, lightness), offset);
  }
}

export async function paintedModelBase(diffuseBuffer, objText, classColor) {
  const { data, info } = await sharp(diffuseBuffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const coreMask = await baseMask(objText, info.width, info.height, SEAM_STROKE);
  const core = maskedOffsets(coreMask);
  if (!core.length) return diffuseBuffer;
  const rim = rimOffsets(data, await baseMask(objText, info.width, info.height, RIM_REACH * 2), coreMask);
  paintOffsets(data, [...core, ...rim], classColor, meanLightness(data, core));
  return sharp(data, { raw: info }).png().toBuffer();
}
