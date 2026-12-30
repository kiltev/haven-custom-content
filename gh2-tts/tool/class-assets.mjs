import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import sharp from "sharp";
import { withFheModifierNames } from "./modifier-names.mjs";
import { ASSETS_DIRECTORY, DECK_COLUMNS, GENERATED_CARD_HEIGHT, PUBLISHED_ASSETS_BASE } from "./config.mjs";

const JPEG_QUALITY = 90;
const REDRAWN_ASSET_VERSIONS = {
  BE2: { "sheet.jpg": 2, "attack-modifiers.jpg": 2 },
  NS2: { "sheet.jpg": 2, "attack-modifiers.jpg": 2, "solo-item-back.jpg": 2 },
  HA: { "solo-item-back.jpg": 2 },
  SA: { "solo-item-back.jpg": 2 },
};

export const ASSET_FILES = {
  sheet: "sheet.jpg",
  modifiers: "attack-modifiers.jpg",
  reminders: "reminders.png",
  remindersBack: "reminders-back.png",
  abilityBack: "ability-back.png",
  standee: "standee.png",
  tracker: "tracker.png",
  icon: "icon.png",
  mat: "mat.jpg",
  figureDiffuse: "figure-diffuse.png",
  abilities: "abilities.jpg",
  soloItem: "solo-item.jpg",
  soloItemBack: "solo-item-back.jpg",
};

function asJpeg(buffer) {
  return sharp(buffer).flatten({ background: "#ffffff" }).jpeg({ quality: JPEG_QUALITY }).toBuffer();
}

async function encodedAssets(generated, art) {
  return {
    sheet: await asJpeg(generated["sheet.png"]),
    modifiers: await asJpeg(generated["perks.png"]),
    reminders: generated["reminders.png"],
    remindersBack: generated["reminders-back.png"],
    ...art,
    ...(art.mat ? { mat: await asJpeg(art.mat) } : {}),
  };
}

export async function writeClassAssets(classId, generated, art, extraFiles) {
  const directory = path.join(ASSETS_DIRECTORY, classId);
  fs.mkdirSync(directory, { recursive: true });
  const encoded = await encodedAssets(generated, art);
  for (const [key, buffer] of Object.entries(encoded)) fs.writeFileSync(path.join(directory, ASSET_FILES[key]), buffer);
  for (const [fileName, buffer] of Object.entries(extraFiles)) fs.writeFileSync(path.join(directory, fileName), buffer);
  return directory;
}

function versionQuery(classId, fileName) {
  const version = REDRAWN_ASSET_VERSIONS[classId]?.[fileName];
  return version ? `?v=${version}` : "";
}

export function assetUrl(classId, fileName, useLocalFiles) {
  if (useLocalFiles) return pathToFileURL(path.join(ASSETS_DIRECTORY, classId, fileName)).href;
  return `${PUBLISHED_ASSETS_BASE}/${classId}/${fileName}${versionQuery(classId, fileName)}`;
}

export function classAssetUrls(classId, useLocalFiles) {
  return Object.fromEntries(Object.entries(ASSET_FILES).map(([key, fileName]) => [key, assetUrl(classId, fileName, useLocalFiles)]));
}

function namesOf(listing) {
  return withFheModifierNames(listing.toString("utf8"))
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

async function spriteSheet(image, listing, columns) {
  const { height } = await sharp(image).metadata();
  return { names: namesOf(listing), columns, rows: Math.round(height / GENERATED_CARD_HEIGHT) };
}

export async function spriteSheets(generated) {
  return {
    modifiers: await spriteSheet(generated["perks.png"], generated["perks-names"], DECK_COLUMNS.modifiers),
    reminders: await spriteSheet(generated["reminders.png"], generated["reminder-names"], DECK_COLUMNS.reminders),
  };
}
