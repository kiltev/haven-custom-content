import path from "node:path";
import sharp from "sharp";
import { STANDEE_PORTRAIT_SIZE, standeeWithPortrait, trackerToken } from "./art.mjs";
import { fetchBuffer } from "./catalog.mjs";
import { TEMPLATES_DIRECTORY } from "./config.mjs";

const ROUND_ART_MARGIN = 1.04;
const COVER_DIAMETER = Math.ceil(Math.hypot(STANDEE_PORTRAIT_SIZE.width, STANDEE_PORTRAIT_SIZE.height) * ROUND_ART_MARGIN);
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

async function coveringArt(art, classColor) {
  const enlarged = await sharp(art).resize(COVER_DIAMETER, COVER_DIAMETER, { fit: "cover" }).sharpen().png().toBuffer();
  const left = Math.round((COVER_DIAMETER - STANDEE_PORTRAIT_SIZE.width) / 2);
  const top = Math.round((COVER_DIAMETER - STANDEE_PORTRAIT_SIZE.height) / 2);
  return sharp(enlarged).extract({ left, top, ...STANDEE_PORTRAIT_SIZE }).flatten({ background: classColor }).png().toBuffer();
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

async function summonPortrait(name, art, classColor) {
  const background = await coveringArt(art, classColor);
  return sharp(background).composite([nameFade(), await nameLayer(name)]).png().toBuffer();
}

async function summonArtSource(summon, classIcon, classColor) {
  if (summon.thumbnailUrl) return fetchBuffer(summon.thumbnailUrl);
  return trackerToken(classIcon, classColor);
}

async function summonFiles(summon, classIcon, classColor) {
  const art = await summonArtSource(summon, classIcon, classColor);
  const standee = await standeeWithPortrait(await summonPortrait(summon.name, art, classColor), classColor);
  return [
    [summonIconFile(summon), await sharp(art).png().toBuffer()],
    [summonStandeeFile(summon), standee],
  ];
}

export async function cardSummonArt(cardSummons, classIcon, classColor) {
  const files = await Promise.all(cardSummons.map((summon) => summonFiles(summon, classIcon, classColor)));
  return Object.fromEntries(files.flat());
}
