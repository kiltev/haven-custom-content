import assert from "node:assert/strict";
import { test } from "node:test";
import { withFheModifierNames } from "./modifier-names.mjs";

const CURSE_CARD = "(+1) (If this attack kills the target, shuffle one (curse) card into the monster attack modifier deck)";

test("a perk names the null card as FHE's base deck does, so FHE finds the card to remove", () => {
  assert.equal(withFheModifierNames('[5]={remove={"(null)"}}'), '[5]={remove={"(Null) (Shuffle)"}}');
});

test("a shuffling card's name contains Shuffle in the perk and the deck, so FHE reshuffles after it is drawn", () => {
  assert.equal(withFheModifierNames('add={"(-2) shuffle"}'), 'add={"(-2) (Shuffle)"}');
  assert.equal(withFheModifierNames("Attack Modifier (-2) shuffle\nAttack Modifier (+1)\n"), "Attack Modifier (-2) (Shuffle)\nAttack Modifier (+1)\n");
});

test("a card whose text only mentions shuffling keeps its name", () => {
  assert.equal(withFheModifierNames(CURSE_CARD), CURSE_CARD);
});
