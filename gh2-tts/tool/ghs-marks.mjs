const SUMMON_STAT_TYPES = { health: "summon-health", heal: "summon-health", move: "summon-move", movement: "summon-move", attack: "summon-attack", range: "summon-range" };
const SUMMON_STAT_SHAPE = "square";
const ACTION_TYPES = { area: "hex", custom: "other", condition: "other" };
const SHAPES = { diamond_plus: "diamond-plus" };
const SLOT_VALUE = /^slot/;
const SLOT_EXPERIENCE = /Xp(?:Fh)?:(\d+)/;
const AREA_TARGET = /target/g;
const ALL_TARGETS = /all/;
const MULTIPLE_TARGETS = 2;
const OTHER_TYPE = "other";

function markType(action) {
  return ACTION_TYPES[action.type] ?? action.type;
}

function targetsSeveral(action) {
  return (action.subActions ?? []).some(
    (sub) => sub.type === "area" || (sub.type === "target" && Number(sub.value) >= MULTIPLE_TARGETS) || (sub.type === "specialTarget" && ALL_TARGETS.test(sub.value)),
  );
}

function actionMark(action, shape, parent) {
  const mark = { type: markType(action), shape: SHAPES[shape] ?? shape };
  if (mark.type === "hex") mark.hexes = String(action.value).match(AREA_TARGET)?.length ?? 0;
  else if (targetsSeveral(action) || (parent && targetsSeveral(parent))) mark.multi = true;
  return mark;
}

function summonMarks(action) {
  return (action.valueObject?.enhancements ?? []).map((stat) => ({ type: SUMMON_STAT_TYPES[stat] ?? OTHER_TYPE, shape: SUMMON_STAT_SHAPE }));
}

function slot(action) {
  const experience = SLOT_EXPERIENCE.exec(action.value);
  return experience ? { xp: Number(experience[1]) } : {};
}

function collect(actions, side, parent) {
  for (const action of actions ?? []) {
    for (const shape of action.enhancementTypes ?? []) side.marks.push(actionMark(action, shape, parent));
    if (action.type === "summon") side.marks.push(...summonMarks(action));
    if (action.type === "card" && SLOT_VALUE.test(action.value)) side.slots.push(slot(action));
    collect(action.subActions, side, action);
  }
  return side;
}

function cardSide(actions) {
  return collect(actions, { marks: [], slots: [] }, null);
}

export function abilityExpectations(deck) {
  return Object.fromEntries(deck.abilities.map((ability) => [ability.name, { top: cardSide(ability.actions), bottom: cardSide(ability.bottomActions) }]));
}
