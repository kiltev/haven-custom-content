import { luaString, luaValue } from "./lua-text.mjs";

const EXTRA_SLOTS = [
  [-0.192, 0.1, 0.912],
  [-0.385, 0.1, 0.912],
];
const [, BOTTOM_RIGHT_SLOT] = EXTRA_SLOTS;
const DISCARD_SLOT = [0.318, 0.1, -0.126];
const RETURN_DELAY_SECONDS = 1;
const SUMMON_SLOT = [0.29, 0.1, -0.93];
const MAX_LEVEL = 9;
const EXTENSION_REGISTER_DELAY_SECONDS = 0.5;

export const UNPACK_ONLY_TAG = "Remove After Unpack";

export function overlayBagName(overlay) {
  return overlay.bag;
}

function matExtraNames(extras) {
  return [...extras.overlays.map(overlayBagName), ...extras.sideDecks.map((sideDeck) => sideDeck.name)];
}

export function registerClassExtras(extras) {
  const names = matExtraNames(extras);
  if (!names.length) return [];
  return [`    extra = ${luaValue(names.map((name) => ({ name, target: "PlayerMat" })))},`];
}

function overlayRegistration(overlay) {
  return `    Global.call("api_component_registerOverlay", { ${luaValue({ name: overlay.name, image: overlay.imageUrl })} })`;
}

function conditionRegistration(condition) {
  const definition = { image: condition.imageUrl, max: condition.max };
  return `    Global.call("api_condition_registerCondition", { ${luaString(condition.name)}, ${luaValue(definition)} })`;
}

function summonRegistration(summon) {
  return `    Global.call("api_component_registerSummon", { ${luaValue({ name: summon.name, image: summon.imageUrl })} })`;
}

export function contentRegistrations(extras) {
  const summons = extras.summon ? [summonRegistration(extras.summon)] : [];
  return [...extras.overlays.map(overlayRegistration), ...extras.conditions.map(conditionRegistration), ...summons];
}

export function cardSummonRegistrations(cardSummons) {
  return cardSummons.map((summon) => summonRegistration({ name: summon.name, imageUrl: summon.iconUrl }));
}

function healthByLevel(health) {
  return Array.from({ length: MAX_LEVEL }, (_, index) => health.base + health.perLevel * (index + 1));
}

function summonSpec(summon) {
  if (!summon) return null;
  const stats = { healthByLevel: healthByLevel(summon.health), attack: summon.attack, movement: summon.movement };
  return { name: summon.name, position: SUMMON_SLOT, ...stats };
}

function returningDecks(extras) {
  const names = matExtraNames(extras);
  const returning = extras.sideDecks.filter((sideDeck) => sideDeck.returnsOnDiscard);
  const homed = returning.map((sideDeck) => ({ tag: sideDeck.name, home: EXTRA_SLOTS[names.indexOf(sideDeck.name)], faceDown: Boolean(sideDeck.faceDown) }));
  return homed.filter((deck) => deck.home);
}

export function needsUnpackExtension(extras) {
  return Boolean(extras.soloItem) || Boolean(extras.summon) || extras.roundStartConditions.length > 0 || returningDecks(extras).length > 0;
}

function soloItemSpec(soloItem) {
  return soloItem ? { name: soloItem.name, position: BOTTOM_RIGHT_SLOT } : null;
}

function extensionSettings(className, extras) {
  return [
    `local EXTENSION_CLASS = ${luaString(className)}`,
    `local UNPACK_ONLY_TAG = ${luaString(UNPACK_ONLY_TAG)}`,
    `local SUMMON = ${luaValue(summonSpec(extras.summon))}`,
    `local SOLO_ITEM = ${luaValue(soloItemSpec(extras.soloItem))}`,
    `local ROUND_START_CONDITIONS = ${luaValue(extras.roundStartConditions)}`,
    `local RETURNING_DECKS = ${luaValue(returningDecks(extras))}`,
    `local DISCARD_SLOT = ${luaValue(DISCARD_SLOT)}`,
    `local RETURN_DELAY_SECONDS = ${RETURN_DELAY_SECONDS}`,
    "local FACE_UP = 0",
  ];
}

