import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { classIcon, trackerToken } from "./art.mjs";
import { fetchBuffer } from "./catalog.mjs";
import { EXTRAS_DIRECTORY } from "./config.mjs";

const CONDITION_IMAGE_SIZE = 256;
const SVG_DENSITY = 300;
const TRANSPARENT = { r: 0, g: 0, b: 0, alpha: 0 };
const NO_EXTRAS = { overlays: [], conditions: [], resources: [], sideDecks: [], summon: null };

export function readExtras(classId) {
  const extrasPath = path.join(EXTRAS_DIRECTORY, `${classId}.json`);
  if (!fs.existsSync(extrasPath)) return NO_EXTRAS;
  return { ...NO_EXTRAS, ...JSON.parse(fs.readFileSync(extrasPath, "utf8")) };
}

function fileSlug(name) {
  return name.toLowerCase().replaceAll(" ", "-");
}

async function tokenArt(iconUrl, classColor) {
  const icon = await classIcon(await fetchBuffer(iconUrl));
  return trackerToken(await sharp(icon).trim().png().toBuffer(), classColor);
}

async function conditionArt(imageUrl) {
  return sharp(await fetchBuffer(imageUrl), { density: SVG_DENSITY })
    .resize(CONDITION_IMAGE_SIZE, CONDITION_IMAGE_SIZE, { fit: "contain", background: TRANSPARENT })
    .png()
    .toBuffer();
}

export function overlayFile(overlay) {
  return `overlay-${fileSlug(overlay.name)}.png`;
}

export function conditionFile(condition) {
  return `condition-${fileSlug(condition.name)}.png`;
}

export function resourceFile(resource) {
  return `resource-${fileSlug(resource.name)}.png`;
}

export async function extrasArt(extras, classColor) {
  const entries = [
    ...(await Promise.all(extras.overlays.map(async (overlay) => [overlayFile(overlay), await tokenArt(overlay.icon, classColor)]))),
    ...(await Promise.all(extras.conditions.map(async (condition) => [conditionFile(condition), await conditionArt(condition.image)]))),
    ...(await Promise.all(extras.resources.map(async (resource) => [resourceFile(resource), await tokenArt(resource.icon, classColor)]))),
  ];
  return Object.fromEntries(entries);
}
