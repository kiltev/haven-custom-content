import { abilitySnapPoints } from "./ability-layout.mjs";
import { FHE_MESHES } from "./config.mjs";
import { overlayBagName, resourceIconName, UNPACK_ONLY_TAG } from "./extras-lua.mjs";
import { cardSummonFigureScript, summonCardScript } from "./card-summon-lua.mjs";
import { boxScript, boxXml, classIconName, contentBoxScript, envelopeScript, envelopeXml, faceDownDeckScript, figureScript, figureXml, summonScript, summonXml } from "./lua.mjs";

const ABILITY_SHEET_KEY = 1001;
const MODIFIER_DECK_KEY = 3001;
const REMINDER_DECK_KEY = 3002;
const SIDE_DECK_FIRST_KEY = 4001;
const SIDE_DECK_KEY_STRIDE = 100;
const ITEM_CARD_SCALE = 0.93;
const SOLO_ITEM_KEY = 5001;
const ITEM_TAG = "Item";
const ITEM_SLOT_TAGS = {
  head: "ItemHead",
  body: "ItemChest",
  legs: "ItemBoots",
  "one-hand": "ItemOneHanded",
  "two-hands": "ItemTwoHanded",
  small: "ItemConsumable",
};
const OVERLAY_TOKEN_SCALE = 0.3;
const OVERLAY_TOKEN_THICKNESS = 0.1;
const OVERLAY_TAG = "Terrain";
const SUMMON_TAG = "Summon";
const SUMMONS_BAG_NAME = "Summons";
const CARD_ID_MULTIPLIER = 100;
const TTS_DEFAULT_GRAVITY = 0.5;
const TTS_DEFAULT_PLAY_AREA = 0.5;
const CARD_TINT = 0.71;
const WHITE = 1;
const UNIT_SCALE = 1;
const FACE_UP_ROTATION = 180;
const ABILITY_CARD_SCALE = 1.2;
const MODIFIER_CARD_SCALE = 0.6;
const FIGURE_SCALE = 0.8;
const STANDEE_STATE = "2";
const MAT_SCALE = 1.87;
const SHEET_SCALE = 2.89;
const BOX_SCALE = 0.27;
const BOX_ROTATION = 90;
const ENVELOPE_SCALE = 0.475;
const ENVELOPE_HEIGHT = 3.8;
const TILE_THICKNESS = 0.1;
const MESH_MATERIAL_CARDBOARD = 3;
const MESH_MATERIAL_PLASTIC = 1;
const MESH_TYPE_FIGURE = 1;
const MESH_TYPE_BAG = 6;
const MESH_TYPE_INFINITE_BAG = 7;
const ABILITY_CARD_TAG = "Ability Card";
const CONTENT_BOX_TAG = "Content Box";
const UI_ASSET_IMAGE = 0;
const BOX_FRONT_MASK = "character-box-mask-front";
const BOX_SIDE_MASK = "character-box-mask-side";
const BOX_DESCRIPTION = "Place this box on a player mat. ";
const COLLECTION_DESCRIPTION = "Load into Frosthaven Enhanced to register every class inside.";
const COLLECTION_DROP_HEIGHT = 3;

function transform(scale, rotationY = FACE_UP_ROTATION, positionY = 0) {
  return { posX: 0, posY: positionY, posZ: 0, rotX: 0, rotY: rotationY, rotZ: 0, scaleX: scale, scaleY: scale, scaleZ: scale };
}

function flatTransform(scale) {
  return { ...transform(scale), scaleY: UNIT_SCALE };
}

function tint(level) {
  return { r: level, g: level, b: level };
}

const OBJECT_DEFAULTS = {
  Nickname: "",
  Description: "",
  GMNotes: "",
  ColorDiffuse: tint(WHITE),
  Tags: [],
  Locked: false,
  Grid: true,
  Snap: true,
  Tooltip: true,
  LuaScript: "",
  LuaScriptState: "",
  XmlUI: "",
};

function ttsObject({ extra, ...fields }) {
  return { ...OBJECT_DEFAULTS, ...fields, ...extra };
}

function customDeckEntry(faceUrl, backUrl, columns, rows) {
  return { FaceURL: faceUrl, BackURL: backUrl, NumWidth: columns, NumHeight: rows, BackIsHidden: true, UniqueBack: false, Type: 0 };
}

