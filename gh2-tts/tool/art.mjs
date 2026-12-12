import path from "node:path";
import sharp from "sharp";
import { colorizePixel } from "./colorize.mjs";
import { hexToHsl } from "./colors.mjs";
import { TEMPLATES_DIRECTORY } from "./config.mjs";
import { shadedIconOver } from "./icon-shade.mjs";

const STANDEE_SIZE = 1024;
const STANDEE_BASE_STRIP_WIDTH = 222;
const STANDEE_PORTRAIT_WIDTH = 740;
const STANDEE_BACK_STRIP_COLOR = "#222222";
const MAT_PORTRAIT_REGION = { left: 98, top: 78, width: 376, height: 522 };
const MAT_REFERENCE_WIDTH = 1360;

const TRACKER_ICON_SIZE = 200;
const ICON_SHAPE_INK = "#000000";
const TRACKER_DISC_CENTER = 162;
const TRACKER_DISC_INSCRIBED_HALF = 90;
const CARD_TOKEN_WIDTH = 264;
const CARD_TOKEN_HEIGHT = 198;
const THUMBNAIL_SIZE = 256;
const CARD_TOKEN_CORNER_RATIO = 0.3;
const CARD_TOKEN_BORDER = 6;
const CARD_TOKEN_ICON_RATIO = 0.95;
const CARD_TOKEN_BORDER_COLOR = "#1a1a1a";
const TRACKER_BASE_TEMPLATE = path.join(TEMPLATES_DIRECTORY, "tracker-base.png");
const TRACKER_DISC_MASK_TEMPLATE = path.join(TEMPLATES_DIRECTORY, "tracker-disc-mask.png");
const RGBA_CHANNELS = 4;

