import { fetchJson, fetchOptionalJson, titleCase } from "./catalog.mjs";
import { GAMES, GHS_DATA, GHS_SUMMON_THUMBNAIL_SOURCE } from "./config.mjs";
import { fetchLabels, labelAt, labelText } from "./ghs-labels.mjs";
import { summonStats } from "./summon-stats.mjs";

const THUMBNAIL_EDITION = /^[a-z0-9]+-/;
const NAME_NOISE = /[^a-z0-9]/g;
const NAME_MARKUP = /%[^%]+%/g;
const SUMMON_ACTION = "summon";
const SIDES = { actions: "top", bottomActions: "bottom" };

function characterFile(spec) {
  return spec.thumbnail.replace(THUMBNAIL_EDITION, "");
}

function plainName(name) {
  return name.toLowerCase().replace(NAME_NOISE, "");
}

async function ghsSources(spec) {
  const ghs = GAMES[spec.game].ghs;
  const base = `${GHS_DATA}/${ghs.edition}/character`;
  const [character, deck, labels] = await Promise.all([
    fetchJson(`${base}/${characterFile(spec)}.json`),
    fetchOptionalJson(`${base}/deck/${characterFile(spec)}.json`),
    fetchLabels(ghs),
  ]);
  return { edition: ghs.edition, character, deck, labels };
}

function hasSummon(actions) {
  return (actions ?? []).some((action) => action.type === SUMMON_ACTION || hasSummon(action.subActions));
}

function deckPlacement(deck, cardId) {
  const ability = deck?.abilities.find((entry) => Number(entry.cardId) === Number(cardId));
  const side = ability && Object.keys(SIDES).find((key) => hasSummon(ability[key]));
  return side ? { card: ability.name, side: SIDES[side] } : null;
}

function placementOf(summon, sources, summonCards) {
  const placement = summonCards[summon.name] ?? (summon.cardId && deckPlacement(sources.deck, summon.cardId));
  if (!placement) throw new Error(`No ability card for summon ${summon.name}`);
  return placement;
}

function abilityCardNamed(abilityCards, cardName) {
  const card = abilityCards.find((entry) => plainName(entry.name) === plainName(cardName));
  if (!card) throw new Error(`No ability card named ${cardName}`);
  return card.name;
}

function displayName(summon, labels) {
  const label = labelText(labels.summon?.[summon.name]) ?? titleCase(summon.name.replaceAll("-", " "));
  return label.replace(NAME_MARKUP, "").trim();
}

function thumbnailUrl(summon, edition) {
  return summon.thumbnail ? `${GHS_SUMMON_THUMBNAIL_SOURCE}/${edition}-${summon.name}.webp` : null;
}

function cardSummon(summon, sources, context) {
  const placement = placementOf(summon, sources, context.summonCards);
  return {
    slug: summon.name,
    name: displayName(summon, sources.labels),
    cardName: abilityCardNamed(context.abilityCards, placement.card),
    side: placement.side,
    stats: { ...summonStats(summon, (keys) => labelAt(sources.labels, keys)), ...context.statOverrides[summon.name] },
    thumbnailUrl: thumbnailUrl(summon, sources.edition),
    portraitUrl: context.portraits[summon.name] ?? null,
  };
}

export async function fetchCardSummons(spec, extras, abilityCards) {
  const sources = await ghsSources(spec);
  const summons = (sources.character.availableSummons ?? []).filter((summon) => !summon.special);
  const context = { summonCards: extras.summonCards, statOverrides: extras.summonStatOverrides, portraits: extras.summonPortraits, abilityCards };
  return summons.map((summon) => cardSummon(summon, sources, context));
}