function card(cardId, deckKey, deckEntry, nickname, look) {
  return ttsObject({
    GUID: String(cardId),
    Name: "Card",
    Transform: flatTransform(look.scale),
    Nickname: nickname,
    Description: look.description,
    ColorDiffuse: tint(CARD_TINT),
    Tags: look.tags,
    extra: { CardID: cardId, SidewaysCard: false, Hands: look.hands, HideWhenFaceDown: true, CustomDeck: { [deckKey]: deckEntry } },
  });
}

function deckExtras(cardsTopFirst, look) {
  const cards = cardsTopFirst.toReversed();
  return {
    DeckIDs: cards.map((entry) => entry.CardID),
    CustomDeck: Object.assign({}, ...cards.map((entry) => entry.CustomDeck)),
    Hands: look.hands,
    HideWhenFaceDown: true,
    SidewaysCard: false,
    ContainedObjects: cards,
  };
}

function deck(nickname, cards, look) {
  return ttsObject({
    GUID: nickname.replaceAll(" ", "-").toLowerCase(),
    Name: "DeckCustom",
    Transform: flatTransform(look.scale),
    Nickname: nickname,
    Description: look.description,
    ColorDiffuse: tint(CARD_TINT),
    extra: deckExtras(cards, look),
  });
}

function abilityCardObject(abilityCard, klass, extraTags = []) {
  const entry = customDeckEntry(klass.urls.abilities, klass.urls.abilityBack, klass.abilitySheet.columns, klass.abilitySheet.rows);
  const look = { scale: ABILITY_CARD_SCALE, description: klass.name, tags: [ABILITY_CARD_TAG, ...extraTags], hands: true };
  const cardId = ABILITY_SHEET_KEY * CARD_ID_MULTIPLIER + abilityCard.sheetIndex;
  const abilityCardState = card(cardId, ABILITY_SHEET_KEY, entry, `${abilityCard.name} (${abilityCard.initiative})`, look);
  return { ...abilityCardState, ...snapPointFields(abilitySnapPoints(abilityCard.layout)), ...summonCardFields(abilityCard, klass) };
}

function summonCardFields(abilityCard, klass) {
  const summons = klass.cardSummons.filter((summon) => summon.cardName === abilityCard.name);
  return summons.length ? { LuaScript: summonCardScript(summons) } : {};
}

function abilityDeck(nickname, abilityCards, klass) {
  const cards = abilityCards.map((abilityCard) => abilityCardObject(abilityCard, klass));
  return deck(nickname, cards, { scale: ABILITY_CARD_SCALE, description: klass.name, hands: true });
}

function spriteCards(names, deckKey, deckEntry, description) {
  const look = { scale: MODIFIER_CARD_SCALE, description, tags: [], hands: false };
  return names.map((name, position) => card(deckKey * CARD_ID_MULTIPLIER + position, deckKey, deckEntry, name, look));
}

function modifierDeck(klass) {
  const { modifiers, reminders } = klass.sprites;
  const modifierEntry = customDeckEntry(klass.urls.modifiers, FHE_MESHES.attackModifierBack, modifiers.columns, modifiers.rows);
  const reminderEntry = customDeckEntry(klass.urls.reminders, klass.urls.remindersBack, reminders.columns, reminders.rows);
  const cards = [
    ...spriteCards(modifiers.names, MODIFIER_DECK_KEY, modifierEntry, klass.name),
    ...spriteCards(reminders.names, REMINDER_DECK_KEY, reminderEntry, ""),
  ];
  return deck("Attack Modifiers", cards, { scale: MODIFIER_CARD_SCALE, description: klass.name, hands: false });
}

function customMesh(meshUrl, diffuseUrl, materialIndex, typeIndex, colliderUrl = "") {
  return {
    MeshURL: meshUrl,
    DiffuseURL: diffuseUrl,
    NormalURL: "",
    ColliderURL: colliderUrl,
    Convex: true,
    MaterialIndex: materialIndex,
    TypeIndex: typeIndex,
    CastShadows: true,
  };
}

function figureCommon(klass, guid) {
  return {
    GUID: guid,
    Nickname: klass.name,
    Tags: ["Character"],
    LuaScript: figureScript(klass),
    XmlUI: figureXml(),
  };
}