const ICON_SIZE = 1024;
const ICON_FILL_RADIUS = 500;
const ICON_TARGET_AREA = 0.3;
const ALPHA_OFFSET = 3;
const OPAQUE_ALPHA = 8;
const ICON_RENDER_SIZE = 2048;
const SVG_ROOT_SIZE_PATTERN = /(<svg\b[^>]*?\s)width="[^"]*"([^>]*?\s)height="[^"]*"/s;
const ICON_INK_WHITE = "#ffffff";
const TRANSPARENT = { r: 0, g: 0, b: 0, alpha: 0 };

function solidSvg(width, height, fill, extra = "") {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="${fill}"/>${extra}</svg>`,
  );
}

async function scaledPortraitRegion(matBuffer) {
  const { width } = await sharp(matBuffer).metadata();
  const scale = width / MAT_REFERENCE_WIDTH;
  return Object.fromEntries(Object.entries(MAT_PORTRAIT_REGION).map(([key, value]) => [key, Math.round(value * scale)]));
}

async function standeePortrait(matBuffer) {
  return sharp(matBuffer)
    .extract(await scaledPortraitRegion(matBuffer))
    .resize(STANDEE_PORTRAIT_WIDTH, STANDEE_SIZE, { fit: "cover" })
    .toBuffer();
}

function standeeBackStrip() {
  const width = STANDEE_SIZE - STANDEE_BASE_STRIP_WIDTH - STANDEE_PORTRAIT_WIDTH;
  return sharp(solidSvg(width, STANDEE_SIZE, STANDEE_BACK_STRIP_COLOR))
    .png()
    .toBuffer();
}

export const STANDEE_PORTRAIT_SIZE = { width: STANDEE_PORTRAIT_WIDTH, height: STANDEE_SIZE };

export async function standeeTexture(matBuffer, classColor) {
  return standeeWithPortrait(await standeePortrait(matBuffer), classColor);
}

export async function standeeWithPortrait(portrait, classColor) {
  return sharp(solidSvg(STANDEE_SIZE, STANDEE_SIZE, classColor))
    .composite([
      { input: portrait, left: STANDEE_BASE_STRIP_WIDTH, top: 0 },
      { input: await standeeBackStrip(), left: STANDEE_BASE_STRIP_WIDTH + STANDEE_PORTRAIT_WIDTH, top: 0 },
    ])
    .png()
    .toBuffer();
}

function rasterizableSvg(iconSvg) {
  const resized = iconSvg.toString("utf8").replace(SVG_ROOT_SIZE_PATTERN, `$1width="${ICON_RENDER_SIZE}"$2height="${ICON_RENDER_SIZE}"`);
  return Buffer.from(resized);
}

function iconAlpha(iconSource, size) {
  return sharp(iconSource)
    .resize(size, size, { kernel: "lanczos3", fit: "contain", background: TRANSPARENT })
    .ensureAlpha()
    .extractChannel("alpha")
    .raw()
    .toBuffer({ resolveWithObject: true });
}

export async function inkedIcon(iconSource, size, color) {
  const alpha = await iconAlpha(iconSource, size);
  const ink = { width: size, height: size, channels: 3, background: color };
  return sharp({ create: ink }).joinChannel(alpha.data, { raw: alpha.info }).png().toBuffer();
}

function opaqueStatistics({ data, info }) {
  const totals = { count: 0, sumX: 0, sumY: 0, left: info.width, top: info.height, right: 0, bottom: 0 };
  for (let index = 0; index < info.width * info.height; index++) {
    if (data[index * info.channels + ALPHA_OFFSET] > OPAQUE_ALPHA) addOpaquePixel(totals, index % info.width, Math.floor(index / info.width));
  }
  return totals;
}

function addOpaquePixel(totals, column, row) {
  Object.assign(totals, { count: totals.count + 1, sumX: totals.sumX + column, sumY: totals.sumY + row });
  Object.assign(totals, { left: Math.min(totals.left, column), right: Math.max(totals.right, column) });
  Object.assign(totals, { top: Math.min(totals.top, row), bottom: Math.max(totals.bottom, row) });
}

function farthestOpaqueDistance({ data, info }, centre) {
  let farthest = 0;
  for (let index = 0; index < info.width * info.height; index++) {
    if (data[index * info.channels + ALPHA_OFFSET] <= OPAQUE_ALPHA) continue;
    farthest = Math.max(farthest, Math.hypot((index % info.width) - centre.x, Math.floor(index / info.width) - centre.y));
  }
  return farthest;
}

function opticalScale(raw, totals, centre) {
  const circleScale = ICON_FILL_RADIUS / farthestOpaqueDistance(raw, centre);
  const areaScale = Math.sqrt((ICON_TARGET_AREA * ICON_SIZE * ICON_SIZE) / totals.count);
  return Math.min(circleScale, Math.sqrt(circleScale * areaScale));
}

function opticalCentre(totals) {
  const boxCentre = { x: (totals.left + totals.right) / 2, y: (totals.top + totals.bottom) / 2 };
  const massCentre = { x: totals.sumX / totals.count, y: totals.sumY / totals.count };
  return { x: (boxCentre.x + massCentre.x) / 2, y: (boxCentre.y + massCentre.y) / 2 };
}

async function centredIcon(iconBuffer) {
  const raw = await sharp(iconBuffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const totals = opaqueStatistics(raw);
  const centre = opticalCentre(totals);
  const scale = opticalScale(raw, totals, centre);
  const scaledSize = Math.round(raw.info.width * scale);
  const scaled = await sharp(iconBuffer).resize(scaledSize, scaledSize).png().toBuffer();
  const offset = { left: Math.round(ICON_SIZE / 2 - centre.x * scale), top: Math.round(ICON_SIZE / 2 - centre.y * scale) };
  return placedOnCanvas(scaled, offset);
}

async function placedOnCanvas(image, offset) {
  const size = (await sharp(image).metadata()).width;
  const before = { left: Math.max(0, offset.left), top: Math.max(0, offset.top) };
  const cut = { left: Math.max(0, -offset.left), top: Math.max(0, -offset.top) };
  const after = { right: Math.max(0, cut.left + ICON_SIZE - size - before.left), bottom: Math.max(0, cut.top + ICON_SIZE - size - before.top) };
  const extended = await sharp(image).extend({ ...before, ...after, background: TRANSPARENT }).png().toBuffer();
  return sharp(extended).extract({ ...cut, width: ICON_SIZE, height: ICON_SIZE }).png().toBuffer();
}

export async function classIcon(iconSvg) {
  return centredIcon(await inkedIcon(rasterizableSvg(iconSvg), ICON_SIZE, ICON_INK_WHITE));
}

function colorizeMaskedPixels(pixels, mask, classColor) {
  const color = hexToHsl(classColor);
  for (let index = 0; index < mask.length; index++) {
    if (mask[index]) colorizePixel(pixels, index * RGBA_CHANNELS, color);
  }
}

async function colorizedTracker(classColor) {
  const base = await sharp(TRACKER_BASE_TEMPLATE).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const mask = await sharp(TRACKER_DISC_MASK_TEMPLATE).extractChannel(0).raw().toBuffer();
  colorizeMaskedPixels(base.data, mask, classColor);
  return sharp(base.data, { raw: base.info }).png().toBuffer();
}

export async function trackerToken(iconBuffer, classColor) {
  const iconShape = await inkedIcon(iconBuffer, TRACKER_ICON_SIZE, ICON_SHAPE_INK);
  return shadedIconOver(await colorizedTracker(classColor), iconShape, classColor);
}

function diagonalCornersPath(inset, width, height) {
  const corner = Math.min(width, height) * CARD_TOKEN_CORNER_RATIO;
  const right = inset + width;
  const bottom = inset + height;
  const arc = `A ${corner} ${corner} 0 0 1`;
  return `M ${inset + corner} ${inset} H ${right} V ${bottom - corner} ${arc} ${right - corner} ${bottom} H ${inset} V ${inset + corner} ${arc} ${inset + corner} ${inset} Z`;
}

function roundedRectangleSvg(inset, fill) {
  const shape = `<path d="${diagonalCornersPath(inset, CARD_TOKEN_WIDTH - inset * 2, CARD_TOKEN_HEIGHT - inset * 2)}" fill="${fill}"/>`;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_TOKEN_WIDTH}" height="${CARD_TOKEN_HEIGHT}">${shape}</svg>`);
}

