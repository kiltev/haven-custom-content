import { bundled, summonIconRegistration } from "./lua.mjs";
import { luaString, luaValue } from "./lua-text.mjs";
import { cardPosition } from "./snap-points.mjs";

const SUMMON_HEX = { top: [0.17, 0.26], bottom: [0.17, 0.75] };
const BUTTON_HEIGHT = 0.05;
const SUMMON_HEALTH_TEXT_COLOR = "#FFFFFF";
const STANDEE_FRAME_OFFSET = 320;
const EFFECT_CHARACTERS_PER_LINE = 30;
const VISIBLE_EFFECT_LINES = 2;
const EFFECT_LINE_RISE = 15;
const ICON_TOKEN = /\{e\.[^}]+\}/g;
const ICON_CHARACTERS = "xx";

function buttonPosition(side) {
  const [across, down] = cardPosition(SUMMON_HEX[side]);
  return [-across, BUTTON_HEIGHT, down];
}

function forSummonCall(summon) {
  return `SummonCard.forSummon(${luaString(summon.name)}, ${luaValue(buttonPosition(summon.side))})`;
}

function summonIcons(summons) {
  return `local summonIcons = ${luaValue(Object.fromEntries(summons.map((summon) => [summon.name, summon.iconUrl])))}`;
}

export function summonCardScript(summons) {
  const rootLines = ['local SummonCard = require("Component.SummonCard")', ...summons.map(forSummonCall), summonIcons(summons), summonIconRegistration()];
  return bundled("summon-card", rootLines.join("\n"));
}

function effectLines(effect) {
  const visible = (effect ?? "").replace(ICON_TOKEN, ICON_CHARACTERS);
  return Math.ceil(visible.length / EFFECT_CHARACTERS_PER_LINE);
}

function frameOffset(stats) {
  const hiddenLines = Math.max(0, effectLines(stats.effect) - VISIBLE_EFFECT_LINES);
  return STANDEE_FRAME_OFFSET + hiddenLines * EFFECT_LINE_RISE;
}

export function cardSummonFigureScript(summon, healthColor) {
  const rootLines = [
    `stats = ${luaValue(summon.stats)}`,
    `info = ${luaValue({ hpColor: healthColor, hpTextColor: SUMMON_HEALTH_TEXT_COLOR })}`,
    `FrameOffset = ${frameOffset(summon.stats)}`,
    'require("Figures.Summon")',
  ];
  return bundled("summon", rootLines.join("\n"));
}