const PLACEMENT_HELPERS = `
local function playerMat(playerNumber)
  for _, mat in ipairs(getObjectsWithTag("Player Mat")) do
    if mat.hasTag("Owner " .. playerNumber) then return mat end
  end
end

local function contentNamed(boxContent, name)
  for _, data in ipairs(boxContent) do
    if data.Nickname == name then return data end
  end
end

local function placedCopy(data)
  local copy = JSON.decode(JSON.encode(data))
  local tags = {}
  for _, tag in ipairs(copy.Tags or {}) do
    if tag ~= UNPACK_ONLY_TAG then table.insert(tags, tag) end
  end
  copy.Tags = tags
  return copy
end

local LOAD_TIMEOUT_SECONDS = 20

local function isGone(object)
  return object == nil or object.isDestroyed()
end

local function whenLoaded(object, action)
  local function ready() return isGone(object) or (not object.spawning and not object.loading_custom) end
  local function act() if not isGone(object) then action(object) end end
  Wait.condition(act, ready, LOAD_TIMEOUT_SECONDS)
end

local function spawnOnMat(mat, data, localPosition, flip, action)
  spawnObjectData({
    data = placedCopy(data),
    position = mat.positionToWorld(localPosition),
    rotation = { 0, mat.getRotation().y, flip },
    callback_function = function(object) whenLoaded(object, action) end,
  })
end`;

const ROUND_START = `
function onRoundStart()
  for _, figure in ipairs(getObjectsWithTag("Character")) do
    if figure.getName() == EXTENSION_CLASS then
      for _, condition in ipairs(ROUND_START_CONDITIONS) do figure.call("addCondition", condition) end
    end
  end
end`;

const DISCARD_RETURN = `
local function ownerTagOf(tags)
  for _, tag in ipairs(tags or {}) do
    if tag:match("^Owner %d+$") then return tag end
  end
end

local function pileAt(position)
  local hits = Physics.cast({ origin = position, direction = { 0, 1, 0 }, type = 3, size = { 0.6, 2, 0.6 }, max_distance = 0 })
  for _, hit in ipairs(hits) do
    local kind = hit.hit_object.type
    if kind == "Deck" or kind == "Card" then return hit.hit_object end
  end
end

local function homeOf(ownerTag, returning)
  for _, mat in ipairs(getObjectsWithTag("Player Mat")) do
    if ownerTag and mat.hasTag(ownerTag) then return mat.positionToWorld(returning.home) end
  end
end

local function sendHome(card, returning)
  local home = homeOf(ownerTagOf(card.getTags()), returning)
  if not home then return end
  local pile = pileAt(home)
  if pile and pile ~= card then return pile.putObject(card) end
  card.setPosition({ home.x, home.y + 0.5, home.z })
  if returning.faceDown and not card.is_face_down then card.flip() end
end

local function taggedGuids(deck, tag)
  local guids = {}
  for _, entry in ipairs(deck.getObjects()) do
    for _, entryTag in ipairs(entry.tags or {}) do
      if entryTag == tag then table.insert(guids, entry.guid) end
    end
  end
  return guids
end

local function returnFromDeck(deck, returning)
  for _, guid in ipairs(taggedGuids(deck, returning.tag)) do
    if deck == nil or deck.isDestroyed() then return end
    local above = deck.getPosition() + Vector(0, 2, 0)
    deck.takeObject({ guid = guid, position = above, callback_function = function(card) sendHome(card, returning) end })
  end
end

local function returnFromPile(pile, returning)
  if pile.type == "Card" and pile.hasTag(returning.tag) then return sendHome(pile, returning) end
  if pile.type == "Deck" then returnFromDeck(pile, returning) end
end

local function returnDiscardedCards()
  for _, mat in ipairs(getObjectsWithTag("Player Mat")) do
    local pile = pileAt(mat.positionToWorld(DISCARD_SLOT))
    if pile then
      for _, returning in ipairs(RETURNING_DECKS) do returnFromPile(pile, returning) end
    end
  end
end

function onRoundEnd()
  if #RETURNING_DECKS == 0 then return end
  Wait.time(returnDiscardedCards, RETURN_DELAY_SECONDS)
end`;

