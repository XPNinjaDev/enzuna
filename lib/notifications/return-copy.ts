import type { ReturnKind } from '@/lib/notifications/return-schedule';

export type ReturnCopy = {
  title: string;
  body: string;
};

export function returnNotificationCopy(
  kind: ReturnKind,
  contactName?: string | null,
): ReturnCopy {
  const name = contactName?.trim();
  switch (kind) {
    case 'day_2':
      return {
        title: 'Set a follow-up',
        body: 'Search for one person and write what you want to remember. You’ll be reminded on the morning you choose.',
      };
    case 'day_7':
      return {
        title: 'Add one follow-up',
        body: 'Pick one person and the day to follow up. You’ll be reminded that morning.',
      };
    case 'day_21':
      return {
        title: 'One follow-up is enough',
        body: 'Pick one person and the day to follow up. You’ll be reminded that morning.',
      };
    case 'day_90':
      return {
        title: 'This is the last reminder',
        body: 'Pick one person and the day to follow up. You’ll be reminded that morning.',
      };
    case 'day_14':
      return name
        ? {
            title: `Add a date for ${name}`,
            body: 'Save a birthday or the day to follow up. You’ll be reminded that morning.',
          }
        : {
            title: 'Add a date for someone',
            body: 'Save a birthday or the day to follow up. You’ll be reminded that morning.',
          };
    default: {
      const _exhaustive: never = kind;
      return _exhaustive;
    }
  }
}
