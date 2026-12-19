import type { RelatedPersonRelationship } from '@/lib/database/types';

export type RelatedBirthdayNotificationCopy = {
  title: string;
  body: string;
};

export function shortContactName(
  firstName: string | null | undefined,
  displayName: string,
): string {
  const cleanFirst = firstName?.trim();
  if (cleanFirst) return cleanFirst;
  return displayName.trim().split(/\s+/)[0] || displayName.trim();
}

export function relatedBirthdayContextLabel(
  relationship: RelatedPersonRelationship,
  ownerName: string,
): string {
  const owner = ownerName.trim();
  if (relationship === 'partner') return `${owner}'s partner`;
  if (relationship === 'parent') return `${owner}'s parent`;
  if (relationship === 'sibling') return `${owner}'s sibling`;
  if (relationship === 'kid') return `${owner}'s kid`;
  if (relationship === 'pet') return `${owner}'s pet`;
  return `Connected to ${owner}`;
}

export function relatedBirthdayNotificationCopy(params: {
  relatedName: string;
  relationship: RelatedPersonRelationship;
  ownerDisplayName: string;
  ownerFirstName?: string | null;
}): RelatedBirthdayNotificationCopy {
  const name = params.relatedName.trim();
  const owner = shortContactName(params.ownerFirstName, params.ownerDisplayName);

  if (name) {
    const title = `${name}'s birthday today`;
    switch (params.relationship) {
      case 'partner':
        return {
          title,
          body: `${owner}'s partner. A thoughtful moment to send a note.`,
        };
      case 'parent':
        return {
          title,
          body: `${owner}'s parent. Worth a quick message to ${owner}.`,
        };
      case 'sibling':
        return {
          title,
          body: `${owner}'s sibling. Worth a quick message to ${owner}.`,
        };
      case 'kid':
        return {
          title,
          body: `${owner}'s kid. A sweet reason to check in with ${owner}.`,
        };
      case 'pet':
        return {
          title,
          body: `${owner}'s pet. A fun excuse to say hi to ${owner}.`,
        };
      case 'other':
      default:
        return {
          title,
          body: `Close to ${owner}. A nice moment to check in with ${owner}.`,
        };
    }
  }

  switch (params.relationship) {
    case 'partner':
      return {
        title: `${owner}'s partner has a birthday today`,
        body: `A thoughtful moment to send ${owner} a note.`,
      };
    case 'parent':
      return {
        title: `${owner}'s parent has a birthday today`,
        body: `Worth a quick message to ${owner}.`,
      };
    case 'sibling':
      return {
        title: `${owner}'s sibling has a birthday today`,
        body: `Worth a quick message to ${owner}.`,
      };
    case 'kid':
      return {
        title: `${owner}'s kid has a birthday today`,
        body: `A sweet reason to check in with ${owner}.`,
      };
    case 'pet':
      return {
        title: `${owner}'s pet has a birthday today`,
        body: `A fun excuse to say hi to ${owner}.`,
      };
    case 'other':
    default:
      return {
        title: `Birthday in ${owner}'s circle today`,
        body: `A nice moment to check in with ${owner}.`,
      };
  }
}
