import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { CLASSES_DIRECTORY } from "./config.mjs";
import { correctedPerkLines } from "./perk-corrections.mjs";

const SOURCE_HEAL_PERK = '- perk: Replace one %amd-minus-1% card with one "%heal% 1, self" %rolling% card';
const PRINTED_HEAL_PERK = '- perk: Replace one %amd-minus-1% card with one %amd-plus-0% "%heal% 1, self" card';
const STUN_PERK = "- perk: Add one %stun% %rolling% card";

test("the Berserker's heal 1 self card is a normal +0 as on the official sheet, and its other rolling cards stay rolling", () => {
  assert.deepEqual(correctedPerkLines("BE2", [SOURCE_HEAL_PERK, STUN_PERK]), [PRINTED_HEAL_PERK, STUN_PERK]);
});

test("the Berserker spec has the corrected heal perk", () => {
  const { perks } = JSON.parse(fs.readFileSync(path.join(CLASSES_DIRECTORY, "BE2.json"), "utf8"));
  assert.ok(perks.includes(PRINTED_HEAL_PERK));
});
