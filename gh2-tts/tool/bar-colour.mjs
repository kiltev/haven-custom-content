import { hexToHsl, hslToRgb } from "./colors.mjs";

const DISTINCT_HUE_DEGREES = 30;
const DISTINCT_LIGHTNESS = 20;
const GREY_SATURATION = 15;
const SHADE_STEP = 25;
const DARKEST_SHADE = 20;
const HALF_TURN = 180;
const FULL_TURN = 360;
const HEX_RADIX = 16;
const HEX_PAIR = 2;

function hueGap(first, second) {
  const gap = Math.abs(first.h - second.h) % FULL_TURN;
  return gap > HALF_TURN ? FULL_TURN - gap : gap;
}

function isColourful(colour) {
  return colour.s >= GREY_SATURATION;
}

function isDistinct(first, second) {
  const hueDiffers = isColourful(first) && isColourful(second) && hueGap(first, second) >= DISTINCT_HUE_DEGREES;
  return hueDiffers || Math.abs(first.l - second.l) >= DISTINCT_LIGHTNESS;
}

function shade(colour) {
  const darker = colour.l - SHADE_STEP;
  const lightness = darker >= DARKEST_SHADE ? darker : colour.l + SHADE_STEP;
  return { ...colour, l: lightness };
}

function hslToHex(colour) {
  const channels = hslToRgb(colour.h, colour.s, colour.l);
  return `#${channels.map((channel) => channel.toString(HEX_RADIX).padStart(HEX_PAIR, "0")).join("")}`.toUpperCase();
}

export function barColour(classColour, palette) {
  const classHsl = hexToHsl(classColour);
  return hslToHex(isDistinct(classHsl, palette.decoration) ? palette.decoration : shade(classHsl));
}
