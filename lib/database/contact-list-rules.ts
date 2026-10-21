export type ListNameError = 'empty' | 'duplicate';

export function normalizeListName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

export function listNameError(
  name: string,
  existingNames: readonly string[],
  currentName?: string,
): ListNameError | null {
  const normalized = normalizeListName(name);
  if (!normalized) return 'empty';
  const next = normalized.toLowerCase();
  const current = currentName ? normalizeListName(currentName).toLowerCase() : null;
  const taken = existingNames.some((existing) => normalizeListName(existing).toLowerCase() === next);
  if (taken && next !== current) return 'duplicate';
  return null;
}

export function profileListChips<T>(lists: readonly T[]): { visible: T[]; overflow: number } {
  return {
    visible: lists.slice(0, 2),
    overflow: Math.max(0, lists.length - 2),
  };
}

export function membershipChangeCount(before: readonly string[], after: readonly string[]): number {
  const previous = new Set(before);
  const next = new Set(after);
  let changes = 0;
  for (const id of next) {
    if (!previous.has(id)) changes += 1;
  }
  for (const id of previous) {
    if (!next.has(id)) changes += 1;
  }
  return changes;
}

export function listNameErrorMessage(error: ListNameError): string {
  if (error === 'empty') return 'Give this list a name.';
  return 'You already have a list with this name.';
}