async function rectangleTexture(classColor) {
  const inscribedSide = TRACKER_DISC_INSCRIBED_HALF * 2;
  const longSide = Math.max(CARD_TOKEN_WIDTH, CARD_TOKEN_HEIGHT);
  const crop = { width: Math.round((inscribedSide * CARD_TOKEN_WIDTH) / longSide), height: Math.round((inscribedSide * CARD_TOKEN_HEIGHT) / longSide) };
  Object.assign(crop, { left: TRACKER_DISC_CENTER - Math.round(crop.width / 2), top: TRACKER_DISC_CENTER - Math.round(crop.height / 2) });
  const texture = await sharp(await colorizedTracker(classColor)).extract(crop).resize(CARD_TOKEN_WIDTH, CARD_TOKEN_HEIGHT).toBuffer();
  const face = await sharp(texture).composite([{ input: roundedRectangleSvg(CARD_TOKEN_BORDER, CARD_TOKEN_BORDER_COLOR), blend: "dest-in" }]).png().toBuffer();
  return sharp(roundedRectangleSvg(0, CARD_TOKEN_BORDER_COLOR)).composite([{ input: face }]).png().toBuffer();
}

export async function rectangleToken(iconBuffer, classColor) {
  const iconShape = await inkedIcon(iconBuffer, Math.round(Math.min(CARD_TOKEN_WIDTH, CARD_TOKEN_HEIGHT) * CARD_TOKEN_ICON_RATIO), ICON_SHAPE_INK);
  return shadedIconOver(await rectangleTexture(classColor), iconShape, classColor);
}

export async function savedObjectThumbnail(iconBuffer, classColor) {
  return sharp(await trackerToken(iconBuffer, classColor)).resize(THUMBNAIL_SIZE, THUMBNAIL_SIZE).png().toBuffer();
}
