# gh2-tts

Builds Frosthaven Enhanced (TTS) class envelopes for Gloomhaven 2nd Edition and Mercenary characters.

## Flow

1. `tool/import-classes.mjs` writes `classes/<ID>.json` for every GH2E and Mercenary class from Gloomhaven
   Secretariat's data (`data/gh2e`, `data/mp`): race, HP progression, GHS icon name, and perk and mastery rows
   in the haven-mat-generator sheet DSL. `tool/ghs-perks.mjs` turns GHS perk objects into card sentences the
   generator's deriver reads; `tool/ghs-text.mjs` turns GHS label markup into DSL glyphs. Each class is matched
   to its card browser record by name.
2. `tool/catalog.mjs` — reads the ability card list (name, initiative, level; 1.5 = X) from gloomhavencards.com
   and the class record from the card browser's character data. The class colour is the official mat's class gem,
   sampled by `tool/gem-colour.mjs`. Card, mat and icon images stay on
   `cmlenius/gloomhaven-card-browser` and are linked, not copied.
3. `tool/generator.mjs` — loads haven-mat-generator's `/sheet` and `/perks` in headless Chromium as a fake CCC
   host and asks for a `haven:bundle`: sheet PNG + sheet Lua, AMD sheet + names, reminder sheet + names, perk table.
   The sheet uses the FH template for every class. Reminder cards use the GH2E card edition (FH for Satha):
   the title band takes the mat's banner colour, and `tool/card-back-colours.mjs` samples the ability card
   back's background, ornaments, inner rim and icon and converts each to the generator input that renders
   the same colour. Before the `/perks` bundle,
   `tool/deck-edits.mjs` adjusts the derived deck: "Add this card to your active area" cards get the persistent
   icon, and reminders the deriver split into drawn rows are folded back into one line of text.
4. `tool/art.mjs` — class icon (the GHS vector icon named by the spec's `icon`, rendered white at 1024 px),
   centred and scaled by its opaque pixels so every class fills the same area, standee (mat portrait) and HP tracker token (the greyscale FH-style token in `tool/templates`, its disc
   colorized: lightness kept, hue and saturation from the class colour). Its icon multiplies the disc twice by a dark
   shade of the class colour at 70% (`tool/icon-shade.mjs`), so it darkens the token's colour instead of
   greying it. Track icons use the same token, or a 4:3 rectangle with its top-left and bottom-right corners rounded when the track's `shape` is
   `rectangle` (Quartermaster's Supplies);
   an overlay with a `style` (Nightshroud's Tear) is instead a flat disc: the GHS icon's shapes in one colour,
   its gaps in another, inside a rim.
   `tool/card-back.mjs` builds the ability card back from the Custom Class Creator's GH2 greyscale layers
   (background, decoration, frame, banner, sides, icon texture). `tool/mat-palette.mjs` samples the
   banner, background and knotwork decoration colours from the class's mat, and each side banner in bands
   from top to bottom. Each layer takes its group's hue, saturation and average lightness, keeping its own
   texture (`tool/colorize.mjs`); the side banners follow the mat's top-to-bottom gradient, the stone
   frame stays grey, the class name is set on the banner in Germania One (`tool/templates`, OFL), and the
   result is trimmed from 825×1125 bleed size to 750×1050.
   Mercenary classes use their official back from the card browser instead. A mat image saved as
   `mats/<ID>.jpg` (or .png) wins over the card browser's: `tool/scanned-mat.mjs` trims the white scan margin, resizes it to 1800×1174, removes speckle with a median filter and sharpens it. `mats/<ID>.json` gives a generated mat its Class Notes, rules references and icon legend. A class with
   neither (Soultether) gets one from `tool/generated-mat.mjs`: the generator's GH2E mat front with the
   class's name, HP, hand size, traits, icon, colours from its class colour, and its GHS thumbnail as the
   portrait, saved as `assets/<ID>/mat.jpg`. The envelope and box use
   FHE's own meshes and textures and draw the icon through FHE's XmlUI layout; the envelope also adds
   `<Name>_Icon` to Global's UI assets so the class unlocker can show it.
5. `extras/<ID>.json` adds class-specific pieces, read by `tool/extras.mjs` (art) and `tool/extras-lua.mjs` (Lua):
   overlay tokens (a bag of Terrain-tagged tokens FHE places in a player-mat Extra slot, plus `registerOverlay`),
   conditions (`api_condition_registerCondition` with a stack limit), figure resource tracks (the figure script's
   `info.resources`, with a per-track step), side decks and a summon. Side decks and the summon are tagged
   "Remove After Unpack" and placed by the envelope's `onCharacterLoad` extension: decks face down and shuffled
   in the mat's Extra2 slot, the summon beside the figure with its stats for the character's level, updated again
   by `onCharacterChangeLevel`. The summon uses FHE's `Figures.Summon` bundle (`tool/templates/summon.*`).
6. `tool/saved-object.mjs` + `tool/lua.mjs` — envelope → box → starting/advanced/AMD decks, figure, mat, sheet,
   using the FHE bundle halves in `tool/templates/`.
7. Generated images go to `assets/<ID>/`; the saved object goes to TTS `Saved Objects/GH2 <Name>.json`.

## Class specs

Specs are generated; edit the importer rather than a spec.

## Run

```sh
cd ../haven-mat-generator/packages/client && npx vite preview --port 4173   # built generator
cd gh2-tts/tool && npm install
node import-classes.mjs      # refresh classes/*.json from GHS
node build.mjs --local       # every class, file:/// image URLs, for testing before pushing
node build.mjs BR2 --local   # one class
node build.mjs BR2           # raw.githubusercontent.com URLs, after assets/BR2 is pushed
```

`--generator <origin>` points at another generator instance.
