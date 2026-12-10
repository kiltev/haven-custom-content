const HEX_CHANNEL = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i;
const HEX_RADIX = 16;
const CHANNEL_MAX = 255;
const DEGREES = 60;
const FULL_TURN = 360;
const PERCENT = 100;

function channels(hex) {
  return HEX_CHANNEL.exec(hex)
    .slice(1)
    .map((pair) => parseInt(pair, HEX_RADIX) / CHANNEL_MAX);
}

function hueOf([red, green, blue], max, delta) {
  if (delta === 0) return 0;
  if (max === red) return (((green - blue) / delta) % 6) * DEGREES;
  if (max === green) return ((blue - red) / delta + 2) * DEGREES;
  return ((red - green) / delta + 4) * DEGREES;
}

export function hexToHsl(hex) {
  const rgb = channels(hex);
  const max = Math.max(...rgb);
  const min = Math.min(...rgb);
  const delta = max - min;
  const lightness = (max + min) / 2;
  const saturation = delta === 0 ? 0 : delta / (1 - Math.abs(2 * lightness - 1));
  const hue = (hueOf(rgb, max, delta) + FULL_TURN) % FULL_TURN;
  return { h: Math.round(hue), s: Math.round(saturation * PERCENT), l: Math.round(lightness * PERCENT) };
}

function hueChannel(hue, chroma, lightness, offset) {
  const turn = (offset + hue / DEGREES) % 6;
  const ramp = Math.max(0, Math.min(1, Math.min(turn, 4 - turn)));
  return Math.round((lightness - chroma / 2 + chroma * (1 - ramp)) * CHANNEL_MAX);
}

export function hslToRgb(hue, saturationPercent, lightnessPercent) {
  const saturation = saturationPercent / PERCENT;
  const lightness = lightnessPercent / PERCENT;
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  return [5, 3, 1].map((offset) => hueChannel(hue, chroma, lightness, offset));
}