const SUMMON_PLACEMENT = `
local function applySummonStats(summon, level)
  summon.setTable("stats", { health = SUMMON.healthByLevel[level], attack = SUMMON.attack, movement = SUMMON.movement })
  summon.call("setTyp")
end

local function placeSummon(mat, boxContent, level)
  local data = SUMMON and contentNamed(boxContent, SUMMON.name)
  if data then spawnOnMat(mat, data, SUMMON.position, FACE_UP, function(summon) applySummonStats(summon, level) end) end
end`;

const SOLO_ITEM_PLACEMENT = `
local function hasItem(character, name)
  for _, items in pairs(character.items or {}) do
    for _, item in ipairs(items) do
      if item.name == name then return true end
    end
  end
  return false
end

local function placeSoloItem(mat, character, boxContent)
  if not SOLO_ITEM or hasItem(character, SOLO_ITEM.name) then return end
  local data = contentNamed(boxContent, SOLO_ITEM.name)
  if data then spawnOnMat(mat, data, SOLO_ITEM.position, FACE_UP, function() end) end
end`;

const EXTENSION_HANDLERS = `
function onCharacterLoad(character, playerNumber, boxContent)
  if character.class ~= EXTENSION_CLASS then return end
  local mat = playerMat(playerNumber)
  if not mat then return end
  placeSummon(mat, boxContent, character.level)
  placeSoloItem(mat, character, boxContent)
end

function onCharacterChangeLevel(character, level)
  if character.class ~= EXTENSION_CLASS or not SUMMON then return end
  for _, summon in ipairs(getObjectsWithTag("Summon")) do
    if summon.getName() == SUMMON.name then applySummonStats(summon, level) end
  end
end

function __callExtension(request)
  local handler = _G[request.event]
  if not handler then return end
  local succeeded, result = pcall(handler, table.unpack(request.parameters))
  if succeeded then return result end
  return "__ERROR_IN_EXTENSION__"
end`;

export function unpackExtension(className, extras) {
  if (!needsUnpackExtension(extras)) return [];
  return [...extensionSettings(className, extras), PLACEMENT_HELPERS, SUMMON_PLACEMENT, SOLO_ITEM_PLACEMENT, ROUND_START, DISCARD_RETURN, EXTENSION_HANDLERS, ""];
}

export function extensionRegistration(extras) {
  if (!needsUnpackExtension(extras)) return [];
  const register = 'pcall(Global.call, "__registerExtensions", { __caller = self.getGUID() })';
  return [`    Wait.time(function() ${register} end, ${EXTENSION_REGISTER_DELAY_SECONDS})`];
}

const RESOURCE_TEXT_COLOR = "#FFFFFF";
const SINGLE_STEP = 1;

export function resourceIconName(className, resource) {
  return `${className}-Resource-${resource.name.replaceAll(" ", "")}`;
}

function resourceBar(className, resource, barColor) {
  const { name, starting, max } = resource;
  return { name, starting, max, color: barColor, textColor: RESOURCE_TEXT_COLOR, icon: resourceIconName(className, resource) };
}

export function figureResources(className, resources, barColor) {
  if (!resources.length) return [];
  return [`  resources = ${luaValue(resources.map((resource) => resourceBar(className, resource, barColor)))},`];
}

const STEPPED_RESOURCE_BAR_HIT = `
function resourceBarHit(_, _, elementIdentifier)
  local barIndex, direction = elementIdentifier:match("rb.(.).resource.(.+)")
  local index = tonumber(barIndex)
  local step = RESOURCE_STEPS[index] or 1
  if direction == "add" then changeResourceBar({ index = index, change = step }) end
  if direction == "sub" then changeResourceBar({ index = index, change = -step }) end
end`;

export function resourceStepOverride(resources) {
  if (resources.every((resource) => resource.step === SINGLE_STEP)) return [];
  return ["", `RESOURCE_STEPS = ${luaValue(resources.map((resource) => resource.step))}`, STEPPED_RESOURCE_BAR_HIT];
}
