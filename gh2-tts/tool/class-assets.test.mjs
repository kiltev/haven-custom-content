import assert from "node:assert/strict";
import { test } from "node:test";
import { classAssetUrls } from "./class-assets.mjs";

const PUBLISHED_BERSERKER_ASSETS = "https://raw.githubusercontent.com/kiltev/haven-custom-content/main/gh2-tts/assets/BE2";

test("Tabletop Simulator caches images by URL, so redrawn published images get a new URL and the rest keep theirs", () => {
  const { sheet, modifiers, reminders } = classAssetUrls("BE2", false);
  assert.deepEqual([sheet, modifiers, reminders], [
    `${PUBLISHED_BERSERKER_ASSETS}/sheet.jpg?v=2`,
    `${PUBLISHED_BERSERKER_ASSETS}/attack-modifiers.jpg?v=2`,
    `${PUBLISHED_BERSERKER_ASSETS}/reminders.png`,
  ]);
});
