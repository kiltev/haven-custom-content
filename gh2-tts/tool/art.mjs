import path from "node:path";
import sharp from "sharp";
import { colorizePixel } from "./colorize.mjs";
import { hexToHsl } from "./colors.mjs";
import { TEMPLATES_DIRECTORY } from "./config.mjs";

const STANDEE_SIZE = 1024;
const STANDEE_BASE_STRIP_WIDTH = 222;
const STANDEE_PORTRAIT_WIDTH = 740;
const STANDEE_BACK_STRIP_COLOR = "#222222";
const MAT_PORTRAIT_REGION = { left: 98, top: 78, width: 376, height: 522 };
const MAT_REFERENCE_WIDTH = 1360;

const TRACKER_ICON_SIZE = 200;
const TRACKER_ICON_LIGHTNESS_RATIO = 0.4;
const TRACKER_ICON_OPACITY = [1, 1, 1, 0.7];
const UNCHANGED_OFFSET = [0, 0, 0, 0];
const TRACKER_BASE_TEMPLATE = path.join(TEMPLATES_DIRECTORY, "tracker-base.png");
const TRACKER_DISC_MASK_TEMPLATE = path.join(TEMPLATES_DIRECTORY, "tracker-disc-mask.png");
const RGBA_CHANNELS = 4;

const ICON_SIZE = 1024;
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

export async function standeeTexture(matBuffer, classColor) {
  return sharp(solidSvg(STANDEE_SIZE, STANDEE_SIZE, classColor))
    .composite([
      { input: await standeePortrait(matBuffer), left: STANDEE_BASE_STRIP_WIDTH, top: 0 },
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

export function classIcon(iconSvg) {
  return inkedIcon(rasterizableSvg(iconSvg), ICON_SIZE, ICON_INK_WHITE);
}

function trackerIconColor(classColor) {
  const { h, s: saturation, l: lightness } = hexToHsl(classColor);
  return `hsl(${h}, ${saturation}%, ${Math.round(lightness * TRACKER_ICON_LIGHTNESS_RATIO)}%)`;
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
  const inked = await inkedIcon(iconBuffer, TRACKER_ICON_SIZE, trackerIconColor(classColor));
  const icon = await sharp(inked).linear(TRACKER_ICON_OPACITY, UNCHANGED_OFFSET).png().toBuffer();
  return sharp(await colorizedTracker(classColor))
    .composite([{ input: icon, gravity: "center" }])
    .png()
    .toBuffer();
}