function figureAssets(klass) {
  return klass.extras.resources.map((resource) => uiAsset(resourceIconName(klass.name, resource), resource.iconUrl));
}

function standeeFigure(klass, guid) {
  const mesh = customMesh(FHE_MESHES.standee, klass.urls.standee, MESH_MATERIAL_PLASTIC, MESH_TYPE_FIGURE, FHE_MESHES.standeeCollider);
  const look = { Name: "Custom_Model", Transform: transform(FIGURE_SCALE) };
  return ttsObject({ ...figureCommon(klass, guid), ...look, extra: { CustomMesh: mesh, CustomUIAssets: figureAssets(klass) } });
}

function modelLook(model) {
  if (!model.assetbundle) return { Name: "Custom_Model", CustomMesh: customMesh(model.mesh, model.diffuse, model.material, MESH_TYPE_FIGURE, model.collider) };
  const bundle = { AssetbundleURL: model.assetbundle, AssetbundleSecondaryURL: "", MaterialIndex: model.material, TypeIndex: MESH_TYPE_FIGURE, LoopingEffectIndex: 0 };
  return { Name: "Custom_Assetbundle", CustomAssetbundle: bundle };
}

function figure(klass) {
  const standeeGuid = `${klass.id}-standee`;
  if (!klass.model) return standeeFigure(klass, `${klass.id}-figure`);
  const { Name, ...look } = modelLook(klass.model);
  const states = { [STANDEE_STATE]: standeeFigure(klass, standeeGuid) };
  const extra = { ...look, CustomUIAssets: figureAssets(klass), States: states };
  return ttsObject({ ...figureCommon(klass, `${klass.id}-figure`), Name, Transform: transform(klass.model.scale), extra });
}

const TILE_SHAPE = { Type: 0, Thickness: TILE_THICKNESS, Stackable: false, Stretch: true };

function tileImage(image) {
  return { ImageURL: image.front, ImageSecondaryURL: image.back, ImageScalar: 1, WidthScale: 0, CustomTile: TILE_SHAPE };
}

function tile(guid, nickname, description, scale, image, snapPoints = []) {
  return ttsObject({
    GUID: guid,
    Name: "Custom_Tile",
    Transform: flatTransform(scale),
    Nickname: nickname,
    Description: description,
    extra: { CustomImage: tileImage(image), ...snapPointFields(snapPoints) },
  });
}

function snapPointFields(snapPoints) {
  return snapPoints.length ? { AttachedSnapPoints: snapPoints } : {};
}

function sheet(klass) {
  const sheetTile = tile(`${klass.id}-sheet`, "Character Sheet", klass.name, SHEET_SCALE, {
    front: klass.urls.sheet,
    back: FHE_MESHES.sheetBack,
  });
  return { ...sheetTile, LuaScript: klass.sheetScript };
}

function uiAsset(name, url) {
  return { Type: UI_ASSET_IMAGE, Name: name, URL: url };
}

function iconAsset(klass) {
  return uiAsset(classIconName(klass), klass.urls.icon);
}

function boxExtras(klass) {
  return {
    CustomMesh: customMesh(FHE_MESHES.tuckbox, FHE_MESHES.tuckboxTexture, MESH_MATERIAL_CARDBOARD, MESH_TYPE_BAG),
    CustomUIAssets: [
      iconAsset(klass),
      uiAsset(BOX_FRONT_MASK, FHE_MESHES.tuckboxFrontMask),
      uiAsset(BOX_SIDE_MASK, FHE_MESHES.tuckboxSideMask),
    ],
    Bag: { Order: 0 },
    ContainedObjects: boxContents(klass),
  };
}

function box(klass) {
  return ttsObject({
    GUID: `${klass.id}-box`,
    Name: "Custom_Model_Bag",
    Transform: transform(BOX_SCALE, BOX_ROTATION),
    Nickname: klass.name,
    Description: BOX_DESCRIPTION,
    LuaScript: boxScript(),
    XmlUI: boxXml(klass),
    extra: boxExtras(klass),
  });
}

