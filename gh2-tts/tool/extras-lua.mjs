import { luaString, luaValue } from "./lua-text.mjs";

const EXTRA2_SLOT = [-0.385, 0.1, 0.912];
const SUMMON_SLOT = [0.29, 0.1, -0.93];
const MAX_LEVEL = 9;
const EXTENSION_REGISTER_DELAY_SECONDS = 0.5;

export const UNPACK_ONLY_TAG = "Remove After Unpack";

export function overlayBagName(overlay) {
  return overlay.bag;
}

export function registerClassExtras(extras) {
  if (!extras.overlays.length) return [];
  const targets = extras.overlays.map((overlay) => ({ name: overlayBagName(overlay), target: "PlayerMat" }));
  return [`    extra = ${luaValue(targets)},`];
}

function overlayRegistration(overlay) {
  return `    Global.call("api_component_registerOverlay", { ${luaValue({ name: overlay.name, image: overlay.imageUrl })} })`;
}

function conditionRegistration(condition) {
  const definition = { image: condition.imageUrl, max: condition.max };
  return `    Global.call("api_condition_registerCondition", { ${luaString(condition.name)}, ${luaValue(definition)} })`;
}

export function contentRegistrations(extras) {
  return [...extras.overlays.map(overlayRegistration), ...extras.conditions.map(conditionRegistration)];
}

function healthByLevel(health) {
  return Array.from({ length: MAX_LEVEL }, (_, index) => health.base + health.perLevel * (index + 1));
}

function summonSpec(summon) {
  if (!summon) return null;
  const stats = { healthByLevel: healthByLevel(summon.health), attack: summon.attack, movement: summon.movement };
  return { name: summon.name, position: SUMMON_SLOT, ...stats };
}

export function needsUnpackExtension(extras) {
  return extras.sideDecks.length > 0 || Boolean(extras.summon);
}

function extensionSettings(className, extras) {
  const sideDecks = extras.sideDecks.map((sideDeck) => ({ name: sideDeck.name, position: EXTRA2_SLOT }));
  return [
    `local EXTENSION_CLASS = ${luaString(className)}`,
    `local UNPACK_ONLY_TAG = ${luaString(UNPACK_ONLY_TAG)}`,
    `local SIDE_DECKS = ${luaValue(sideDecks)}`,
    `local SUMMON = ${luaValue(summonSpec(extras.summon))}`,
    "local FACE_DOWN = 180",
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

local function whenLoaded(object, action)
  Wait.condition(function() action(object) end, function() return not object.spawning and not object.loading_custom end)
end

local function spawnOnMat(mat, data, localPosition, flip, action)
  spawnObjectData({
    data = placedCopy(data),
    position = mat.positionToWorld(localPosition),
    rotation = { 0, mat.getRotation().y, flip },
    callback_function = function(object) whenLoaded(object, action) end,
  })
end`;

const SIDE_DECK_PLACEMENT = `
local function placeSideDecks(mat, boxContent)
  for _, sideDeck in ipairs(SIDE_DECKS) do
    local data = contentNamed(boxContent, sideDeck.name)
    if data then spawnOnMat(mat, data, sideDeck.position, FACE_DOWN, function(deck) deck.shuffle() end) end
  end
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

const EXTENSION_HANDLERS = `
function onCharacterLoad(character, playerNumber, boxContent)
  if character.class ~= EXTENSION_CLASS then return end
  local mat = playerMat(playerNumber)
  if not mat then return end
  placeSideDecks(mat, boxContent)
  placeSummon(mat, boxContent, character.level)
end

function onCharacterChangeLevel(character, level)
  if character.class ~= EXTENSION_CLASS or not SUMMON then return end
  for _, summon in ipairs(getObjectsWithTag("Summon")) do
    if summon.getName() == SUMMON.name then applySummonStats(summon, level) end
  end
end

function __callExtension(request)
  return _G[request.event](table.unpack(request.parameters))
end`;

export function unpackExtension(className, extras) {
  if (!needsUnpackExtension(extras)) return [];
  return [...extensionSettings(className, extras), PLACEMENT_HELPERS, SIDE_DECK_PLACEMENT, SUMMON_PLACEMENT, EXTENSION_HANDLERS, ""];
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

function resourceBar(className, resource, classColor) {
  const { name, starting, max } = resource;
  return { name, starting, max, color: classColor, textColor: RESOURCE_TEXT_COLOR, icon: resourceIconName(className, resource) };
}

export function figureResources(className, resources, classColor) {
  if (!resources.length) return [];
  return [`  resources = ${luaValue(resources.map((resource) => resourceBar(className, resource, classColor)))},`];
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
