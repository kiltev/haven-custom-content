import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { CARD_HEIGHT, asFraction, cardPixels } from "./card-pixels.mjs";
import { fetchAbilityCards, fetchBuffer, fetchOptionalJson } from "./catalog.mjs";
import { CLASSES_DIRECTORY, GAMES, GHS_DATA, LAYOUTS_DIRECTORY } from "./config.mjs";
import { detectEnhancementDots } from "./enhancement-dots.mjs";
import { abilityExpectations } from "./ghs-marks.mjs";
import { assignMarks } from "./mark-assignment.mjs";
import { detectSlotRings, hasExperienceBadge } from "./slot-rings.mjs";

const THUMBNAIL_EDITION = /^[a-z0-9]+-/;
const NAME_NOISE = /[^a-z0-9 ]/g;
const NAME_DISTANCE_ALLOWED = 3;
const FRACTION_DECIMALS = 4;
const BADGE_EXPERIENCE = 1;
const HALF_HEIGHT = CARD_HEIGHT / 2;

function readSpec(classId) {
  return JSON.parse(fs.readFileSync(path.join(CLASSES_DIRECTORY, `${classId}.json`), "utf8"));
}

function ghsDeckUrl(spec) {
  return `${GHS_DATA}/${GAMES[spec.game].ghs.edition}/character/deck/${spec.thumbnail.replace(THUMBNAIL_EDITION, "")}.json`;
}

function plainName(name) {
  return name.toLowerCase().replace(NAME_NOISE, "").trim();
}

function editDistance(first, second) {
  let previous = Array.from({ length: second.length + 1 }, (_, index) => index);
  for (let row = 1; row <= first.length; row++) {
    const current = [row];
    for (let column = 1; column <= second.length; column++) {
      current[column] = Math.min(previous[column] + 1, current[column - 1] + 1, previous[column - 1] + (first[row - 1] === second[column - 1] ? 0 : 1));
    }
    previous = current;
  }
  return previous[second.length];
}

function matchingExpectation(expectations, cardName) {
  const wanted = plainName(cardName);
  const ranked = Object.keys(expectations).map((name) => ({ name, distance: editDistance(plainName(name), wanted) }));
  const closest = ranked.sort((first, second) => first.distance - second.distance)[0];
  return closest && closest.distance <= NAME_DISTANCE_ALLOWED ? expectations[closest.name] : null;
}

function fraction(point) {
  return asFraction(point).map((value) => Number(value.toFixed(FRACTION_DECIMALS)));
}

function slotExperience(pixels, rings, expected) {
  if (expected) return [...expected.top.slots, ...expected.bottom.slots];
  return rings.map((ring) => (hasExperienceBadge(pixels.luminance, ring) ? { xp: BADGE_EXPERIENCE } : {}));
}

function slotLayout(pixels, expected) {
  const count = expected ? expected.top.slots.length + expected.bottom.slots.length : undefined;
  const rings = detectSlotRings(pixels.luminance, count);
  const experience = slotExperience(pixels, rings, expected);
  return rings.map((ring, index) => ({ position: fraction(ring), ...experience[index] }));
}

function placedMarks(expected, dots) {
  return assignMarks(expected, dots).map(({ dot, ...mark }) => ({ ...mark, position: fraction(dot) }));
}

function markLayout(pixels, expected) {
  if (!expected) return {};
  const dots = detectEnhancementDots(pixels);
  return {
    top: placedMarks(expected.top.marks, dots.filter((dot) => dot.y < HALF_HEIGHT)),
    bottom: placedMarks(expected.bottom.marks, dots.filter((dot) => dot.y >= HALF_HEIGHT)),
  };
}

async function cardLayout(card, expected) {
  const pixels = await cardPixels(await fetchBuffer(card.imageUrl));
  return { slots: slotLayout(pixels, expected), ...markLayout(pixels, expected) };
}

async function classLayouts(classId) {
  const spec = readSpec(classId);
  const deck = await fetchOptionalJson(ghsDeckUrl(spec));
  const expectations = deck ? abilityExpectations(deck) : {};
  const layouts = {};
  for (const card of await fetchAbilityCards(spec.game, spec.id)) layouts[card.name] = await cardLayout(card, matchingExpectation(expectations, card.name));
  return layouts;
}

function allClassIds() {
  return fs.readdirSync(CLASSES_DIRECTORY).map((file) => path.basename(file, ".json"));
}

const { positionals } = parseArgs({ allowPositionals: true });
fs.mkdirSync(LAYOUTS_DIRECTORY, { recursive: true });
for (const classId of positionals.length ? positionals : allClassIds()) {
  fs.writeFileSync(path.join(LAYOUTS_DIRECTORY, `${classId}.json`), `${JSON.stringify(await classLayouts(classId), null, 1)}\n`);
  console.log(`${classId}: layout written`);
}
