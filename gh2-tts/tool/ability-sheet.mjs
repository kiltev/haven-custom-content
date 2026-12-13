import sharp from "sharp";
import { fetchBuffer } from "./catalog.mjs";

const SHEET_COLUMNS = 10;
const CARD_SIZE = { width: 750, height: 1050 };
const JPEG_QUALITY = 88;
const SHEET_BACKGROUND = "#000000";

export function abilitySheetGrid(cardCount) {
  return { columns: SHEET_COLUMNS, rows: Math.ceil(cardCount / SHEET_COLUMNS) };
}

export function withSheetIndexes(abilityCards) {
  return abilityCards.map((card, sheetIndex) => ({ ...card, sheetIndex }));
}

async function sheetTile(card, sheetIndex) {
  const image = await sharp(await fetchBuffer(card.imageUrl)).resize(CARD_SIZE.width, CARD_SIZE.height, { fit: "fill" }).png().toBuffer();
  const left = (sheetIndex % SHEET_COLUMNS) * CARD_SIZE.width;
  const top = Math.floor(sheetIndex / SHEET_COLUMNS) * CARD_SIZE.height;
  return { input: image, left, top };
}

export async function abilitySheetImage(abilityCards) {
  const { columns, rows } = abilitySheetGrid(abilityCards.length);
  const canvas = { width: columns * CARD_SIZE.width, height: rows * CARD_SIZE.height, channels: 3, background: SHEET_BACKGROUND };
  const tiles = await Promise.all(abilityCards.map(sheetTile));
  return sharp({ create: canvas }).composite(tiles).jpeg({ quality: JPEG_QUALITY }).toBuffer();
}
