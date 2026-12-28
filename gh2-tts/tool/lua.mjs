import fs from "node:fs";
import path from "node:path";
import { TEMPLATES_DIRECTORY, X_CARD_LEVEL } from "./config.mjs";
import {
  cardSummonRegistrations,
  contentRegistrations,
  extensionRegistration,
  figureResources,
  registerClassExtras,
  resourceStepOverride,
  unpackExtension,
} from "./extras-lua.mjs";
import { luaString, luaValue } from "./lua-text.mjs";
import { abilityLayoutFields } from "./ability-layout.mjs";
import { withFheModifierNames } from "./modifier-names.mjs";

const X_LEVEL_NAME = "X";
const FIGURE_HEALTH_TEXT_COLOR = "#FFFFFFFF";
const FIGURE_FRAME_OFFSET = 320;
const ENVELOPE_ON_TABLE_HEIGHT = 0.65;
const ICON_PLACEHOLDER = "__ICON__";

function template(name) {
  return fs.readFileSync(path.join(TEMPLATES_DIRECTORY, name), "utf8");
}

export function bundled(templateName, rootBody) {
  const root = ['__bundle_register("__root", function(require, _LOADED, __bundle_register, __bundle_modules)', rootBody, "end)", ""];
  return template(`${templateName}.head.lua`) + root.join("\n") + template(`${templateName}.tail.lua`);
}

function abilityLevel(level) {
  return level === X_CARD_LEVEL ? luaString(X_LEVEL_NAME) : String(level);
}

function abilityEntry(card) {
  return `    [${luaString(card.name)}] = { level = ${abilityLevel(card.level)}, initiative = ${card.initiative}${abilityLayoutFields(card.layout)} },`;
}

function registerClassCall(klass) {
  return [
    `  ClassApi.registerClass(${luaString(klass.name)}, {`,
    "    boxGuid = self.getGUID(),",
    `    hp = ClassApi.HpProgression.${klass.hp},`,
    `    tracker = { image = ${luaString(klass.urls.tracker)} },`,
    ...registerClassExtras(klass.extras),
    withFheModifierNames(klass.perksTable).trimEnd(),
    "    abilities = {",
    ...klass.abilityCards.map(abilityEntry),
    "    },",
    "  })",
  ];
}

export function classIconName(klass) {
  return `${klass.name}_Icon`;
}

function registerGlobalIcon(klass) {
  return [
    "local function registerGlobalIcon()",
    "  local assets = Global.UI.getCustomAssets()",
    "  for _, asset in ipairs(assets) do",
    `    if asset.name == ${luaString(classIconName(klass))} then return end`,
    "  end",
    `  table.insert(assets, { name = ${luaString(classIconName(klass))}, url = ${luaString(klass.urls.icon)} })`,
    "  Global.UI.setCustomAssets(assets)",
    "end",
  ];
}

function envelopeOnLoad(klass) {
  return [
    "function onLoad()",
    "  registerGlobalIcon()",
    `  if self.getPosition().y > ${ENVELOPE_ON_TABLE_HEIGHT} then`,
    ...registerClassCall(klass),
    ...contentRegistrations(klass.extras),
    ...cardSummonRegistrations(klass.cardSummons),
    ...extensionRegistration(klass.extras),
    "  end",
    "end",
  ];
}

export function envelopeScript(klass) {
  const rootLines = [
    'local ClassApi = require("api.ClassApi")',
    "",
    ...registerGlobalIcon(klass),
    "",
    ...unpackExtension(klass.name, klass.extras),
    ...envelopeOnLoad(klass),
  ];
  return bundled("envelope", rootLines.join("\n"));
}

function iconXml(templateName, klass) {
  return template(templateName).replaceAll(ICON_PLACEHOLDER, classIconName(klass));
}

export function envelopeXml(klass) {
  return iconXml("envelope.xml", klass);
}

export function boxXml(klass) {
  return iconXml("box.xml", klass);
}

function figureInfo(klass) {
  return [
    "info = {",
    `  hpColour = ${luaString(klass.color)},`,
    `  hpTextColour = ${luaString(FIGURE_HEALTH_TEXT_COLOR)},`,
    `  startingHealth = ${klass.startingHealth},`,
    ...figureResources(klass.name, klass.extras.resources, klass.barColor),
    "}",
  ];
}

export function figureScript(klass) {
  const rootLines = [
    ...figureInfo(klass),
    "",
    `FrameOffset = ${FIGURE_FRAME_OFFSET}`,
    "",
    'require("Figures.CharacterMini")',
    ...resourceStepOverride(klass.extras.resources),
  ];
  return bundled("figure", rootLines.join("\n"));
}

const SUMMON_HEALTH_TEXT_COLOR = "#FFFFFF";
const SUMMON_FRAME_OFFSET = 210;
const FIRST_LEVEL = 1;

export function summonScript(summon, healthColor) {
  const stats = { health: summon.health.base + summon.health.perLevel * FIRST_LEVEL, attack: summon.attack, movement: summon.movement };
  const rootLines = [
    `stats = ${luaValue(stats)}`,
    `info = ${luaValue({ hpColor: healthColor, hpTextColor: SUMMON_HEALTH_TEXT_COLOR })}`,
    `FrameOffset = ${SUMMON_FRAME_OFFSET}`,
    'require("Figures.Summon")',
  ];
  return bundled("summon", rootLines.join("\n"));
}

const CONTENT_METADATA = { version: "1.0.0", author: "haven-custom-content" };

export function contentBoxScript() {
  return `function getMetadata()\n  return ${luaValue(CONTENT_METADATA)}\nend\n`;
}

export function summonXml() {
  return template("summon.xml");
}

export function faceDownDeckScript() {
  return template("face-down-deck.lua");
}

export function summonIconRegistration() {
  return template("summon-card-icons.lua");
}

export function boxScript() {
  return template("box.lua");
}

export function figureXml() {
  return template("figure.xml");
}
