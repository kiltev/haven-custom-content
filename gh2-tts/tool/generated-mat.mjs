import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { fetchBuffer } from "./catalog.mjs";
import { hexToHsl } from "./colors.mjs";
import { GENERATOR_EDITION, GHS_THUMBNAIL_SOURCE, MATS_DIRECTORY } from "./config.mjs";
import { renderMatFront } from "./generator.mjs";

const MAT_CANVAS = { width: 1800, height: 1200 };
const PORTRAIT_WINDOW = { left: 72, top: 95, width: 640, height: 780 };
const TRANSPARENT = { r: 0, g: 0, b: 0, alpha: 0 };
const NOTE_LINE_BREAK = "\n";
const HP_PRESETS = { Low: "low", Medium: "mid", High: "high" };
const GROUP_SHADES = {
  banners: { s: 50, l: 52 },
  decorations: { s: 35, l: 80 },
  lines: { s: 50, l: 52 },
  "colored-text": { s: 50, l: 60 },
  traits: { s: 50, l: 60 },
  background: { s: 45, l: 14 },
  gem: { s: 40, l: 40 },
  "class-icon": { s: 40, l: 12 },
};

function pngDataUrl(buffer) {
  return `data:image/png;base64,${buffer.toString("base64")}`;
}

function placed(buffer) {
  return { assetUrl: pngDataUrl(buffer), position: { x: 0, y: 0 }, scale: 1, rotation: 0 };
}

async function portraitLayer(thumbnail) {
  const art = await sharp(await fetchBuffer(`${GHS_THUMBNAIL_SOURCE}/${thumbnail}.webp`))
    .resize(PORTRAIT_WINDOW.width, PORTRAIT_WINDOW.height, { fit: "cover", kernel: "lanczos3" })
    .png()
    .toBuffer();
  return sharp({ create: { ...MAT_CANVAS, channels: 4, background: TRANSPARENT } })
    .composite([{ input: art, left: PORTRAIT_WINDOW.left, top: PORTRAIT_WINDOW.top }])
    .png()
    .toBuffer();
}

function classShades(classColor) {
  const { h: hue } = hexToHsl(classColor);
  return Object.fromEntries(Object.entries(GROUP_SHADES).map(([group, shade]) => [group, { h: hue, ...shade }]));
}

function matContent(classId) {
  const contentPath = path.join(MATS_DIRECTORY, `${classId}.json`);
  return fs.existsSync(contentPath) ? JSON.parse(fs.readFileSync(contentPath, "utf8")) : { notes: [], rulesReferences: [] };
}

function contentState(content) {
  const state = { rulesReferences: content.rulesReferences };
  if (content.iconLegend) state.iconLegendShow = content.iconLegend;
  return state;
}

async function matState(spec, icon, classColor) {
  const content = matContent(spec.id);
  return {
    ...contentState(content),
    textOverrides: { "frame.name": spec.name, "bg.hand-size": String(spec.handSize), "content.notes": content.notes.join(NOTE_LINE_BREAK) },
    hpTrack: { preset: HP_PRESETS[spec.hp] },
    traits: spec.traits,
    colorOverrides: classShades(classColor),
    assetOverrides: { "bg.portrait": placed(await portraitLayer(spec.thumbnail)), "frame.icon": placed(icon) },
  };
}

export async function generatedMat(generatorOrigin, spec, icon, classColor) {
  const state = await matState(spec, icon, classColor);
  const matData = { name: spec.name, templateId: GENERATOR_EDITION, edition: GENERATOR_EDITION, race: spec.race, state };
  return renderMatFront(generatorOrigin, matData);
}
