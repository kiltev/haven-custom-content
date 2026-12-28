import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { classAssetUrls } from "./class-assets.mjs";
import { CLASSES_DIRECTORY, FHE_MESHES } from "./config.mjs";
import { UNPACK_ONLY_TAG } from "./extras-lua.mjs";
import { readExtras } from "./extras.mjs";
import { savedObject } from "./saved-object.mjs";

const ITEM_TAG = "Item";
const CLASS_IDS = fs.readdirSync(CLASSES_DIRECTORY).map((file) => path.basename(file, ".json"));
const ONE_SIDED_ITEM_CLASS = "BR2";
const TWO_SIDED_ITEM_CLASS = "HA";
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

function itemCardsInBox(klass) {
  const [contentBox] = savedObject(klass).ObjectStates;
  const [envelope] = contentBox.ContainedObjects;
  const [classBox] = envelope.ContainedObjects;
  return classBox.ContainedObjects.filter((content) => content.Tags.includes(ITEM_TAG));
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
