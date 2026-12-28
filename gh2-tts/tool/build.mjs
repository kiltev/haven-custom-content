import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import sharp from "sharp";
import { classIcon, standeeTexture, trackerToken } from "./art.mjs";
import { abilityCardBack, officialAbilityBack } from "./card-back.mjs";
import { fetchCardSummons } from "./card-summons.mjs";
import { classIconSourceUrl, fetchAbilityCards, fetchBuffer, fetchCharacterRecord, publishedMatUrl } from "./catalog.mjs";
import { ASSET_FILES, assetUrl, classAssetUrls, spriteSheets, writeClassAssets } from "./class-assets.mjs";
import { conditionFile, extrasArt, overlayFile, readExtras, resourceFile, summonFile } from "./extras.mjs";
import { BUILT_CLASSES_DIRECTORY, CLASSES_DIRECTORY, DEFAULT_GENERATOR_ORIGIN, GAMES, GENERATOR_EDITION, HP_PROGRESSION_STARTING_HEALTH, LAYOUTS_DIRECTORY, MATS_DIRECTORY, MODELS_FILE, STARTING_LEVELS } from "./config.mjs";
import { matPalette } from "./mat-palette.mjs";
import { paintedModelBase } from "./model-base.mjs";
import { abilitySheetGrid, abilitySheetImage, withSheetIndexes } from "./ability-sheet.mjs";
import { barColour } from "./bar-colour.mjs";
import { gemColour } from "./gem-colour.mjs";
import { reminderBackColours } from "./card-back-colours.mjs";
import { editDerivedDeck } from "./deck-edits.mjs";
import { generatedMat } from "./generated-mat.mjs";
import { cleanedMat } from "./scanned-mat.mjs";
import { renderWithGenerator } from "./generator.mjs";
import { withFheModifierNames } from "./modifier-names.mjs";
import { savedObject } from "./saved-object.mjs";
import { cardSummonArt, summonIconFile, summonStandeeFile } from "./summon-art.mjs";
import { tileSnapPoints } from "./snap-points.mjs";

const EMPTY_NOTES = "- custom: ";
const MAT_FILE_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp"];
const SHEET_MATDATA_VERSION = 1;
const MAT_BANNER_REMINDER_GROUPS = ["title-background"];
const ICON_REMINDER_GROUP = "class-icon";
const ORNAMENT_REMINDER_GROUP = "banners";
const RIM_REMINDER_GROUP = "underbanners";
const BACKGROUND_REMINDER_GROUP = "background";
const SHEET_EDITION = "fh";
const CLASS_COLOUR_OVERRIDES = { ST2: "#723b4d" };
const REMINDER_EDITION_OVERRIDES = { SA: "fh" };
const REMINDER_OUTPUTS = ["reminders.png", "reminders-back.png", "reminder-names"];

function readSpec(classId) {
  return JSON.parse(fs.readFileSync(path.join(CLASSES_DIRECTORY, `${classId}.json`), "utf8"));
}

function reminderDeck(edition, mat, backColours) {
  const bannerColored = MAT_BANNER_REMINDER_GROUPS.map((group) => [group, mat.palette.banner]);
  const ornaments = [[ORNAMENT_REMINDER_GROUP, backColours.ornament], [RIM_REMINDER_GROUP, backColours.rim]];
  const fromCardBack = [[BACKGROUND_REMINDER_GROUP, backColours.background], [ICON_REMINDER_GROUP, backColours.icon]];
  return { cardEdition: edition, cardColors: Object.fromEntries([...bannerColored, ...ornaments, ...fromCardBack]) };
}

function generatorMatData(spec, iconUrl, mat, editions) {
  const sheet = { perks: spec.perks.join("\n"), masteries: spec.masteries.join("\n"), notes: EMPTY_NOTES };
  const identity = { name: spec.name, race: spec.race, icon: iconUrl, templateId: editions.template, edition: editions.template };
  return { ...identity, sheet, deck: reminderDeck(editions.template, mat, editions.backColours), sheetVersion: SHEET_MATDATA_VERSION };
}


async function abilityBack(spec, icon, palette) {
  if (GAMES[spec.game].officialAbilityBack) return officialAbilityBack(spec.game, spec.id);
  return abilityCardBack(icon, palette, spec.name);
}

function suppliedMatPath(classId) {
  return MAT_FILE_EXTENSIONS.map((extension) => path.join(MATS_DIRECTORY, `${classId}${extension}`)).find(fs.existsSync);
}

async function classMat(spec, icon, color, generatorOrigin) {
  const supplied = suppliedMatPath(spec.id);
  if (supplied) return { url: null, buffer: await cleanedMat(fs.readFileSync(supplied)) };
  const url = await publishedMatUrl(spec.game, spec.name);
  if (url) return { url, buffer: await fetchBuffer(url) };
  return { url: null, buffer: await generatedMat(generatorOrigin, spec, icon, color) };
}

