import { attackModifierGlyph, ghsText } from "./ghs-text.mjs";

const COUNT_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const INLINE_EFFECTS = new Set(["condition", "element", "elementHalf", "push", "pull", "pierce"]);
const TARGET_WORDS = { self: "self", allyShort: "ally" };
const ROLLING = "%rolling%";
const SHUFFLE = "%shuffle%";
const NEUTRAL_MODIFIER = "plus0";
const NULL_MODIFIER = "null";
const CLAUSE_SEPARATOR = ", ";
const FINAL_SEPARATOR = " and ";

function glyph(name) {
  return `%${name}%`;
}

function counted(count, text) {
  return `${COUNT_WORDS[count]} ${text} ${count === 1 ? "card" : "cards"}`;
}

function listed(items) {
  if (items.length < 2) return items.join("");
  return `${items.slice(0, -1).join(CLAUSE_SEPARATOR)}${FINAL_SEPARATOR}${items.at(-1)}`;
}

function targetText(effect, context) {
  return TARGET_WORDS[effect.value] ?? ghsText(String(effect.value), context);
}

function effectText(effect, context) {
  if (effect.type === "specialTarget" || effect.type === "target") return targetText(effect, context);
  if (effect.type === "custom") return ghsText(effect.value, context);
  if (effect.type === "or") return effect.effects.map((choice) => effectText(choice, context)).join(" or ");
  if (effect.type === "element" || effect.type === "condition") return glyph(effect.value);
  if (effect.type === "elementHalf") return glyph(effect.value.replace("|", "/"));
  return `${glyph(effect.type)} ${effect.value}`;
}

function proseText(effect, context) {
  const head = effectText(effect, context);
  const details = (effect.effects ?? []).map((detail) => effectText(detail, context));
  if (details.length === 0 || effect.type === "or") return head;
  return effect.type === "condition" ? `${head} ${details.join(" ")}` : `${head}, ${details.join(CLAUSE_SEPARATOR)}`;
}

function isInline(effect) {
  return INLINE_EFFECTS.has(effect.type) && !effect.effects?.length;
}

function showsValue(modifier) {
  return !(modifier.type === NEUTRAL_MODIFIER && modifier.rolling && modifier.effects?.length);
}

function showsShuffle(modifier) {
  return modifier.shuffle && modifier.type !== NULL_MODIFIER;
}

function cardText(modifier, context) {
  const effects = modifier.effects ?? [];
  const prose = effects.filter((effect) => !isInline(effect)).map((effect) => proseText(effect, context));
  return [
    showsValue(modifier) ? attackModifierGlyph(modifier.type) : "",
    ...effects.filter(isInline).map((effect) => effectText(effect, context)),
    prose.length ? `"${prose.join(CLAUSE_SEPARATOR)}"` : "",
    modifier.rolling ? ROLLING : "",
    showsShuffle(modifier) ? SHUFFLE : "",
  ].filter(Boolean).join(" ");
}

function cardClauses(cards, context) {
  return listed(cards.map((card) => counted(card.count, cardText(card.attackModifier, context))));
}

function cardSentence(perk, context) {
  const removedCount = perk.replaceCount ?? 1;
  if (perk.monsterDeck) return `Monsters add ${cardClauses(perk.cards, context)} to their attack modifier deck`;
  if (perk.type === "add") return `Add ${cardClauses(perk.cards, context)}`;
  if (perk.type === "remove") return `Remove ${cardClauses(perk.cards, context)}`;
  const removed = cardClauses(perk.cards.slice(0, removedCount), context);
  return `Replace ${removed} with ${cardClauses(perk.cards.slice(removedCount), context)}`;
}

function perkSentence(perk, context) {
  if (perk.type === "custom") return ghsText(perk.custom, context);
  const sentence = cardSentence(perk, context);
  if (!perk.custom) return sentence;
  return `${ghsText(perk.custom, context)} and ${sentence.charAt(0).toLowerCase()}${sentence.slice(1)}`;
}

function boxesLine(perk) {
  if (perk.count < 2) return [];
  return [`  ${perk.combined ? "linked" : "checks"}: ${perk.count}`];
}

export function perkLines(perks, context) {
  return perks.flatMap((perk) => [`- perk: ${perkSentence(perk, context)}`, ...boxesLine(perk)]);
}

export function masteryLines(masteries, context) {
  return masteries.map((mastery) => `- mastery: ${ghsText(mastery, context)}`);
}
