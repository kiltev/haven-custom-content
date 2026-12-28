import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const TOOL_DIRECTORY = path.dirname(fileURLToPath(import.meta.url));
export const PROJECT_DIRECTORY = path.dirname(TOOL_DIRECTORY);
export const CLASSES_DIRECTORY = path.join(PROJECT_DIRECTORY, "classes");
export const ASSETS_DIRECTORY = path.join(PROJECT_DIRECTORY, "assets");
export const MATS_DIRECTORY = path.join(PROJECT_DIRECTORY, "mats");
export const EXTRAS_DIRECTORY = path.join(PROJECT_DIRECTORY, "extras");
export const SOLO_ITEMS_FILE = path.join(PROJECT_DIRECTORY, "solo-items.json");
export const MODELS_FILE = path.join(PROJECT_DIRECTORY, "models.json");
export const LAYOUTS_DIRECTORY = path.join(PROJECT_DIRECTORY, "layouts");
export const TEMPLATES_DIRECTORY = path.join(TOOL_DIRECTORY, "templates");
export const SAVES_DIRECTORY = path.join(os.homedir(), "Documents", "My Games", "Tabletop Simulator", "Saves");
export const BUILT_CLASSES_DIRECTORY = path.join(PROJECT_DIRECTORY, "build");

export const PUBLISHED_ASSETS_BASE = "https://raw.githubusercontent.com/kiltev/haven-custom-content/main/gh2-tts/assets";
export const CARD_BROWSER_SITE = "https://gloomhavencards.com";
export const CARD_BROWSER_IMAGES = "https://raw.githubusercontent.com/cmlenius/gloomhaven-card-browser/images/images";
export const CARD_BROWSER_CHARACTER_DATA = "https://raw.githubusercontent.com/cmlenius/gloomhaven-card-browser/main/data/characters";
export const GHS_DATA = "https://raw.githubusercontent.com/Lurkars/gloomhavensecretariat/main/data";
export const GHS_THUMBNAIL_SOURCE = "https://raw.githubusercontent.com/Lurkars/gloomhavensecretariat/main/src/assets/images/character/thumbnail";
export const GHS_SUMMON_THUMBNAIL_SOURCE = "https://raw.githubusercontent.com/Lurkars/gloomhavensecretariat/main/src/assets/images/summons/thumbnail";
export const CLASS_ICON_SOURCE = "https://raw.githubusercontent.com/Lurkars/gloomhavensecretariat/main/src/assets/images/character/icons";
export const CARD_BACK_LAYER_SOURCE = "https://gloomhaven-party-tracker.herokuapp.com/images/templates/gh2";
export const DEFAULT_GENERATOR_ORIGIN = "http://localhost:4173";
export const GENERATOR_EDITION = "gh2e";

const GH2E_CHARACTERS = [
  "angry-face",
  "bruiser",
  "circles",
  "cragheart",
  "crossed-swords",
  "eclipse",
  "lightning",
  "mindthief",
  "music-note",
  "saw",
  "silent-knife",
  "spellweaver",
  "squidface",
  "sun",
  "three-spears",
  "tinkerer",
  "triangles",
  "two-mini",
];

export const GAMES = {
  gh2: {
    characterData: "gloomhaven-2nd-edition.json",
    imageFolder: "gloomhaven-2nd-edition",
    matPrefix: "gh2",
    ghs: { edition: "gh2e", characters: GH2E_CHARACTERS, labels: ["label/en.json", "label/spoiler/en.json"] },
  },
  merc: {
    characterData: "mercenary.json",
    imageFolder: "mercenary",
    matPrefix: "merc",
    officialAbilityBack: true,
    ghs: { edition: "mp", characters: ["anaphi", "cassandra", "hail", "satha"], labels: ["label/en.json"] },
  },
};

export const HEALTH_PROGRESSIONS = { 6: "Low", 8: "Medium", 10: "High" };

export const FHE_MESHES = {
  envelope: "https://steamusercontent-a.akamaihd.net/ugc/2482131851421489249/E26B270BEE6BFD67D125554419B351BAB8C3282E/",
  envelopeTexture: "https://steamusercontent-a.akamaihd.net/ugc/2482131851421489497/13AB16240720E6718AEA0B86F1DAD30A645D80FE/",
  tuckbox: "https://steamusercontent-a.akamaihd.net/ugc/2482131851421489969/779BFCDA894CC0166974C1C700C2F9ED4C271A56/",
  tuckboxTexture: "https://steamusercontent-a.akamaihd.net/ugc/2482131851421490118/526F24F12AB92FFA4F0BD83CD21E62EC0DEA48FF/",
  tuckboxFrontMask: "https://steamusercontent-a.akamaihd.net/ugc/2021595193334529091/F8593555C762DF7D70BA18A139B2EBFF6CA0D67F/",
  tuckboxSideMask: "https://steamusercontent-a.akamaihd.net/ugc/2021595193334529169/D408CC9967A5BB6099A23FE13AA8C2490FAFA7C1/",
  standee: "http://cloud-3.steamusercontent.com/ugc/955229293031421743/FB47B95997D805008A149A7264A81D9632E19184/",
  standeeCollider: "http://cloud-3.steamusercontent.com/ugc/957460683451971014/E805BE4ED40B6961B2B944B3E72A48BF4E9BCC17/",
  attackModifierBack: "https://steamusercontent-a.akamaihd.net/ugc/54701802010896866/AB8DD9E90F1F31A1B80E004A35B46F72FCFE25E1/",
  itemBack: "https://steamusercontent-a.akamaihd.net/ugc/54700533762255588/FCDB35E7292E1C0491E7B923F61BDC950CE5FB0F/",
  sheetBack: "http://cloud-3.steamusercontent.com/ugc/1300927114477890393/430E5C516492E0E969473D87F561303763E7356E/",
};

export const DECK_COLUMNS = { modifiers: 4, reminders: 2 };
export const GENERATED_CARD_HEIGHT = 531;
export const STARTING_LEVELS = new Set([1, 1.5]);
export const X_CARD_LEVEL = 1.5;
export const HP_PROGRESSION_STARTING_HEALTH = { Low: 6, Medium: 8, High: 10 };