function hasPaintableBase(model) {
  return Boolean(model?.mesh && model.diffuse);
}

async function modelArt(spec, color) {
  const model = figureModels()[spec.id];
  if (!hasPaintableBase(model)) return {};
  const [diffuse, mesh] = await Promise.all([fetchBuffer(model.diffuse), fetchBuffer(model.mesh)]);
  return { figureDiffuse: await paintedModelBase(diffuse, mesh.toString("utf8"), color) };
}

function paintedModel(model, urls) {
  return hasPaintableBase(model) ? { ...model, diffuse: urls.figureDiffuse } : model;
}

async function classArt(spec, icon, color, mat) {
  return {
    ...(await modelArt(spec, color)),
    icon,
    standee: await standeeTexture(mat.buffer, color),
    abilityBack: mat.abilityBack,
    tracker: await trackerToken(icon, color),
    ...(mat.url ? {} : { mat: mat.buffer }),
  };
}

function pngDataUrl(buffer) {
  return `data:image/png;base64,${buffer.toString("base64")}`;
}

function splitByStartingLevel(abilityCards) {
  return {
    startingCards: abilityCards.filter((card) => STARTING_LEVELS.has(card.level)),
    advancedCards: abilityCards.filter((card) => !STARTING_LEVELS.has(card.level)),
  };
}

async function imageAspect(buffer) {
  const { width, height } = await sharp(buffer).metadata();
  return width / height;
}

function classUrls(spec, useLocalFiles, matUrl) {
  const assetUrls = classAssetUrls(spec.id, useLocalFiles);
  return { ...assetUrls, mat: matUrl ?? assetUrls.mat };
}

function isSideDeckCard(card, extras) {
  return extras.sideDecks.some((sideDeck) => sideDeck.cardNamePrefix && card.name.startsWith(sideDeck.cardNamePrefix));
}

function sideDeckCards(sideDeck, abilityCards) {
  if (!sideDeck.cardNamePrefix) return sideDeck;
  const cards = abilityCards.filter((card) => card.name.startsWith(sideDeck.cardNamePrefix));
  if (!cards.length) throw new Error(`${sideDeck.name} matched no ability card named ${sideDeck.cardNamePrefix}`);
  return { ...sideDeck, abilityCards: cards };
}

function resolvedExtras(extras, abilityCards, urlOf) {
  return {
    ...extras,
    overlays: extras.overlays.map((overlay) => ({ ...overlay, imageUrl: urlOf(overlayFile(overlay)) })),
    conditions: extras.conditions.map((condition) => ({ ...condition, imageUrl: urlOf(conditionFile(condition)) })),
    resources: extras.resources.map((resource) => ({ ...resource, iconUrl: urlOf(resourceFile(resource)) })),
    sideDecks: extras.sideDecks.map((sideDeck) => sideDeckCards(sideDeck, abilityCards)),
    summon: extras.summon && { ...extras.summon, imageUrl: urlOf(summonFile(extras.summon)) },
  };
}

async function classCards(spec, extras, useLocalFiles) {
  const allAbilityCards = withSheetIndexes(withLayouts(await fetchAbilityCards(spec.game, spec.id), cardLayouts(spec.id)));
  const abilityCards = allAbilityCards.filter((card) => !isSideDeckCard(card, extras));
  const extrasUrl = (fileName) => assetUrl(spec.id, fileName, useLocalFiles);
  const abilitySheet = abilitySheetGrid(allAbilityCards.length);
  return { ...splitByStartingLevel(abilityCards), abilitySheet, extras: resolvedExtras(extras, allAbilityCards, extrasUrl) };
}

async function classPlacement(spec, extras, useLocalFiles, mat) {
  const urls = classUrls(spec, useLocalFiles, mat.url);
  return {
    urls,
    matSnapPoints: tileSnapPoints(extras.matSnapPoints, await imageAspect(mat.buffer)),
    model: paintedModel(figureModels()[spec.id], urls),
  };
}

async function describeClass(spec, record, generated, useLocalFiles, mat) {
  const extras = readExtras(spec.id);
  return {
    ...spec,
    ...(await classCards(spec, extras, useLocalFiles)),
    ...(await classPlacement(spec, extras, useLocalFiles, mat)),
    color: record.colour,
    barColor: barColour(record.colour, mat.palette),
    startingHealth: HP_PROGRESSION_STARTING_HEALTH[spec.hp],
    perksTable: withFheModifierNames(generated["perks.lua"].toString("utf8")),
    sheetScript: generated["sheet.lua"].toString("utf8"),
    sprites: await spriteSheets(generated),
  };
}

