import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { classIcon, trackerToken } from "./art.mjs";
import { fetchBuffer } from "./catalog.mjs";
import { EXTRAS_DIRECTORY, SOLO_ITEMS_FILE } from "./config.mjs";

const CONDITION_IMAGE_SIZE = 256;
const RIMMED_TOKEN_SIZE = 512;
const RIM_WIDTH_RATIO = 0.05;
const OUTLINE_WIDTH_RATIO = 0.012;
const ICON_OVERSCAN = 1.04;
const OUTLINE_COLOR = "#000000";
const SVG_DENSITY = 300;
const TRANSPARENT = { r: 0, g: 0, b: 0, alpha: 0 };
const NO_EXTRAS = { overlays: [], conditions: [], resources: [], sideDecks: [], summon: null, summonCards: {}, summonStatOverrides: {}, summonPortraits: {}, roundStartConditions: [], matSnapPoints: [] };

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

export function readExtras(classId) {
  const extrasPath = path.join(EXTRAS_DIRECTORY, `${classId}.json`);
  const extras = fs.existsSync(extrasPath) ? readJson(extrasPath) : {};
  return { ...NO_EXTRAS, ...extras, soloItem: readJson(SOLO_ITEMS_FILE)[classId] };
}

function fileSlug(name) {
  return name.toLowerCase().replaceAll(" ", "-");
}

async function tokenArt(iconUrl, classColor) {
  const icon = await classIcon(await fetchBuffer(iconUrl));
  return trackerToken(icon, classColor);
}

function circleSvg(radius, fill) {
  const center = RIMMED_TOKEN_SIZE / 2;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${RIMMED_TOKEN_SIZE}" height="${RIMMED_TOKEN_SIZE}"><circle cx="${center}" cy="${center}" r="${radius}" fill="${fill}"/></svg>`;
  return Buffer.from(svg);
}

async function iconShapes(iconUrl, diameter, fill) {
  const shape = await sharp(await classIcon(await fetchBuffer(iconUrl))).trim().png().toBuffer();
  const covering = Math.round(diameter * ICON_OVERSCAN);
  const sized = await sharp(shape).resize(covering, covering, { fit: "fill" }).png().toBuffer();
  const ink = { width: covering, height: covering, channels: 4, background: fill };
  return sharp({ create: ink }).composite([{ input: sized, blend: "dest-in" }]).png().toBuffer();
}

async function markedDisc(iconUrl, style, radius) {
  const disc = await sharp(circleSvg(radius, style.gaps))
    .composite([{ input: await iconShapes(iconUrl, radius * 2, style.shapes), gravity: "center" }])
    .png()
    .toBuffer();
  return sharp(disc).composite([{ input: circleSvg(radius, OUTLINE_COLOR), blend: "dest-in" }]).png().toBuffer();
}

async function rimmedToken(iconUrl, style) {
  const outerRadius = RIMMED_TOKEN_SIZE / 2;
  const rimRadius = outerRadius * (1 - OUTLINE_WIDTH_RATIO);
  const markRadius = Math.round(rimRadius * (1 - RIM_WIDTH_RATIO));
  return sharp(circleSvg(outerRadius, OUTLINE_COLOR))
    .composite([{ input: circleSvg(rimRadius, style.rim) }, { input: await markedDisc(iconUrl, style, markRadius) }])
    .png()
    .toBuffer();
}

function overlayArt(overlay, classColor) {
  if (overlay.image) return fs.promises.readFile(path.join(EXTRAS_DIRECTORY, overlay.image));
  return overlay.style ? rimmedToken(overlay.icon, overlay.style) : tokenArt(overlay.icon, classColor);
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

export function summonFile(summon) {
  return `summon-${fileSlug(summon.name)}.png`;
}

async function whiteIcon(iconUrl) {
  return classIcon(await fetchBuffer(iconUrl));
}

async function resourceArt(resource) {
  return [resourceFile(resource), await whiteIcon(resource.icon)];
}

export async function extrasArt(extras, classColor) {
  const entries = [
    ...(await Promise.all(extras.overlays.map(async (overlay) => [overlayFile(overlay), await overlayArt(overlay, classColor)]))),
    ...(await Promise.all(extras.conditions.map(async (condition) => [conditionFile(condition), await conditionArt(condition.image)]))),
    ...(await Promise.all(extras.resources.map(resourceArt))),
    ...(extras.summon?.icon ? [[summonFile(extras.summon), await tokenArt(extras.summon.icon, classColor)]] : []),
  ];
  return Object.fromEntries(entries);
}
