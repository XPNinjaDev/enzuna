export type PlaceLabelParts = {
  name?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
};

function normalizePart(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

/** Build a readable location label, deduplicating repeated parts. */
export function formatPlaceLabel(parts: PlaceLabelParts): string {
  const seen = new Set<string>();
  const ordered: string[] = [];

  for (const part of [parts.name, parts.city, parts.state, parts.country]) {
    const normalized = normalizePart(part);
    if (!normalized) continue;
    const key = normalized.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    ordered.push(normalized);
  }

  return ordered.join(', ');
}
