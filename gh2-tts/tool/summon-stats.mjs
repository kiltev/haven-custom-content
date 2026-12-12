const MARKUP_TOKEN = /%((?:game|data)\.[^%]+)%/g;
const LINE_BREAK = /<br\s*\/?>/g;
const REPEATED_SPACE = / {2,}/g;
const CONDITION_TOKEN = /^%game\.condition\.([a-z]+)%$/;
const NUMBER = /^-?\d+$/;
const PATH_FILLER = new Set(["game", "data", "action", "custom", "condition", "element", "valueSign"]);
const VALUE_SIGN = "valueSign";
const FLYING = "Fly";
const NO_ATTACK = 0;
const AREA_NOTE = "Area attack";
const ELEMENT_PATH = "element";
const WILD_ELEMENT = "Wild";
const ANY_ELEMENT = "Any";
const FHE_ICONS = new Set([
  "Advantage", "Attack", "Bane", "Bless", "Brittle", "Curse", "Damage", "Disarm", "Fly", "Heal", "Immobilize", "Impair",
  "Invisible", "Jump", "Loot", "Move", "Muddle", "Pierce", "Poison", "Pull", "Push", "Range", "Regenerate", "Retaliate",
  "Shield", "Strengthen", "Stun", "Target", "Teleport", "Ward", "Wound",
]);

function capitalized(word) {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

function statValue(value) {
  const text = String(value).trim();
  return NUMBER.test(text) ? Number(text) : text;
}

function tokenWord(path) {
  const meaningful = path.split(".").filter((part) => !PATH_FILLER.has(part));
  return capitalized(meaningful.at(-1) ?? "");
}

function iconMarkup(word) {
  return FHE_ICONS.has(word) ? `{e.${word}}` : word;
}

function elementMarkup(word) {
  return `{e.Generate ${word === WILD_ELEMENT ? ANY_ELEMENT : word}}`;
}

function tokenIcon(path) {
  const word = tokenWord(path);
  return path.split(".").includes(ELEMENT_PATH) ? elementMarkup(word) : iconMarkup(word);
}

function signedValue(value) {
  return Number(value) < 0 ? value : `+${value}`;
}

function tokenText(token, labelAt) {
  const [path, value] = token.split(":");
  if (path.startsWith("data.custom.")) return effectText(labelAt(path.split(".").slice(2)), labelAt);
  const word = tokenIcon(path);
  if (value === undefined || value === "") return word;
  return path.endsWith(VALUE_SIGN) ? `${signedValue(value)} ${word}` : `${word} ${value}`;
}

export function effectText(markup, labelAt) {
  return markup
    .replace(MARKUP_TOKEN, (_, token) => tokenText(token, labelAt))
    .replace(LINE_BREAK, " ")
    .replace(REPEATED_SPACE, " ")
    .trim();
}

function baseAttack(attack) {
  if (attack === undefined) return NO_ATTACK;
  const condition = CONDITION_TOKEN.exec(String(attack));
  return condition ? { value: NO_ATTACK, effects: [capitalized(condition[1])] } : statValue(attack);
}

function attackTable(stats) {
  if (typeof stats.attack !== "object") stats.attack = { value: stats.attack, effects: [] };
  return stats.attack;
}

const ACTION_EFFECTS = {
  pierce: (stats, action) => (attackTable(stats).pierce = statValue(action.value)),
  condition: (stats, action) => attackTable(stats).effects.push(capitalized(action.value)),
  shield: (stats, action) => (stats.shield = statValue(action.value)),
  retaliate: (stats, action) => (stats.retaliate = statValue(action.value)),
  fly: (stats) => (stats.movementType = FLYING),
  area: (stats, _action, notes) => notes.push(AREA_NOTE),
};

function noteOf(action, labelAt) {
  const text = typeof action.value === "string" ? effectText(action.value, labelAt) : "";
  const parts = [text, ...(action.subActions ?? []).map((sub) => `${tokenIcon(sub.type)} ${sub.value ?? ""}`.trim())];
  return parts.filter(Boolean).join(" ");
}

function applyAction(stats, action, notes, labelAt) {
  const effect = ACTION_EFFECTS[action.type];
  if (effect) effect(stats, action, notes);
  else notes.push(noteOf(action, labelAt));
  if (effect) for (const sub of action.subActions ?? []) applyAction(stats, sub, notes, labelAt);
}

function baseStats(summon) {
  const stats = { health: statValue(summon.health), attack: baseAttack(summon.attack), movement: statValue(summon.movement ?? NO_ATTACK) };
  if (summon.range !== undefined) stats.range = statValue(summon.range);
  return stats;
}

export function summonStats(summon, labelAt) {
  const stats = baseStats(summon);
  const notes = [];
  for (const action of [summon.action, summon.additionalAction].filter(Boolean)) applyAction(stats, action, notes, labelAt);
  if (notes.length) stats.effect = notes.join(" ");
  return stats;
}
