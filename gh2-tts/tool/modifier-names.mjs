const NULL_CARD = /\(null\)/g;
const TRAILING_SHUFFLE = / shuffle(?="|\r?$)/gm;
const FHE_NULL_CARD = "(Null) (Shuffle)";
const FHE_SHUFFLE_MARK = " (Shuffle)";

export function withFheModifierNames(text) {
  return text.replace(NULL_CARD, FHE_NULL_CARD).replace(TRAILING_SHUFFLE, FHE_SHUFFLE_MARK);
}
