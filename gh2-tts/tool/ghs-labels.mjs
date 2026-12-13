import { fetchJson } from "./catalog.mjs";
import { GHS_DATA } from "./config.mjs";

const DEFAULT_LABEL_KEY = "";

function mergedLabels(target, source) {
  for (const [key, value] of Object.entries(source)) {
    const nested = typeof value === "object" && typeof target[key] === "object";
    target[key] = nested ? mergedLabels(target[key], value) : value;
  }
  return target;
}

export async function fetchLabels(ghs) {
  const sets = await Promise.all(ghs.labels.map((file) => fetchJson(`${GHS_DATA}/${ghs.edition}/${file}`)));
  return sets.reduce(mergedLabels, {});
}

export function labelText(entry) {
  return typeof entry === "string" ? entry : entry?.[DEFAULT_LABEL_KEY];
}

export function labelAt(labels, keys) {
  const entry = keys.reduce((node, key) => node?.[key], labels.custom);
  if (labelText(entry) === undefined) throw new Error(`No label data.custom.${keys.join(".")}`);
  return labelText(entry);
}
