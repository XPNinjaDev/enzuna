import type { ReturnNotebookState } from '@/lib/notifications/return-state';

export const RETURN_NOTIFICATION_HOUR = 8;
export const RETURN_NOTIFICATION_MINUTE = 0;

export type ReturnKind = 'day_2' | 'day_7' | 'day_14' | 'day_21' | 'day_90';

export type ReturnDestination = 'people' | 'person';

export type ReturnScheduleItem = {
  kind: ReturnKind;
  triggerAt: Date;
  destination: ReturnDestination;
  contactId?: string;
  contactName?: string;
};

const EMPTY_OFFSETS: ReturnKind[] = ['day_2', 'day_7', 'day_21', 'day_90'];
const FAR_OFFSETS: ReturnKind[] = ['day_14'];

const DAY_OFFSET: Record<ReturnKind, number> = {
  day_2: 2,
  day_7: 7,
  day_14: 14,
  day_21: 21,
  day_90: 90,
};

export function returnKindToIdentifier(kind: ReturnKind): string {
  const suffix = kind.replace('day_', 'day-');
  return `crm:return:${suffix}`;
}

function triggerAtReturnTime(firstOpenAt: Date, kind: ReturnKind): Date {
  const trigger = new Date(firstOpenAt);
  trigger.setDate(trigger.getDate() + DAY_OFFSET[kind]);
  trigger.setHours(RETURN_NOTIFICATION_HOUR, RETURN_NOTIFICATION_MINUTE, 0, 0);
  return trigger;
}

export function returnScheduleItems(
  firstOpenAt: Date,
  state: ReturnNotebookState,
  now: Date,
  farContact?: { contactId: string; contactName: string } | null,
): ReturnScheduleItem[] {
  if (state === 'soon') {
    return [];
  }

  const kinds = state === 'empty' ? EMPTY_OFFSETS : FAR_OFFSETS;
  const minLeadMs = 60_000;
  const items: ReturnScheduleItem[] = [];

  for (const kind of kinds) {
    const triggerAt = triggerAtReturnTime(firstOpenAt, kind);
    if (triggerAt.getTime() <= now.getTime() + minLeadMs) {
      continue;
    }
    if (state === 'empty') {
      items.push({ kind, triggerAt, destination: 'people' });
    } else if (farContact) {
      items.push({
        kind,
        triggerAt,
        destination: 'person',
        contactId: farContact.contactId,
        contactName: farContact.contactName,
      });
    } else {
      items.push({ kind, triggerAt, destination: 'people' });
    }
  }

  return items;
}