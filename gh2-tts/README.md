# gh2-tts

Builds Frosthaven Enhanced (TTS) class envelopes for Gloomhaven 2nd Edition and Mercenary characters.

## Flow

1. `tool/import-classes.mjs` writes `classes/<ID>.json` for every GH2E and Mercenary class from Gloomhaven
   Secretariat's data (`data/gh2e`, `data/mp`): race, HP progression, GHS icon name, and perk and mastery rows
   in the haven-mat-generator sheet DSL. `tool/ghs-perks.mjs` turns GHS perk objects into card sentences the
   generator's deriver reads; `tool/ghs-text.mjs` turns GHS label markup into DSL glyphs. Each class is matched
   to its card browser record by name. `tool/perk-corrections.mjs` fixes perks where GHS differs from the
   official character sheet.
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
   greying it. Overlay tokens use the same token;
   an overlay with a `style` (Nightshroud's Tear) is instead a flat disc: the GHS icon's shapes in one colour,
   its gaps in another, inside a rim. An overlay with an `image` (Cassandra's Rift) uses that file from `extras/`,
   a redraw of the glyph on the class's cards, cut to its own outline.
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
   overlay tokens (a bag of Terrain-tagged tokens), conditions (`api_condition_registerCondition` with a stack
   limit), figure resource bars (the figure script's `info.resources`, with a per-track step and a white icon
   beside the bar, in the mat's decoration colour or, when that is too close to the class colour, a darker shade
   of the class colour: `tool/bar-colour.mjs`), side decks, conditions the figure gains at
   every round start (`roundStartConditions`, Nightshroud's Invisible), mat snap points and a summon. Overlay bags,
   side decks are listed as `extra` in `registerClass`, so FHE places them in the mat's Extra
   slots. A side deck takes the ability cards whose names start with its `cardNamePrefix`; with
   `returnsOnDiscard` its cards carry the deck's name as a tag and an `onRoundEnd` extension moves any of them
   found on a player mat's discard pile back onto the deck. With `faceDown` the deck turns itself face down the
   first time it loads (FHE spawns Extra items face up), and returned cards land face down. The summon is placed beside the figure by
   `onCharacterLoad`, with its stats for the character's level, and updated by `onCharacterChangeLevel`; it uses
   FHE's `Figures.Summon` bundle (`tool/templates/summon.*`). `matSnapPoints` are fractions of the mat image
   (across, down) that become snap points on the Character Mat tile (`tool/snap-points.mjs`).
   Card summons come from GHS: `tool/card-summons.mjs` reads the character's `availableSummons` and finds each
   one's ability card and side from the GHS deck data, or from the extras' `summonCards` for classes without
   deck data; `summonStatOverrides` corrects stats GHS gets wrong. `tool/summon-stats.mjs` turns GHS stats and
   actions into FHE summon stats, `tool/summon-art.mjs` draws the summon's standee (GHS thumbnail, or the
   class token when GHS has none) and its spawn icon. Each summon is a standee in a "Summons" bag in the box,
   which FHE's content unpacking registers, and its card carries FHE's `Component.SummonCard` script
   (`tool/templates/summon-card.*`, `tool/card-summon-lua.mjs`): right-clicking the summon on the card, or
   picking it from the figure's menu while the card is played, spawns it.
6. `tool/card-layouts.mjs` writes `layouts/<ID>.json`: per ability card, its use slots and enhancement marks as
   fractions of the card image. `tool/slot-rings.mjs` finds the slot rings; `tool/enhancement-dots.mjs` finds
   small isolated dots by colour contrast and scores each against the mark shapes. GHS deck data
   (`data/<edition>/character/deck`, read by `tool/ghs-marks.mjs`) gives each card's slot count, slot XP and
   expected marks; `tool/mark-assignment.mjs` picks the dots that best fit them, assigning hex marks by shape and
   the rest in reading order, and leaves out a mark it cannot place. Classes without GHS deck data get slots only,
   with XP read from the badge beside each ring. The build turns slots into card snap points and both into the
   ability's `top`/`bottom` data (`tool/ability-layout.mjs`).
7. `tool/saved-object.mjs` + `tool/lua.mjs` — content box (a "Content Box" bag FHE unpacks, registering the
   summon) → envelope → box → starting/advanced/AMD decks, figure, mat, sheet, using the FHE bundle halves in
   `tool/templates/`. `tool/modifier-names.mjs` renames null and shuffling cards to the names FHE looks for, in the perk table (`tool/lua.mjs`) and the card name lists (`tool/class-assets.mjs`).
   A class listed in `models.json` gets that 3D model as its figure, with the standee as its second state. For a mesh model, `tool/model-base.mjs` paints the texture area of the mesh's `BaseCylinder` part
   in the class colour (saved as `assets/<ID>/figure-diffuse.png`); asset bundle models keep their own base.
   `solo-items.json` gives each class its solo scenario item. The card images are `assets/<ID>/solo-item.jpg` and,
   for a two-sided item, `solo-item-back.jpg`; they are made by hand, not generated by the build. The card
   sits in the box with FHE's `Item` tag, so FHE also files a copy under Locked Items, and `onCharacterLoad` places it on
   the player mat's bottom right slot unless the character's saved items already include it.
8. Generated images go to `assets/<ID>/`. TTS caches images by URL, so a published image that is redrawn needs a
   higher version in `REDRAWN_ASSET_VERSIONS` (`tool/class-assets.mjs`); the class's saved object goes to `build/<ID>.json` (not committed).
9. `tool/collection.mjs` gathers every built class's envelope from `build/` into one "GH2 Classes" Content Box
   bag, written as the TTS save `Saves/GH2 Classes.json`: additive-load it into FHE to test, then publish it as
   an update to the Workshop item (3855436300).
   FHE's content unpacking walks nested bags, so loading the bag into FHE (spawning the saved object, or an
   additive load of the Workshop item) registers every class.

## Class specs

Specs are generated; edit the importer rather than a spec.

## Run

```sh
cd ../haven-mat-generator/packages/client && npx vite preview --port 4173   # built generator
cd gh2-tts/tool && npm install
npm test                     # check the generated Lua and the saved objects
node import-classes.mjs      # refresh classes/*.json from GHS
node card-layouts.mjs        # refresh layouts/*.json (slots and enhancement marks)
node build.mjs --local       # every class, file:/// image URLs, for testing before pushing
node build.mjs BR2 --local   # one class
node build.mjs BR2           # raw.githubusercontent.com URLs, after assets/BR2 is pushed
node collection.mjs          # one bag of every built class, after a non-local build of all classes
```

`--generator <origin>` points at another generator instance.
