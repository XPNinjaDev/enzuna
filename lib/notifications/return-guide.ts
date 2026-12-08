export type ReturnGuideStep = 'search' | 'add' | 'write' | 'date';

export type ReturnGuide = {
  step: ReturnGuideStep;
  contactId: string | null;
  followUpId: string | null;
};

let current: ReturnGuide | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export function getReturnGuide(): ReturnGuide | null {
  return current ? { ...current } : null;
}

export function subscribeReturnGuide(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function startReturnGuide(destination: 'people' | 'person', contactId?: string | null) {
  current =
    destination === 'person' && contactId
      ? { step: 'add', contactId, followUpId: null }
      : { step: 'search', contactId: null, followUpId: null };
  emit();
}

export function advanceReturnGuideToPerson(contactId: string) {
  current = { step: 'add', contactId, followUpId: null };
  emit();
}

export function focusReturnGuideFollowUp(followUpId: string) {
  if (!current) return;
  current = { ...current, step: 'write', followUpId };
  emit();
}

export function setReturnGuideStep(step: ReturnGuideStep) {
  if (!current) return;
  current = { ...current, step };
  emit();
}

export function clearReturnGuide() {
  if (!current) return;
  current = null;
  emit();
}
