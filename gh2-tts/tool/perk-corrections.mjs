const PERK_CORRECTIONS = {
  BE2: {
    '- perk: Replace one %amd-minus-1% card with one "%heal% 1, self" %rolling% card':
      '- perk: Replace one %amd-minus-1% card with one %amd-plus-0% "%heal% 1, self" card',
  },
};

export function correctedPerkLines(classId, lines) {
  const corrections = PERK_CORRECTIONS[classId] ?? {};
  return lines.map((line) => corrections[line] ?? line);
}
