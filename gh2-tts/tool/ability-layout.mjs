import { luaValue } from "./lua-text.mjs";
import { cardPosition, cardSnapPoints } from "./snap-points.mjs";

const MIDDLE = 0.5;
const NO_LAYOUT = { slots: [], top: [], bottom: [] };
const SIDES = { top: (position) => position[1] < MIDDLE, bottom: (position) => position[1] >= MIDDLE };

function withoutPosition({ position, ...rest }) {
  return rest;
}

function sideSlots(slots, isOnSide) {
  return slots.map((slot) => (isOnSide(slot.position) ? withoutPosition(slot) : {}));
}

function sideMarks(marks) {
  return marks.map(({ position, ...mark }) => ({ ...mark, position: cardPosition(position) }));
}

function sideTable(layout, side) {
  const table = {};
  if (layout[side]?.length) table.marks = sideMarks(layout[side]);
  if (layout.slots.some((slot) => SIDES[side](slot.position))) table.slots = sideSlots(layout.slots, SIDES[side]);
  return Object.keys(table).length ? table : null;
}

export function abilityLayoutFields(layout = NO_LAYOUT) {
  return Object.keys(SIDES)
    .map((side) => [side, sideTable(layout, side)])
    .filter(([, table]) => table)
    .map(([side, table]) => `, ${side} = ${luaValue(table)}`)
    .join("");
}

export function abilitySnapPoints(layout = NO_LAYOUT) {
  return cardSnapPoints(layout.slots.map((slot) => slot.position));
}
