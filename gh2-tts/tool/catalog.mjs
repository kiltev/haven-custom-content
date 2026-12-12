import { CARD_BROWSER_CHARACTER_DATA, CARD_BROWSER_IMAGES, CARD_BROWSER_SITE, CLASS_ICON_SOURCE, GAMES } from "./config.mjs";

const NEXT_DATA_PATTERN = /<script id="__NEXT_DATA__" type="application\/json">(.*?)<\/script>/s;
const NOT_FOUND = 404;
const MINOR_WORDS = new Set(["a", "an", "and", "as", "at", "by", "for", "from", "in", "of", "on", "or", "the", "to", "with"]);

async function fetchText(url) {
  const response = await fetch(url, { headers: { "User-Agent": "gh2-tts-builder" } });
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response.text();
}

export async function fetchBuffer(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

function capitalized(word) {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

export function titleCase(name) {
  return name
    .split(" ")
    .map((word, position) => (position > 0 && MINOR_WORDS.has(word) ? word : capitalized(word)))
    .join(" ");
}

function abilityCardOf(entry) {
  return {
    name: titleCase(entry.name),
    initiative: entry.initiative,
    level: entry.level,
    imageUrl: `${CARD_BROWSER_IMAGES}/${entry.image}`,
  };
}

export async function fetchAbilityCards(game, classId) {
  const page = await fetchText(`${CARD_BROWSER_SITE}/${game}/characters/${classId}`);
  const nextData = JSON.parse(NEXT_DATA_PATTERN.exec(page)[1]);
  const cards = nextData.props.pageProps.searchResults.abilityCards.map(abilityCardOf);
  return cards.filter((card) => card.imageUrl !== officialAbilityBackUrl(game, classId));
}

export async function fetchJson(url) {
  return JSON.parse(await fetchText(url));
}

export async function fetchOptionalJson(url) {
  const response = await fetch(url);
  if (response.status === NOT_FOUND) return null;
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response.json();
}

export function fetchCharacterRecords(game) {
  return fetchJson(`${CARD_BROWSER_CHARACTER_DATA}/${GAMES[game].characterData}`);
}

export async function fetchCharacterRecord(game, classId) {
  return (await fetchCharacterRecords(game)).find((record) => record.id === classId);
}

const MAT_FILE_SUFFIXES = ["", "-bad"];

function matImageUrl(game, characterName, suffix) {
  const { imageFolder, matPrefix } = GAMES[game];
  const fileName = `${matPrefix}-${characterName.toLowerCase().replaceAll(" ", "")}${suffix}.jpeg`;
  return `${CARD_BROWSER_IMAGES}/character-mats/${imageFolder}/${fileName}`;
}

async function isPublished(url) {
  return (await fetch(url, { method: "HEAD" })).ok;
}

export async function publishedMatUrl(game, characterName) {
  for (const suffix of MAT_FILE_SUFFIXES) {
    const url = matImageUrl(game, characterName, suffix);
    if (await isPublished(url)) return url;
  }
  return null;
}

export function classIconSourceUrl(iconName) {
  return `${CLASS_ICON_SOURCE}/${iconName}.svg`;
}

export function officialAbilityBackUrl(game, classId) {
  return `${CARD_BROWSER_IMAGES}/character-ability-cards/${GAMES[game].imageFolder}/${classId}/${classId.toLowerCase()}-back.jpeg`;
}
