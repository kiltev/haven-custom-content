const MARKUP_TOKEN = /%((?:game|data)\.[^%]+)%/g;
const ITALIC = /<i>(.*?)<\/i>/g;
const LINE_BREAK = /<br\s*\/?>/g;
const REPEATED_SPACE = / {2,}/g;
const ITEM_RECOVERY = /%recover%(?=[^.,]*\bitems?\b)/g;

const ACTION_GLYPHS = { fly: "flying" };
const ITEM_SLOTS = { body: "equip-body", head: "equip-head", legs: "equip-legs", onehand: "equip-hand", twohand: "equip-two-hand", small: "equip-small-item" };
const CUSTOM_ACTION_WORDS = {
  "gh2e-bear-summon": "Bear",
  "gh2e-command": "Command",
  "gh2e-doom": "Doom",
  "gh2e-prescription": "Prescription",
  "gh2e-song": "Song",
  "gh2e-supplies": "supplies",
  "gh2e-tear": "Tear",
  "mp-resolve": "Resolve",
  "mp-rift": "rift",
  section: "section",
};
const PERK_PREAMBLES = {
  ignoreScenario: "Ignore scenario effects",
  ignoreNegativeScenario: "Ignore negative scenario effects",
  ignoreNegativeItemFh: "Ignore item %item-minus-1% effects",
};
const CONDITION_WORDS = { plague: "Plague" };
const ATTACK_MODIFIER_GLYPHS = { double: "amd-double", null: "amd-null" };

function glyph(name) {
  return `%${name}%`;
}

function valued(name, value) {
  return value === undefined ? glyph(name) : `${glyph(name)} ${value}`;
}

function signed(name, value) {
  return `+${value} ${glyph(name)}`;
}

function elementPair(pair) {
  return glyph(pair.replace("|", "/"));
}

function actionToken(path, value) {
  const [action, modifier] = path;
  const name = ACTION_GLYPHS[action] ?? action;
  if (modifier === "valueSign") return signed(name, value);
  return valued(name, value);
}

function damageToken(value) {
  return value === undefined ? "damage" : `${value} damage`;
}

function cardToken(path, value) {
  const [card] = path;
  if (card === "experience") return value === undefined ? glyph("xp") : glyph(`xp${value}`);
  return glyph(card);
}

function elementToken(path, value) {
  if (path[0] === "consume") return `${glyph(path[1])}${glyph("consume")}`;
  return glyph(path[0] ?? value);
}

function halfElementToken(path, value) {
  const pair = elementPair(value);
  return path[0] === "consume" ? `${pair}${glyph("consume")}` : pair;
}

export function attackModifierGlyph(type) {
  if (ATTACK_MODIFIER_GLYPHS[type]) return glyph(ATTACK_MODIFIER_GLYPHS[type]);
  return glyph(`amd-${type.replace(/^(plus|minus)/, "$1-")}`);
}

const GAME_TOKENS = {
  action: (path, value) => (path[0] === "damage" ? damageToken(value) : actionToken(path, value)),
  damage: (_path, value) => damageToken(value),
  card: (path, value) => cardToken(path, value),
  condition: (path) => CONDITION_WORDS[path[0]] ?? glyph(path[0]),
  element: (path, value) => elementToken(path, value),
  elementHalf: (path, value) => halfElementToken(path, value),
  itemSlot: (_path, value) => glyph(ITEM_SLOTS[value]),
  attackmodifier: (path) => attackModifierGlyph(path[0]),
  characterIcon: (path, _value, context) => context.characterNames[path[0]],
  custom: (path) => PERK_PREAMBLES[path[1]],
};

function gameToken(path, value, context) {
  const [kind, ...rest] = path;
  return GAME_TOKENS[kind]?.(rest, value, context);
}

function dataToken(path, context) {
  if (path[0] === "action") return CUSTOM_ACTION_WORDS[path[2]];
  return ghsText(context.label(path.slice(1)), context);
}

function token(reference, context) {
  const [address, value] = reference.split(":");
  const [root, ...path] = address.split(".");
  const converted = root === "game" ? gameToken(path, value, context) : dataToken(path, context);
  if (converted === undefined) throw new Error(`No DSL form for %${reference}%`);
  return converted;
}

export function ghsText(text, context) {
  return text
    .replace(MARKUP_TOKEN, (_whole, reference) => token(reference, context))
    .replace(ITALIC, "%i%$1%ie%")
    .replace(LINE_BREAK, " ")
    .replace(REPEATED_SPACE, " ")
    .replace(ITEM_RECOVERY, "%refresh%")
    .trim();
}
