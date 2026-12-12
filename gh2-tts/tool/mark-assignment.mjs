import { readingOrder } from "./card-pixels.mjs";

const SHAPE_WEIGHT = 0.6;
const POOL_SIZE = 12;
const MINIMUM_GLYPH_TO_LEFT = 12;
const ROW_TOLERANCE = 14;
const SHAPE_FAMILIES = { "diamond-plus": "diamond" };
const HEX = "hex";
const SUMMON_STAT = /^summon-/;

function shapeFit(expected, dot) {
  if (SUMMON_STAT.test(expected.type)) return 1;
  const best = Math.max(...Object.values(dot.shapes));
  return best > 0 ? Math.max(0, dot.shapes[SHAPE_FAMILIES[expected.shape] ?? expected.shape]) / best : 0;
}

function hexShare(dot) {
  return dot.shapes.hex / Math.max(...Object.values(dot.shapes));
}

function isAllowed(expected, dot) {
  return expected.shape === HEX || dot.glyphToLeft >= MINIMUM_GLYPH_TO_LEFT;
}

function value(expected, dot, strongest) {
  return dot.strength / strongest + SHAPE_WEIGHT * shapeFit(expected, dot);
}

function bestChoice(expected, pool, strongest, taken = new Set(), index = 0) {
  if (index === expected.length) return { total: 0, picks: [] };
  const skipped = bestChoice(expected, pool, strongest, taken, index + 1);
  let best = { total: skipped.total, picks: [null, ...skipped.picks] };
  for (const dot of pool.filter((candidate) => !taken.has(candidate) && isAllowed(expected[index], candidate))) {
    const rest = bestChoice(expected, pool, strongest, new Set([...taken, dot]), index + 1);
    const total = value(expected[index], dot, strongest) + rest.total;
    if (total > best.total) best = { total, picks: [dot, ...rest.picks] };
  }
  return best;
}

function hexDots(chosen, count) {
  return chosen.toSorted((first, second) => hexShare(second) - hexShare(first)).slice(0, count).sort(readingOrder(ROW_TOLERANCE));
}

function ordered(expected, picks) {
  const placedIndexes = expected.flatMap((_, index) => (picks[index] ? [index] : []));
  const hexIndexes = placedIndexes.filter((index) => expected[index].shape === HEX);
  const hexes = hexDots(picks.filter(Boolean), hexIndexes.length);
  const others = picks.filter((dot) => dot && !hexes.includes(dot)).sort(readingOrder(ROW_TOLERANCE));
  const placed = expected.map(() => null);
  placedIndexes.forEach((index) => (placed[index] = expected[index].shape === HEX ? hexes[hexIndexes.indexOf(index)] : others.shift()));
  return placed;
}

export function assignMarks(expected, dots) {
  if (!expected.length) return [];
  const pool = dots.slice(0, POOL_SIZE);
  const strongest = pool[0]?.strength ?? 1;
  const { picks } = bestChoice(expected, pool, strongest);
  const placed = ordered(expected, picks);
  return expected.map((mark, index) => ({ ...mark, dot: placed[index] })).filter((mark) => mark.dot);
}
