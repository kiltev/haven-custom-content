import assert from "node:assert/strict";
import { test } from "node:test";
import { LuaFactory } from "wasmoon";
import { UNPACK_ONLY_TAG, unpackExtension } from "./extras-lua.mjs";
import { luaValue } from "./lua-text.mjs";

const CLASS_NAME = "Bruiser";
const OTHER_CLASS_NAME = "Silent Knife";
const SOLO_ITEM = { name: "Hooked Shield" };
const OTHER_ITEM = { name: "Iron Helmet" };
const ITEM_TAG = "Item";
const PLAYER_NUMBER = 2;
const EXTRAS = { overlays: [], sideDecks: [], summon: null, roundStartConditions: [], soloItem: SOLO_ITEM };
const BOX_CONTENT = [
  { Nickname: OTHER_ITEM.name, Tags: [ITEM_TAG] },
  { Nickname: SOLO_ITEM.name, Tags: [ITEM_TAG, UNPACK_ONLY_TAG] },
];

const TABLETOP_STUBS = `
JSON = { encode = function(value) return value end, decode = function(value) return value end }

local function mat(playerNumber)
  return {
    hasTag = function(tag) return tag == "Owner " .. playerNumber end,
    positionToWorld = function() return playerNumber end,
    getRotation = function() return { y = 0 } end,
  }
end

local mats = { mat(1), mat(2) }

function getObjectsWithTag(tag)
  return tag == "Player Mat" and mats or {}
end

function spawnObjectData(request)
  recordSpawn({ name = request.data.Nickname, tags = request.data.Tags, matOwner = request.position })
end
`;

async function spawnedOnCharacterLoad(character) {
  const spawned = [];
  const lua = await new LuaFactory().createEngine();
  try {
    lua.global.set("recordSpawn", (object) => spawned.push(object));
    const load = `onCharacterLoad(${luaValue(character)}, ${PLAYER_NUMBER}, ${luaValue(BOX_CONTENT)})`;
    await lua.doString([TABLETOP_STUBS, ...unpackExtension(CLASS_NAME, EXTRAS), load].join("\n"));
  } finally {
    lua.global.close();
  }
  return spawned;
}

test("places one solo item on the player's mat for a character who does not own it", async () => {
  const spawned = await spawnedOnCharacterLoad({ class: CLASS_NAME, items: { head: [OTHER_ITEM] } });
  assert.deepEqual(spawned, [{ name: SOLO_ITEM.name, tags: [ITEM_TAG], matOwner: PLAYER_NUMBER }]);
});

test("places no solo item for a character who already owns it", async () => {
  const spawned = await spawnedOnCharacterLoad({ class: CLASS_NAME, items: { head: [OTHER_ITEM], hands: [SOLO_ITEM] } });
  assert.deepEqual(spawned, []);
});

test("places no solo item for a character of another class", async () => {
  const spawned = await spawnedOnCharacterLoad({ class: OTHER_CLASS_NAME, items: {} });
  assert.deepEqual(spawned, []);
});
