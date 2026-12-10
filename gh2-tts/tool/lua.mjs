import fs from "node:fs";
import path from "node:path";
import { TEMPLATES_DIRECTORY, X_CARD_LEVEL } from "./config.mjs";

const X_LEVEL_NAME = "X";
const FIGURE_HEALTH_TEXT_COLOR = "#FFFFFFFF";
const FIGURE_FRAME_OFFSET = 320;
const ENVELOPE_ON_TABLE_HEIGHT = 0.65;
const ICON_PLACEHOLDER = "__ICON__";

function template(name) {
  return fs.readFileSync(path.join(TEMPLATES_DIRECTORY, name), "utf8");
}

function bundled(templateName, rootBody) {
  const root = ['__bundle_register("__root", function(require, _LOADED, __bundle_register, __bundle_modules)', rootBody, "end)", ""];
  return template(`${templateName}.head.lua`) + root.join("\n") + template(`${templateName}.tail.lua`);
}

function luaString(text) {
  return JSON.stringify(text);
}

function abilityLevel(level) {
  return level === X_CARD_LEVEL ? luaString(X_LEVEL_NAME) : String(level);
}

function abilityEntry(card) {
  return `    [${luaString(card.name)}] = { level = ${abilityLevel(card.level)}, initiative = ${card.initiative}, enhancements = {} },`;
}

function registerClassCall(klass) {
  return [
    `  ClassApi.registerClass(${luaString(klass.name)}, {`,
    "    boxGuid = self.getGUID(),",
    `    hp = ClassApi.HpProgression.${klass.hp},`,
    `    tracker = { image = ${luaString(klass.urls.tracker)} },`,
    klass.perksTable.trimEnd(),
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
    "  end",
    "end",
  ];
}

export function envelopeScript(klass) {
  const rootLines = ['local ClassApi = require("api.ClassApi")', "", ...registerGlobalIcon(klass), "", ...envelopeOnLoad(klass)];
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

function figureInfo(startingHealth, healthColor) {
  return [
    "info = {",
    `  hpColour = ${luaString(healthColor)},`,
    `  hpTextColour = ${luaString(FIGURE_HEALTH_TEXT_COLOR)},`,
    `  startingHealth = ${startingHealth},`,
    "}",
  ];
}

export function figureScript(startingHealth, healthColor) {
  const rootLines = [
    ...figureInfo(startingHealth, healthColor),
    "",
    `FrameOffset = ${FIGURE_FRAME_OFFSET}`,
    "",
    'require("Figures.CharacterMini")',
  ];
  return bundled("figure", rootLines.join("\n"));
}

export function boxScript() {
  return template("box.lua");
}

export function figureXml() {
  return template("figure.xml");
}
