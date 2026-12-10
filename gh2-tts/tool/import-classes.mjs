import fs from "node:fs";
import path from "node:path";
import { fetchCharacterRecords, fetchJson, titleCase } from "./catalog.mjs";
import { CLASSES_DIRECTORY, GAMES, GHS_DATA, HEALTH_PROGRESSIONS } from "./config.mjs";
import { masteryLines, perkLines } from "./ghs-perks.mjs";

const ICON_PREFIX = /^(gh|mp)-/;
const DEFAULT_LABEL_KEY = "";
const SPEC_INDENT = 2;

function mergedLabels(target, source) {
  for (const [key, value] of Object.entries(source)) {
    const nested = typeof value === "object" && typeof target[key] === "object";
    target[key] = nested ? mergedLabels(target[key], value) : value;
  }
  return target;
}

async function fetchLabels(ghs) {
  const sets = await Promise.all(ghs.labels.map((file) => fetchJson(`${GHS_DATA}/${ghs.edition}/${file}`)));
  return sets.reduce(mergedLabels, {});
}

function labelText(entry) {
  return typeof entry === "string" ? entry : entry?.[DEFAULT_LABEL_KEY];
}

function labelAt(labels, keys) {
  const entry = keys.reduce((node, key) => node?.[key], labels.custom);
  if (labelText(entry) === undefined) throw new Error(`No label data.custom.${keys.join(".")}`);
  return labelText(entry);
}

function iconName(character) {
  return character.icon ?? `${character.edition}-${character.name}`;
}

function displayName(labels, character) {
  return labelText(labels.character[character.edition][character.name]);
}

function characterNames(labels, characters) {
  return Object.fromEntries(
    characters.flatMap((character) => {
      const name = displayName(labels, character);
      return [[character.name, name], [iconName(character).replace(ICON_PREFIX, ""), name]];
    }),
  );
}

function matchingRecord(records, name) {
  const wanted = name.replaceAll(" ", "").toLowerCase();
  const record = records.find((candidate) => candidate.name.toLowerCase() === wanted);
  if (!record) throw new Error(`No card browser record for ${name}`);
  return record;
}

function classIdentity(game, character, record, context) {
  return {
    id: record.id,
    game,
    name: context.characterNames[character.name],
    race: titleCase(character.characterClass),
    hp: HEALTH_PROGRESSIONS[character.stats[0].health],
    icon: iconName(character),
    thumbnail: `${character.edition}-${character.name}`,
  };
}

function classSpec(game, character, record, context) {
  return {
    ...classIdentity(game, character, record, context),
    handSize: character.handSize,
    traits: character.traits.map(titleCase),
    perks: perkLines(character.perks, context),
    masteries: masteryLines(character.masteries, context),
  };
}

async function gameSpecs(game) {
  const { ghs } = GAMES[game];
  const characters = await Promise.all(ghs.characters.map((name) => fetchJson(`${GHS_DATA}/${ghs.edition}/character/${name}.json`)));
  const [labels, records] = await Promise.all([fetchLabels(ghs), fetchCharacterRecords(game)]);
  const context = { label: (keys) => labelAt(labels, keys), characterNames: characterNames(labels, characters) };
  return characters.map((character) => classSpec(game, character, matchingRecord(records, displayName(labels, character)), context));
}

function writeSpec(spec) {
  const target = path.join(CLASSES_DIRECTORY, `${spec.id}.json`);
  fs.writeFileSync(target, `${JSON.stringify(spec, null, SPEC_INDENT)}\n`);
  console.log(`${spec.id} ${spec.name}`);
}

for (const game of Object.keys(GAMES)) (await gameSpecs(game)).forEach(writeSpec);
