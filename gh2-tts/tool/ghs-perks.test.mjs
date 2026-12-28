import assert from "node:assert/strict";
import { test } from "node:test";
import { perkLines } from "./ghs-perks.mjs";

const NULL_REPLACEMENT = {
  type: "replace",
  count: 1,
  cards: [
    { count: 1, attackModifier: { type: "null", shuffle: true } },
    { count: 1, attackModifier: { type: "minus2", shuffle: true } },
  ],
};

test("a replacement card that shuffles gets the shuffle icon, and the replaced null card is printed without it", () => {
  assert.deepEqual(perkLines([NULL_REPLACEMENT], {}), ["- perk: Replace one %amd-null% card with one %amd-minus-2% %shuffle% card"]);
});