function cardLayouts(classId) {
  const layoutPath = path.join(LAYOUTS_DIRECTORY, `${classId}.json`);
  return fs.existsSync(layoutPath) ? JSON.parse(fs.readFileSync(layoutPath, "utf8")) : {};
}

function withLayouts(abilityCards, layouts) {
  return abilityCards.map((card) => ({ ...card, layout: layouts[card.name] }));
}

function figureModels() {
  return JSON.parse(fs.readFileSync(MODELS_FILE, "utf8"));
}

function writeSavedObject(klass) {
  fs.mkdirSync(BUILT_CLASSES_DIRECTORY, { recursive: true });
  const target = path.join(BUILT_CLASSES_DIRECTORY, `${klass.id}.json`);
  fs.writeFileSync(target, JSON.stringify(savedObject(klass), null, 2));
  return target;
}

async function renderedClass(spec, icon, mat, generatorOrigin) {
  const reminderEdition = REMINDER_EDITION_OVERRIDES[spec.id] ?? GENERATOR_EDITION;
  const backColours = await reminderBackColours(mat.abilityBack, reminderEdition);
  const render = (template) => renderWithGenerator(generatorOrigin, generatorMatData(spec, pngDataUrl(icon), mat, { template, backColours }), editDerivedDeck);
  const sheetRender = await render(SHEET_EDITION);
  if (reminderEdition === SHEET_EDITION) return sheetRender;
  const reminderRender = await render(reminderEdition);
  return { ...sheetRender, ...Object.fromEntries(REMINDER_OUTPUTS.map((name) => [name, reminderRender[name]])) };
}

async function classLook(spec, record, icon, generatorOrigin) {
  const mat = await classMat(spec, icon, record.colour, generatorOrigin);
  const palette = await matPalette(mat.buffer);
  const backImage = await abilityBack(spec, icon, palette);
  const looks = { palette, abilityBack: backImage };
  return { mat: { ...mat, ...looks }, color: await gemColour(mat.buffer, spec.id) };
}

function recoloured(record) {
  return { ...record, colour: CLASS_COLOUR_OVERRIDES[record.id] ?? record.colour };
}

async function classSummons(spec, icon, color) {
  const cardSummons = await fetchCardSummons(spec, readExtras(spec.id), await fetchAbilityCards(spec.game, spec.id));
  return { cardSummons, files: await cardSummonArt(cardSummons, icon, color) };
}

async function abilitySheetFiles(spec) {
  return { [ASSET_FILES.abilities]: await abilitySheetImage(await fetchAbilityCards(spec.game, spec.id)) };
}

function withSummonUrls(cardSummons, classId, useLocalFiles) {
  const urlOf = (fileName) => assetUrl(classId, fileName, useLocalFiles);
  return cardSummons.map((summon) => ({ ...summon, iconUrl: urlOf(summonIconFile(summon)), standeeUrl: urlOf(summonStandeeFile(summon)) }));
}

async function buildClass(classId, options) {
  const spec = readSpec(classId);
  const record = recoloured(await fetchCharacterRecord(spec.game, spec.id));
  const icon = await classIcon(await fetchBuffer(classIconSourceUrl(spec.icon)));
  const { mat, color } = await classLook(spec, record, icon, options.generator);
  const generated = await renderedClass(spec, icon, mat, options.generator);
  const summons = await classSummons(spec, icon, color);
  const extraFiles = { ...(await extrasArt(readExtras(spec.id), color)), ...summons.files, ...(await abilitySheetFiles(spec)) };
  const assetsDirectory = await writeClassAssets(spec.id, generated, await classArt(spec, icon, color, mat), extraFiles);
  const described = await describeClass(spec, { ...record, colour: color }, generated, options.local, mat);
  const klass = { ...described, cardSummons: withSummonUrls(summons.cardSummons, spec.id, options.local) };
  const savedObjectPath = writeSavedObject(klass);
  console.log(`${spec.name}: assets in ${assetsDirectory}, saved object ${savedObjectPath}`);
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { generator: { type: "string", default: DEFAULT_GENERATOR_ORIGIN }, local: { type: "boolean", default: false } },
});

function allClassIds() {
  return fs.readdirSync(CLASSES_DIRECTORY).map((file) => path.basename(file, ".json"));
}

async function buildReportingFailure(classId) {
  try {
    await buildClass(classId, values);
    return [];
  } catch (error) {
    console.error(`${classId}: ${error.message}`);
    return [classId];
  }
}

const failed = [];
for (const classId of positionals.length ? positionals : allClassIds()) failed.push(...(await buildReportingFailure(classId)));
if (failed.length) {
  console.error(`Failed: ${failed.join(", ")}`);
  process.exitCode = 1;
}