function boxContents(klass) {
  return [
    abilityDeck("Starting Abilities", klass.startingCards, klass),
    abilityDeck("Advanced Abilities", klass.advancedCards, klass),
    modifierDeck(klass),
    figure(klass),
    tile(`${klass.id}-mat`, "Character Mat", klass.name, MAT_SCALE, { front: klass.urls.mat, back: klass.urls.mat }, klass.matSnapPoints),
    sheet(klass),
    ...klass.extras.overlays.map(overlayBag),
    ...klass.extras.sideDecks.map((sideDeck, position) => sideDeckObject(sideDeck, SIDE_DECK_FIRST_KEY + position * SIDE_DECK_KEY_STRIDE, klass)),
    ...(klass.extras.summon ? [summonFigure(klass.extras.summon, klass)] : []),
    ...summonsBag(klass),
    ...(klass.extras.soloItem ? [soloItemCard(klass.extras.soloItem, klass)] : []),
  ];
}

function overlayToken(overlay, position) {
  const image = { ImageURL: overlay.imageUrl, ImageSecondaryURL: "", ImageScalar: 1, WidthScale: 0 };
  const token = { Thickness: OVERLAY_TOKEN_THICKNESS, MergeDistancePixels: 0, StandUp: false, Stackable: false };
  return ttsObject({
    GUID: `${overlay.name.toLowerCase()}-${position + 1}`,
    Name: "Custom_Token",
    Transform: flatTransform(OVERLAY_TOKEN_SCALE),
    Nickname: overlay.name,
    Tags: [OVERLAY_TAG],
    extra: { CustomImage: { ...image, CustomToken: token } },
  });
}

function overlayBag(overlay) {
  return ttsObject({
    GUID: `${overlay.bag.toLowerCase()}-bag`,
    Name: "Bag",
    Transform: transform(UNIT_SCALE),
    Nickname: overlayBagName(overlay),
    extra: { Bag: { Order: 0 }, ContainedObjects: Array.from({ length: overlay.count }, (_, position) => overlayToken(overlay, position)) },
  });
}

function sheetCards(sheet, deckKey, sideDeckName) {
  const entry = { ...customDeckEntry(sheet.face, sheet.back, sheet.columns, sheet.rows), BackIsHidden: true };
  const look = { scale: ITEM_CARD_SCALE, description: sideDeckName, tags: [], hands: true };
  return sheet.names.map((name, position) => card(deckKey * CARD_ID_MULTIPLIER + position, deckKey, entry, name, look));
}

function sideDeckCardsOf(sideDeck, firstKey, klass) {
  if (sideDeck.sheet) return { cards: sheetCards(sideDeck.sheet, firstKey, sideDeck.name), scale: ITEM_CARD_SCALE };
  const tags = sideDeck.returnsOnDiscard ? [sideDeck.name] : [];
  const cards = sideDeck.abilityCards.map((abilityCard) => abilityCardObject(abilityCard, klass, tags));
  return { cards, scale: ABILITY_CARD_SCALE };
}

function sideDeckObject(sideDeck, firstKey, klass) {
  const { cards, scale } = sideDeckCardsOf(sideDeck, firstKey, klass);
  const sideDeckState = deck(sideDeck.name, cards, { scale, description: klass.name, hands: true });
  return sideDeck.faceDown ? { ...sideDeckState, LuaScript: faceDownDeckScript() } : sideDeckState;
}

function soloItemCard(soloItem, klass) {
  const back = soloItem.twoSided ? klass.urls.soloItemBack : FHE_MESHES.itemBack;
  const entry = { ...customDeckEntry(klass.urls.soloItem, back, 1, 1), UniqueBack: soloItem.twoSided };
  const tags = [ITEM_TAG, ITEM_SLOT_TAGS[soloItem.slot], UNPACK_ONLY_TAG];
  const look = { scale: ITEM_CARD_SCALE, description: klass.name, tags, hands: true };
  const itemCard = card(SOLO_ITEM_KEY * CARD_ID_MULTIPLIER, SOLO_ITEM_KEY, entry, soloItem.name, look);
  return { ...itemCard, GUID: `${klass.id}-solo-item`, HideWhenFaceDown: false };
}

