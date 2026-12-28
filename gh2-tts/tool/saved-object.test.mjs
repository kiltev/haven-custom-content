import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import sharp from "sharp";
import { classAssetUrls, spriteSheets } from "./class-assets.mjs";
import { CLASSES_DIRECTORY, FHE_MESHES, GENERATED_CARD_HEIGHT } from "./config.mjs";
import { UNPACK_ONLY_TAG } from "./extras-lua.mjs";
import { readExtras } from "./extras.mjs";
import { savedObject } from "./saved-object.mjs";

const ITEM_TAG = "Item";
const CLASS_IDS = fs.readdirSync(CLASSES_DIRECTORY).map((file) => path.basename(file, ".json"));
const ONE_SIDED_ITEM_CLASS = "BR2";
const TWO_SIDED_ITEM_CLASS = "HA";
const NULL_REPLACING_CLASS = "NS2";
const MODIFIER_DECK_NAME = "Attack Modifiers";
const GENERATED_NULL_REPLACEMENT = {
  "perks.lua": 'perks = {\n  [5]={remove={"(null)"}, add={"(-2) shuffle"}},\n},\n',
  "perks-names": Buffer.from("Attack Modifier (-2) shuffle\n"),
  "reminder-names": Buffer.from(""),
};
const EMPTY_SPRITE_SHEET = { names: [], columns: 1, rows: 1 };
const EMPTY_BUILD = {
  startingCards: [],
  advancedCards: [],
  cardSummons: [],
  matSnapPoints: [],
  sprites: { modifiers: EMPTY_SPRITE_SHEET, reminders: EMPTY_SPRITE_SHEET },
  perksTable: "",
  sheetScript: "",
  color: "#ffffff",
};
const EMPTY_EXTRAS = { overlays: [], conditions: [], resources: [], sideDecks: [], summon: null, roundStartConditions: [] };

function classWithSoloItem(classId) {
  const spec = JSON.parse(fs.readFileSync(path.join(CLASSES_DIRECTORY, `${classId}.json`), "utf8"));
  const extras = { ...EMPTY_EXTRAS, soloItem: readExtras(classId).soloItem };
  return { ...spec, ...EMPTY_BUILD, urls: classAssetUrls(classId, false), extras };
}

function classEnvelope(klass) {
  const [contentBox] = savedObject(klass).ObjectStates;
  const [envelope] = contentBox.ContainedObjects;
  return envelope;
}

function boxContents(envelope) {
  const [classBox] = envelope.ContainedObjects;
  return classBox.ContainedObjects;
}

function itemCardsInBox(klass) {
  return boxContents(classEnvelope(klass)).filter((content) => content.Tags.includes(ITEM_TAG));
}

function modifierCardNames(envelope) {
  const modifierDeck = boxContents(envelope).find((content) => content.Nickname === MODIFIER_DECK_NAME);
  return modifierDeck.ContainedObjects.map((modifierCard) => modifierCard.Nickname);
}

function blankCardImage() {
  return sharp({ create: { width: 1, height: GENERATED_CARD_HEIGHT, channels: 3, background: EMPTY_BUILD.color } }).png().toBuffer();
}

async function classWithNullReplacement() {
  const image = await blankCardImage();
  const sprites = await spriteSheets({ ...GENERATED_NULL_REPLACEMENT, "perks.png": image, "reminders.png": image });
  return { ...classWithSoloItem(NULL_REPLACING_CLASS), perksTable: GENERATED_NULL_REPLACEMENT["perks.lua"], sprites };
}

function printedCard({ Nickname, Tags, HideWhenFaceDown, CustomDeck }) {
  const [{ FaceURL, BackURL, UniqueBack }] = Object.values(CustomDeck);
  return { Nickname, Tags, HideWhenFaceDown, FaceURL, BackURL, UniqueBack };
}

for (const classId of CLASS_IDS) {
  test(`the ${classId} class box contains its solo item card`, () => {
    const klass = classWithSoloItem(classId);
    assert.ok(klass.extras.soloItem, `${classId} has no solo item`);
    assert.deepEqual(itemCardsInBox(klass).map((itemCard) => itemCard.Nickname), [klass.extras.soloItem.name]);
  });
}

test("a one-sided solo item card has the standard item back", () => {
  const klass = classWithSoloItem(ONE_SIDED_ITEM_CLASS);
  assert.deepEqual(itemCardsInBox(klass).map(printedCard), [
    {
      Nickname: "Hooked Shield",
      Tags: [ITEM_TAG, "ItemOneHanded", UNPACK_ONLY_TAG],
      HideWhenFaceDown: false,
      FaceURL: klass.urls.soloItem,
      BackURL: FHE_MESHES.itemBack,
      UniqueBack: false,
    },
  ]);
});

test("a two-sided solo item card has its own second side", () => {
  const klass = classWithSoloItem(TWO_SIDED_ITEM_CLASS);
  assert.deepEqual(itemCardsInBox(klass).map(printedCard), [
    {
      Nickname: "No Nonsense Boots",
      Tags: [ITEM_TAG, "ItemBoots", UNPACK_ONLY_TAG],
      HideWhenFaceDown: false,
      FaceURL: klass.urls.soloItem,
      BackURL: klass.urls.soloItemBack,
      UniqueBack: true,
    },
  ]);
});

test("Nightshroud's perk removes FHE's null card and adds the -2 card in the box that makes FHE reshuffle", async () => {
  const envelope = classEnvelope(await classWithNullReplacement());
  assert.ok(envelope.LuaScript.includes('[5]={remove={"(Null) (Shuffle)"}, add={"(-2) (Shuffle)"}}'));
  assert.deepEqual(modifierCardNames(envelope), ["Attack Modifier (-2) (Shuffle)"]);
});
