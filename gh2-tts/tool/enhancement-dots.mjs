import { CARD_HEIGHT, CARD_WIDTH, CHANNELS, IntegralImage, channel, pixelAt, ringArea } from "./card-pixels.mjs";

const BACKGROUND_RADIUS = 25;
const DOT_RADII = [4, 5, 6, 7, 8, 9];
const SCAN_MARGIN = 20;
const MINIMUM_CORE = 8;
const RING_INNER_SCALE = 1.8;
const RING_OUTER_SCALE = 2.6;
const RING_CORE_SHARE = 0.3;
const RING_HIT_SHARE = 0.06;
const STRONG_LEVELS = [20, 30, 45, 65, 90, 130];
const STRONG_CORE_SHARE = 0.5;
const BRIGHT_LEVEL = 228;
const BRIGHT_PIXELS_ALLOWED = 2;
const GLYPH_LEVEL = 200;
const GLYPH_NEAR_GAP = 12;
const GLYPH_FAR_GAP = 75;
const GLYPH_HALF_HEIGHT = 14;
const SEPARATION = 14;
const CANDIDATE_LIMIT = 40;
const OUTLINE_SAMPLES = 24;
const OUTLINE_SCALES = [0.85, 1, 1.15];
const OUTSIDE_SCALE = 1.45;
const PLAY_AREA = { left: 50, top: 95, right: 700, bottom: 990 };
const ICON_AREAS = [
  { left: 290, top: 590, right: 460, bottom: 625 },
  { left: 555, top: 935, right: CARD_WIDTH, bottom: CARD_HEIGHT },
  { left: 0, top: 450, right: 200, bottom: 610 },
  { left: 540, top: 450, right: CARD_WIDTH, bottom: 610 },
];
const SHAPE_OUTLINES = {
  circle: { sides: OUTLINE_SAMPLES, rotation: 0, size: 1 },
  square: { sides: 4, rotation: Math.PI / 4, size: 1.35 },
  diamond: { sides: 4, rotation: 0, size: 1.3 },
  hex: { sides: 6, rotation: Math.PI / 6, size: 1.05 },
};

function thresholded(values, level) {
  return new IntegralImage(values.map((value) => (value > level ? 1 : 0)));
}

function colourDistance(rgb, channelSums, index) {
  const column = index % CARD_WIDTH;
  const row = Math.floor(index / CARD_WIDTH);
  let squared = 0;
  channelSums.forEach((sums, offset) => (squared += (rgb[index * CHANNELS + offset] - sums.boxMean(column, row, BACKGROUND_RADIUS)) ** 2));
  return Math.sqrt(squared);
}

function contrastMap(rgb) {
  const channelSums = Array.from({ length: CHANNELS }, (_, offset) => new IntegralImage(channel(rgb, offset)));
  return Float32Array.from({ length: CARD_WIDTH * CARD_HEIGHT }, (_, index) => colourDistance(rgb, channelSums, index));
}

function imageMaps(pixels) {
  const contrast = contrastMap(pixels.rgb);
  return {
    contrast,
    contrastSums: new IntegralImage(contrast),
    strong: STRONG_LEVELS.map((level) => ({ level, sums: thresholded(contrast, level) })),
    bright: thresholded(pixels.luminance, BRIGHT_LEVEL),
    glyph: thresholded(pixels.luminance, GLYPH_LEVEL),
  };
}

function strongSumsFor(maps, core) {
  const usable = maps.strong.filter((entry) => entry.level <= STRONG_CORE_SHARE * core);
  return (usable.at(-1) ?? maps.strong[0]).sums;
}

function blobStrength(maps, x, y, radius) {
  const core = maps.contrastSums.boxMean(x, y, radius);
  if (core < MINIMUM_CORE) return null;
  const inner = Math.round(radius * RING_INNER_SCALE);
  const outer = Math.round(radius * RING_OUTER_SCALE);
  const ring = maps.contrastSums.ringMean(x, y, inner, outer);
  if (ring > RING_CORE_SHARE * core) return null;
  if (strongSumsFor(maps, core).ringSum(x, y, inner, outer) > RING_HIT_SHARE * ringArea(inner, outer)) return null;
  if (maps.bright.boxSum(x, y, radius) > BRIGHT_PIXELS_ALLOWED) return null;
  return core - ring;
}

function bestBlobAt(maps, x, y) {
  let best = null;
  for (const radius of DOT_RADII) {
    const strength = blobStrength(maps, x, y, radius);
    if (strength !== null && (!best || strength > best.strength)) best = { x, y, radius, strength };
  }
  return best;
}

function isWithin(area, x, y) {
  return x > area.left && x < area.right && y > area.top && y < area.bottom;
}

function isInPlayArea(x, y) {
  return isWithin(PLAY_AREA, x, y) && !ICON_AREAS.some((area) => isWithin(area, x, y));
}

function allBlobs(maps) {
  const blobs = [];
  for (let y = SCAN_MARGIN; y < CARD_HEIGHT - SCAN_MARGIN; y++) {
    for (let x = SCAN_MARGIN; x < CARD_WIDTH - SCAN_MARGIN; x++) {
      const blob = isInPlayArea(x, y) && bestBlobAt(maps, x, y);
      if (blob) blobs.push(blob);
    }
  }
  return blobs.sort((first, second) => second.strength - first.strength);
}

function separated(blobs) {
  const kept = [];
  for (const blob of blobs) {
    if (kept.length === CANDIDATE_LIMIT) break;
    if (kept.every((other) => Math.hypot(other.x - blob.x, other.y - blob.y) > SEPARATION)) kept.push(blob);
  }
  return kept;
}

function outline(shape, radius) {
  const { sides, rotation, size } = SHAPE_OUTLINES[shape];
  const corners = Array.from({ length: sides }, (_, side) => rotation + (2 * Math.PI * side) / sides).map((angle) => [Math.cos(angle) * radius * size, Math.sin(angle) * radius * size]);
  return Array.from({ length: OUTLINE_SAMPLES }, (_, sample) => pointAlong(corners, (sample * sides) / OUTLINE_SAMPLES));
}

function pointAlong(corners, position) {
  const side = Math.floor(position);
  const [start, end] = [corners[side], corners[(side + 1) % corners.length]];
  const along = position - side;
  return [start[0] + (end[0] - start[0]) * along, start[1] + (end[1] - start[1]) * along];
}

function meanAlong(contrast, blob, points) {
  return points.reduce((total, [dx, dy]) => total + pixelAt(contrast, blob.x + dx, blob.y + dy), 0) / points.length;
}

function shapeScore(contrast, blob, shape) {
  return Math.max(...OUTLINE_SCALES.map((scale) => meanAlong(contrast, blob, outline(shape, blob.radius * scale)) - meanAlong(contrast, blob, outline(shape, blob.radius * scale * OUTSIDE_SCALE))));
}

function describedDot(maps, blob) {
  const shapes = Object.fromEntries(Object.keys(SHAPE_OUTLINES).map((shape) => [shape, shapeScore(maps.contrast, blob, shape)]));
  const glyphToLeft = maps.glyph.rectangleSum(blob.x - GLYPH_FAR_GAP, blob.y - GLYPH_HALF_HEIGHT, blob.x - GLYPH_NEAR_GAP, blob.y + GLYPH_HALF_HEIGHT);
  return { x: blob.x, y: blob.y, strength: blob.strength, shapes, glyphToLeft };
}

export function detectEnhancementDots(pixels) {
  const maps = imageMaps(pixels);
  return separated(allBlobs(maps)).map((blob) => describedDot(maps, blob));
}
