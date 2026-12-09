import path from "node:path";
import sharp from "sharp";
import { inkedIcon } from "./art.mjs";
import { fetchBuffer, officialAbilityBackUrl } from "./catalog.mjs";
import { tonedImage } from "./colorize.mjs";
import { CARD_BACK_LAYER_SOURCE, TEMPLATES_DIRECTORY } from "./config.mjs";
import { sideColorAt } from "./mat-palette.mjs";

const CANVAS = { width: 825, height: 1125 };
const TRIM = { left: 38, top: 38, width: 750, height: 1050 };
const ICON_SIZE = 486;
const ICON_SHADOW_BLUR = 6;
const ICON_SHADOW_INK = "#000000";
const ICON_TEXTURE_LAYER = "back_icon_texture";
const LAYERS = [
  { name: "back_bg", colorGroup: "background" },
  { name: "back_decoration", colorGroup: "decoration" },
  { name: "back_frame" },
  { name: "back_banner", colorGroup: "banner" },
  { name: "back_sides", colorGroup: "sides" },
];
const NAME_FONT_FILE = path.join(TEMPLATES_DIRECTORY, "GermaniaOne-Regular.ttf");
const NAME_FONT = "Germania One 80";
const NAME_INK = "#1c1c1c";
const NAME_DPI = 72;
const NAME_BANNER_CENTER = 100;
const TRANSPARENT = { r: 0, g: 0, b: 0, alpha: 0 };
const SIDE_BANNER_ROWS = { top: 137, bottom: 994 };

function layerUrl(layerName) {
  return `${CARD_BACK_LAYER_SOURCE}/${layerName}.png`;
}

function centered(input) {
  return sharp({ create: { ...CANVAS, channels: 4, background: TRANSPARENT } })
    .composite([{ input, gravity: "center" }])
    .png()
    .toBuffer();
}

function uniformPaint(color) {
  return () => color;
}

function sideRows(stops) {
  const span = SIDE_BANNER_ROWS.bottom - SIDE_BANNER_ROWS.top;
  return Array.from({ length: CANVAS.height }, (_, row) => sideColorAt(stops, (row - SIDE_BANNER_ROWS.top) / span));
}

function sidesPaint(sides) {
  const rows = { left: sideRows(sides.left), right: sideRows(sides.right) };
  return (column, row) => (column < CANVAS.width / 2 ? rows.left : rows.right)[row];
}

function groupPaint(palette, colorGroup) {
  return colorGroup === "sides" ? sidesPaint(palette.sides) : uniformPaint(palette[colorGroup]);
}

async function paintedLayer(layer, palette) {
  const image = await fetchBuffer(layerUrl(layer.name));
  return { input: layer.colorGroup ? await tonedImage(image, groupPaint(palette, layer.colorGroup)) : image };
}

async function iconShadow(iconShape) {
  return { input: await sharp(iconShape).blur(ICON_SHADOW_BLUR).png().toBuffer() };
}

async function texturedIcon(iconShape, color) {
  const texture = await fetchBuffer(layerUrl(ICON_TEXTURE_LAYER));
  const cutout = await sharp(texture).composite([{ input: iconShape, blend: "dest-in" }]).png().toBuffer();
  return { input: await tonedImage(cutout, uniformPaint(color), { keepLightness: true }) };
}

async function iconLayers(iconBuffer, color) {
  const iconShape = await centered(await inkedIcon(iconBuffer, ICON_SIZE, ICON_SHADOW_INK));
  return [await iconShadow(iconShape), await texturedIcon(iconShape, color)];
}

async function nameLayer(className) {
  const text = `<span foreground="${NAME_INK}">${className}</span>`;
  const { data, info } = await sharp({ text: { text, font: NAME_FONT, fontfile: NAME_FONT_FILE, dpi: NAME_DPI, rgba: true } })
    .png()
    .toBuffer({ resolveWithObject: true });
  return { input: data, left: Math.round((CANVAS.width - info.width) / 2), top: Math.round(NAME_BANNER_CENTER - info.height / 2) };
}

export async function abilityCardBack(iconBuffer, palette, className) {
  const [background, ...frame] = await Promise.all(LAYERS.map((layer) => paintedLayer(layer, palette)));
  const stack = [...frame, ...(await iconLayers(iconBuffer, palette.banner)), await nameLayer(className)];
  const composed = await sharp(background.input).ensureAlpha().composite(stack).png().toBuffer();
  return sharp(composed).extract(TRIM).png().toBuffer();
}

export async function officialAbilityBack(game, classId) {
  return sharp(await fetchBuffer(officialAbilityBackUrl(game, classId)))
    .resize(TRIM.width, TRIM.height, { kernel: "lanczos3", fit: "fill" })
    .png()
    .toBuffer();
}
