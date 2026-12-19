import type { WhatsNewRelease } from './types';

/**
 * Bundled fallback changelog so "What's new" works offline and before the first
 * remote fetch completes. Keep copy free of em dashes.
 */
export const BUNDLED_WHATS_NEW_RELEASES: WhatsNewRelease[] = [
  {
    id: '2026-11-v1-6',
    version: '1.6',
    date: '2026-11-19',
    title: 'Recently updated, and a People list that stays open',
    summary:
      'Recently updated follows the edits you actually made, and the People list stays usable while your address book syncs.',
    highlights: [
      'Sorting by Recently updated uses the last change you made to someone. A sync that rewrites the whole address book no longer sends everyone to the top.',
      'Opening the app no longer sits frozen for half a minute. You can scroll and open someone while the address book is still syncing.',
      'When a rename merges two cards into one person, that person keeps the new name and phone number.',
      'A space after the first word in a job title, company, phone, email, or preference stays put.',
      'Changing the label on a new email or phone no longer removes the whole row.',
      'A phone contact whose id was already used by another saved person is stored on its own row, so that contact syncs instead of being skipped.',
    ],
    minAppVersion: '1.6',
    prominent: true,
    feedbackTopic: 'Whats new: v1.6',
  },
  {
    id: '2026-11-v1-5',
    version: '1.5',
    date: '2026-11-19',
    title: 'Typing that stays',
    summary:
      'Spaces stay while you type, a new phone or email keeps its row, and People stays open while contacts sync.',
    highlights: [
      'A space after the first word in a job title, company, phone, email, or preference stays put.',
      'Changing the label on a new email or phone no longer removes the whole row.',
      'Syncing your address book no longer locks the People list.',
      'When a rename merges two cards into one person, that person keeps the new name and phone number.',
    ],
    prominent: false,
    feedbackTopic: 'Whats new: v1.5',
  },
  {
    id: '2026-10-v1-4',
    version: '1.4',
    date: '2026-10-26',
    title: 'A quieter start',
    summary:
      'Onboarding ends by starting with one person, and opening a profile no longer waits on contact sync.',
    highlights: [
      "The last onboarding step explains that Home stays quiet until there is something to remember. Pick one person, or choose I'll look around.",
      'Write one thing you want to remember, log when you last saw them, and leave a follow-up if you want one.',
      'Opening someone no longer sits on a spinner while the address book syncs.',
    ],
    prominent: false,
    feedbackTopic: 'Whats new: v1.4',
  },
  {
    id: '2026-10-v1-3',
    version: '1.3',
    date: '2026-10-22',
    title: 'Lists, follow-ups, and backups',
    summary:
      'Group people into private lists like Family or Friends, see when you finished a follow-up, and back up your notebook.',
    highlights: [
      'Group people into lists like Family or Friends, then filter the People screen. Lists stay on this device.',
      'On a profile, past follow-ups show the day you completed them.',
      'The Home screen lists follow-ups that are due today or overdue.',
      'From Settings, export contacts and notes to a file you control, then import it after a reinstall.',
    ],
    prominent: false,
    feedbackTopic: 'Whats new: v1.3',
  },
];
