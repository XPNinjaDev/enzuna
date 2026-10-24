import type { ContactReplacement } from '@/lib/utils/rename-handoff';

type ContactReplacementListener = () => void;

const replacements = new Map<string, string>();
const listeners = new Set<ContactReplacementListener>();

/** The contact that kept this id's notes, following a chain of merges. */
export function contactReplacementFor(contactId: string): string | undefined {
  const seen = new Set<string>();
  let current = contactId;
  while (true) {
    const next = replacements.get(current);
    if (!next || next === current) break;
    if (seen.has(next)) return undefined;
    seen.add(current);
    current = next;
  }
  return current === contactId ? undefined : current;
}

export function publishContactReplacements(pairs: readonly ContactReplacement[]): void {
  let changed = false;
  for (const pair of pairs) {
    if (!pair.fromId || pair.fromId === pair.toId) continue;
    if (replacements.get(pair.fromId) === pair.toId) continue;
    replacements.set(pair.fromId, pair.toId);
    changed = true;
  }
  if (!changed) return;
  for (const listener of listeners) listener();
}

export function subscribeContactReplacements(listener: ContactReplacementListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function resetContactReplacementsForTests(): void {
  replacements.clear();
  listeners.clear();
}
