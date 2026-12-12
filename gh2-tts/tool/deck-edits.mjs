const ACTIVE_AREA_CARD = /^( *)- custom: "(Add this card to your active area[^"]*)"$/gm;
const ROUND_CARD = /^( *)- custom: "([^"]*\bthis round\b[^"]*)"$/gm;
const ALTERNATIVE_ACTIONS = /^( *)- custom: "([^"]*)"\n\1- ([a-z-]+): (\S+)\n\1 {2}sub:\n\1 {4}- custom: "or"\n\1- ([a-z-]+): (\S+)$/gm;
const TOP_LEVEL_BLOCK_START = /\n(?=- )/;
const BODY_BLOCK = /^ {2}- ([a-z0-9-]+):\s*(.*)$/;
const SUB_TEXT = /^ {6}- custom: "(.*)"$/;
const NESTED_LINE = /^ {3}/;
const QUOTED = /^"(.*)"$/;
const SPACE_BEFORE_PUNCTUATION = / ([,.;:])/g;
const TEXT_BLOCK = "custom";

function withDurationIcon(duration) {
  return (_line, indent, text) =>
    [`${indent}- group:`, `${indent}  - custom: "${text}"`, `${indent}  - custom: "%${duration}%"`, `${indent}  flexDirection: column`].join("\n");
}

function oneLineAlternatives(_block, indent, lead, firstAction, firstValue, secondAction, secondValue) {
  return `${indent}- custom: "${lead} %${firstAction}% ${firstValue} or %${secondAction}% ${secondValue}"`;
}

export function markActiveAreaCardsPersistent(cardsRegion) {
  return cardsRegion.replace(ACTIVE_AREA_CARD, withDurationIcon("persistent"));
}

export function markRoundCards(cardsRegion) {
  return cardsRegion.replace(ROUND_CARD, withDurationIcon("round"));
}

export function joinAlternativeActions(cardsRegion) {
  return cardsRegion.replace(ALTERNATIVE_ACTIONS, oneLineAlternatives);
}

function isBodyLine(line) {
  return BODY_BLOCK.test(line) || NESTED_LINE.test(line);
}

function isDrawnBlock(line) {
  const block = BODY_BLOCK.exec(line);
  return block !== null && block[1] !== TEXT_BLOCK;
}

function spokenBodyBlock([, name, value]) {
  if (name === TEXT_BLOCK) return value.replace(QUOTED, "$1");
  return value ? `%${name}% ${value}` : `%${name}%`;
}

function spokenLine(line) {
  const block = BODY_BLOCK.exec(line);
  if (block) return spokenBodyBlock(block);
  return SUB_TEXT.exec(line)?.[1] ?? null;
}

function flattenedReminder(reminder) {
  const lines = reminder.split("\n");
  if (!lines.some(isDrawnBlock)) return reminder;
  const text = lines.map(spokenLine).filter(Boolean).join(" ").replace(SPACE_BEFORE_PUNCTUATION, "$1");
  return [...lines.filter((line) => !isBodyLine(line)), `  - custom: "${text}"`].join("\n");
}

export function flattenDrawnReminders(remindersRegion) {
  return remindersRegion.split(TOP_LEVEL_BLOCK_START).map(flattenedReminder).join("\n");
}

export function editDerivedDeck(matData) {
  const { cards, reminders } = matData.deck;
  const edited = joinAlternativeActions(markRoundCards(markActiveAreaCardsPersistent(cards)));
  const deck = { ...matData.deck, cards: edited, reminders: flattenDrawnReminders(reminders) };
  return { ...matData, deck };
}
