import { CARD_HEIGHT, CARD_WIDTH, pixelAt, readingOrder } from "./card-pixels.mjs";

const SLOT_RADII = [44, 48, 52, 54, 56, 60];
const RING_SAMPLES = 40;
const WHITE_LEVEL = 190;
const STROKE_OFFSETS = [-3, -1, 1, 3];
const INSIDE_FRACTION = 0.6;
const OUTSIDE_OFFSET = 9;
const OUTSIDE_WEIGHT = 0.5;
const SCAN_STEP = 2;
const SCAN_MARGIN = 12;
const SOLID_RING_SCORE = 0.8;
const DASHED_RING_SCORE = 0.62;
const COUNTED_RING_SCORE = 0.35;
const UNCOUNTED_RING_SCORE = 0.55;
const RADIUS_FAMILY = 4;
const OVERLAP_ALLOWANCE = 6;
const REFINE_RANGE = 2;
const ROW_TOLERANCE = 20;
const INTERIOR_FRACTIONS = [0.2, 0.4, 0.6];
const INTERIOR_SPREAD_ALLOWED = 20;
const MINIMUM_SLOT_RADIUS = 48;
const BADGE_OFFSET_ACROSS = 1.45;
const BADGE_OFFSET_UP = 0.72;
const BADGE_HALF_SIZE = 10;
const BADGE_WHITE_LEVEL = 215;
const BADGE_WHITE_SHARE = 0.1;

function isWhite(luminance, column, row) {
  return pixelAt(luminance, column, row) > WHITE_LEVEL;
}

function strokeHit(luminance, centre, direction, radius) {
  return STROKE_OFFSETS.some((offset) => isWhite(luminance, centre.x + direction.x * (radius + offset), centre.y + direction.y * (radius + offset)));
}

function sampleDirection(sample) {
  const angle = (2 * Math.PI * sample) / RING_SAMPLES;
  return { x: Math.cos(angle), y: Math.sin(angle) };
}

function ringScore(luminance, centre, radius) {
  let score = 0;
  for (let sample = 0; sample < RING_SAMPLES; sample++) {
    const direction = sampleDirection(sample);
    if (strokeHit(luminance, centre, direction, radius)) score++;
    if (isWhite(luminance, centre.x + direction.x * radius * INSIDE_FRACTION, centre.y + direction.y * radius * INSIDE_FRACTION)) score--;
    if (isWhite(luminance, centre.x + direction.x * (radius + OUTSIDE_OFFSET), centre.y + direction.y * (radius + OUTSIDE_OFFSET))) score -= OUTSIDE_WEIGHT;
  }
  return score / RING_SAMPLES;
}

function scanRadius(luminance, radius, minimumScore, found) {
  const reach = radius + SCAN_MARGIN;
  for (let y = reach; y < CARD_HEIGHT - reach; y += SCAN_STEP) {
    for (let x = reach; x < CARD_WIDTH - reach; x += SCAN_STEP) {
      const score = ringScore(luminance, { x, y }, radius);
      if (score > minimumScore) found.push({ x, y, radius, score });
    }
  }
}

function scan(luminance, radii, minimumScore) {
  const found = [];
  for (const radius of radii) scanRadius(luminance, radius, minimumScore, found);
  return found.sort((first, second) => second.score - first.score);
}

function isSeparate(ring, kept) {
  return kept.every((other) => Math.hypot(other.x - ring.x, other.y - ring.y) > other.radius + ring.radius - OVERLAP_ALLOWANCE);
}

function interiorSamples(luminance, ring) {
  return INTERIOR_FRACTIONS.flatMap((fraction) =>
    Array.from({ length: RING_SAMPLES }, (_, sample) => sampleDirection(sample)).map((direction) =>
      pixelAt(luminance, ring.x + direction.x * ring.radius * fraction, ring.y + direction.y * ring.radius * fraction),
    ),
  );
}

function hasPlainInterior(luminance, ring) {
  const samples = interiorSamples(luminance, ring);
  const mean = samples.reduce((total, sample) => total + sample, 0) / samples.length;
  const spread = Math.sqrt(samples.reduce((total, sample) => total + (sample - mean) ** 2, 0) / samples.length);
  return spread <= INTERIOR_SPREAD_ALLOWED;
}

function isSlotSized(ring) {
  return ring.radius >= MINIMUM_SLOT_RADIUS;
}

function separateRings(luminance, candidates, count) {
  const kept = [];
  for (const ring of candidates) {
    if (kept.length === count) break;
    if (isSeparate(ring, kept) && hasPlainInterior(luminance, ring)) kept.push(ring);
  }
  return kept;
}

function refined(luminance, ring) {
  let best = ring;
  for (let y = ring.y - REFINE_RANGE; y <= ring.y + REFINE_RANGE; y++) {
    for (let x = ring.x - REFINE_RANGE; x <= ring.x + REFINE_RANGE; x++) {
      for (let radius = ring.radius - REFINE_RANGE; radius <= ring.radius + REFINE_RANGE; radius++) {
        const score = ringScore(luminance, { x, y }, radius);
        if (score > best.score) best = { x, y, radius, score };
      }
    }
  }
  return best;
}

function slotRadiusFamily(luminance) {
  const solid = scan(luminance, SLOT_RADII, SOLID_RING_SCORE);
  const strongest = solid.length ? solid : scan(luminance, SLOT_RADII, DASHED_RING_SCORE);
  if (!strongest.length) return [];
  return SLOT_RADII.filter((radius) => Math.abs(radius - strongest[0].radius) <= RADIUS_FAMILY);
}

export function detectSlotRings(luminance, count) {
  if (count === 0) return [];
  const radii = slotRadiusFamily(luminance);
  if (!radii.length) return [];
  const candidates = scan(luminance, radii, count === undefined ? UNCOUNTED_RING_SCORE : COUNTED_RING_SCORE);
  const rings = separateRings(luminance, candidates, count ?? Infinity).map((ring) => refined(luminance, ring)).filter(isSlotSized);
  return rings.sort(readingOrder(ROW_TOLERANCE));
}

export function hasExperienceBadge(luminance, ring) {
  const centreX = Math.round(ring.x + ring.radius * BADGE_OFFSET_ACROSS);
  const centreY = Math.round(ring.y - ring.radius * BADGE_OFFSET_UP);
  let white = 0;
  for (let y = centreY - BADGE_HALF_SIZE; y <= centreY + BADGE_HALF_SIZE; y++) {
    for (let x = centreX - BADGE_HALF_SIZE; x <= centreX + BADGE_HALF_SIZE; x++) if (pixelAt(luminance, x, y) > BADGE_WHITE_LEVEL) white++;
  }
  return white / (2 * BADGE_HALF_SIZE + 1) ** 2 > BADGE_WHITE_SHARE;
}
