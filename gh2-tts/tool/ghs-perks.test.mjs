import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { CLASSES_DIRECTORY } from "./config.mjs";
import { perkLines } from "./ghs-perks.mjs";

const NULL_REPLACEMENT = {
  type: "replace",
  count: 1,
  cards: [
    { count: 1, attackModifier: { type: "null", shuffle: true } },
    { count: 1, attackModifier: { type: "minus2", shuffle: true } },
  ],
};
const PRINTED_NULL_PERK = "- perk: Replace one %amd-null% card with one %amd-minus-2% %shuffle% card";

test("a replacement card that shuffles gets the shuffle icon, and the replaced null card is printed without it", () => {
  assert.deepEqual(perkLines([NULL_REPLACEMENT], {}), [PRINTED_NULL_PERK]);
});

test("the Nightshroud spec replaces the null card with a -2 card that shuffles", () => {
  const { perks } = JSON.parse(fs.readFileSync(path.join(CLASSES_DIRECTORY, "NS2.json"), "utf8"));
  assert.ok(perks.includes(PRINTED_NULL_PERK));
});
