import path from "node:path";
import sharp from "sharp";
import { STANDEE_PORTRAIT_SIZE, standeeWithPortrait, trackerToken } from "./art.mjs";
import { fetchBuffer } from "./catalog.mjs";
import { TEMPLATES_DIRECTORY } from "./config.mjs";

const ROUND_ART_MARGIN = 1.04;
const COVER_DIAMETER = Math.ceil(Math.hypot(STANDEE_PORTRAIT_SIZE.width, STANDEE_PORTRAIT_SIZE.height) * ROUND_ART_MARGIN);
const ART_DIAMETER = 660;
const ART_CENTER_DOWN = 430;
const BACKDROP_BLUR = 30;
const BACKDROP_BRIGHTNESS = 0.45;
const MOD_STANDEE_ART = { left: 222, top: 181, width: 740, height: 843 };
const ICON_SIZE = 220;
const TRANSPARENT = { r: 0, g: 0, b: 0, alpha: 0 };
const NAME_FADE_HEIGHT = 300;
const NAME_FADE_OPACITY = 0.8;
const NAME_CENTER_DOWN = 900;
const NAME_WIDTH = 680;
const NAME_INK = "#ffffff";
const NAME_FONT = "Germania One 72";
const NAME_FONT_FILE = path.join(TEMPLATES_DIRECTORY, "GermaniaOne-Regular.ttf");
const NAME_DPI = 72;

export function summonIconFile(summon) {
  return `summon-${summon.slug}.png`;
}

export function summonStandeeFile(summon) {
  return `summon-standee-${summon.slug}.png`;
}

async function backdrop(art, classColor) {
  const enlarged = await sharp(art).resize(COVER_DIAMETER, COVER_DIAMETER, { fit: "cover" }).flatten({ background: classColor }).png().toBuffer();
  const left = Math.round((COVER_DIAMETER - STANDEE_PORTRAIT_SIZE.width) / 2);
  const top = Math.round((COVER_DIAMETER - STANDEE_PORTRAIT_SIZE.height) / 2);
  const cropped = sharp(enlarged).extract({ left, top, ...STANDEE_PORTRAIT_SIZE });
  return cropped.blur(BACKDROP_BLUR).modulate({ brightness: BACKDROP_BRIGHTNESS }).png().toBuffer();
}

async function framedArt(art, classColor) {
  const whole = await sharp(art).resize(ART_DIAMETER, ART_DIAMETER, { fit: "contain", background: TRANSPARENT }).sharpen().png().toBuffer();
  const left = Math.round((STANDEE_PORTRAIT_SIZE.width - ART_DIAMETER) / 2);
  const top = Math.round(ART_CENTER_DOWN - ART_DIAMETER / 2);
  return sharp(await backdrop(art, classColor)).composite([{ input: whole, left, top }]).png().toBuffer();
}

function nameFade() {
  const { width } = STANDEE_PORTRAIT_SIZE;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${NAME_FADE_HEIGHT}"><defs><linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="${NAME_FADE_OPACITY}"/></linearGradient></defs><rect width="${width}" height="${NAME_FADE_HEIGHT}" fill="url(#fade)"/></svg>`;
  return { input: Buffer.from(svg), left: 0, top: STANDEE_PORTRAIT_SIZE.height - NAME_FADE_HEIGHT };
}

async function nameLayer(name) {
  const text = `<span foreground="${NAME_INK}">${name}</span>`;
  const { data, info } = await sharp({ text: { text, font: NAME_FONT, fontfile: NAME_FONT_FILE, dpi: NAME_DPI, width: NAME_WIDTH, align: "centre", rgba: true } })
    .png()
    .toBuffer({ resolveWithObject: true });
  return { input: data, left: Math.round((STANDEE_PORTRAIT_SIZE.width - info.width) / 2), top: Math.round(NAME_CENTER_DOWN - info.height / 2) };
}

function namedPortrait(name, background) {
  return nameLayer(name).then((layer) => sharp(background).composite([nameFade(), layer]).png().toBuffer());
}

async function summonArtSource(summon, classIcon, classColor) {
  if (summon.thumbnailUrl) return fetchBuffer(summon.thumbnailUrl);
  return trackerToken(classIcon, classColor);
}

async function roundArt(summon, classIcon, classColor) {
  const art = await summonArtSource(summon, classIcon, classColor);
  return { icon: await sharp(art).png().toBuffer(), background: await framedArt(art, classColor) };
}

function circleMask(size) {
  const radius = size / 2;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><circle cx="${radius}" cy="${radius}" r="${radius}"/></svg>`);
}

async function roundIcon(art) {
  const { width, height } = MOD_STANDEE_ART;
  const square = await sharp(art).extract({ left: 0, top: Math.round((height - width) / 2), width, height: width }).resize(ICON_SIZE, ICON_SIZE).png().toBuffer();
  return sharp(square).composite([{ input: circleMask(ICON_SIZE), blend: "dest-in" }]).png().toBuffer();
}

async function standeeArt(summon, classColor) {
  const art = await sharp(await fetchBuffer(summon.portraitUrl)).extract(MOD_STANDEE_ART).png().toBuffer();
  const background = await sharp(await backdrop(art, classColor)).composite([{ input: art, left: 0, top: 0 }]).png().toBuffer();
  return { icon: await roundIcon(art), background };
}

async function summonFiles(summon, classIcon, classColor) {
  const art = summon.portraitUrl ? await standeeArt(summon, classColor) : await roundArt(summon, classIcon, classColor);
  const standee = await standeeWithPortrait(await namedPortrait(summon.name, art.background), classColor);
  return [
    [summonIconFile(summon), art.icon],
    [summonStandeeFile(summon), standee],
  ];
}

export async function cardSummonArt(cardSummons, classIcon, classColor) {
  const files = await Promise.all(cardSummons.map((summon) => summonFiles(summon, classIcon, classColor)));
  return Object.fromEntries(files.flat());
}