function summonFigure(summon, klass) {
  const { mesh, diffuse, collider } = summon.mesh;
  return ttsObject({
    GUID: `${klass.id}-${summon.name.toLowerCase()}`,
    Name: "Custom_Model",
    Transform: transform(summon.scale, 0),
    Nickname: summon.name,
    Tags: [SUMMON_TAG, UNPACK_ONLY_TAG],
    LuaScript: summonScript(summon, klass.color),
    XmlUI: summonXml(),
    extra: { CustomMesh: customMesh(mesh, diffuse, MESH_MATERIAL_PLASTIC, MESH_TYPE_FIGURE, collider) },
  });
}

function cardSummonFigure(summon, klass) {
  const mesh = customMesh(FHE_MESHES.standee, summon.standeeUrl, MESH_MATERIAL_PLASTIC, MESH_TYPE_FIGURE, FHE_MESHES.standeeCollider);
  return ttsObject({
    GUID: `${klass.id}-summon-${summon.slug}`,
    Name: "Custom_Model",
    Transform: transform(FIGURE_SCALE),
    Nickname: summon.name,
    Tags: [SUMMON_TAG],
    LuaScript: cardSummonFigureScript(summon, klass.color),
    XmlUI: summonXml(),
    extra: { CustomMesh: mesh },
  });
}

function summonsBag(klass) {
  if (!klass.cardSummons.length) return [];
  const contents = { Bag: { Order: 0 }, ContainedObjects: klass.cardSummons.map((summon) => cardSummonFigure(summon, klass)) };
  const look = { Name: "Bag", Transform: transform(UNIT_SCALE), Nickname: SUMMONS_BAG_NAME, Tags: [UNPACK_ONLY_TAG] };
  return [ttsObject({ GUID: `${klass.id}-summons`, ...look, extra: contents })];
}

function envelope(klass) {
  return ttsObject({
    GUID: `${klass.id}-envelope`,
    Name: "Custom_Model_Infinite_Bag",
    Transform: transform(ENVELOPE_SCALE, FACE_UP_ROTATION, ENVELOPE_HEIGHT),
    Nickname: klass.name,
    Tags: ["Class Envelope"],
    LuaScript: envelopeScript({ ...klass, abilityCards: [...klass.startingCards, ...klass.advancedCards] }),
    XmlUI: envelopeXml(klass),
    extra: envelopeExtras(klass),
  });
}

function envelopeExtras(klass) {
  return {
    Memo: klass.name,
    CustomMesh: customMesh(FHE_MESHES.envelope, FHE_MESHES.envelopeTexture, MESH_MATERIAL_CARDBOARD, MESH_TYPE_INFINITE_BAG),
    CustomUIAssets: [iconAsset(klass)],
    ContainedObjects: [box(klass)],
  };
}

const SAVED_OBJECT_HEADER = {
  SaveName: "",
  Date: "",
  VersionNumber: "",
  GameMode: "",
  GameType: "",
  GameComplexity: "",
  Tags: [],
  Gravity: TTS_DEFAULT_GRAVITY,
  PlayArea: TTS_DEFAULT_PLAY_AREA,
  Table: "",
  Sky: "",
  Note: "",
  TabStates: {},
  LuaScript: "",
  LuaScriptState: "",
  XmlUI: "",
};

function contentBox(klass) {
  return ttsObject({
    GUID: `${klass.id}-content`,
    Name: "Bag",
    Transform: transform(UNIT_SCALE),
    Nickname: `GH2 ${klass.name}`,
    Tags: [CONTENT_BOX_TAG],
    LuaScript: contentBoxScript(),
    extra: { Bag: { Order: 0 }, ContainedObjects: [envelope(klass)] },
  });
}

export function savedObject(klass) {
  return { ...SAVED_OBJECT_HEADER, ObjectStates: [contentBox(klass)] };
}

function collectionBag(name, envelopes) {
  return ttsObject({
    Name: "Bag",
    Transform: transform(UNIT_SCALE, FACE_UP_ROTATION, COLLECTION_DROP_HEIGHT),
    Nickname: name,
    Description: COLLECTION_DESCRIPTION,
    Tags: [CONTENT_BOX_TAG],
    LuaScript: contentBoxScript(),
    extra: { Bag: { Order: 0 }, CustomUIAssets: envelopes.flatMap((envelope) => envelope.CustomUIAssets ?? []), ContainedObjects: envelopes },
  });
}

export function collectionSave(name, envelopes) {
  return { ...SAVED_OBJECT_HEADER, SaveName: name, ObjectStates: [collectionBag(name, envelopes)] };
}
