import assert from 'node:assert/strict';
import test from 'node:test';

import type { WhatsNewRelease } from '../whats-new/types';

import {
  findAvailableUpdateRelease,
  isUpdateLaterSnoozeActive,
  UPDATE_LATER_SNOOZE_MS,
} from './availability';

const releases: WhatsNewRelease[] = [
  {
    id: '2026-12-v2-0',
    version: '2.0',
    date: '2026-12-20',
    title: 'A new look, notes, and family birthdays',
    summary:
      'Enzuna has a paper look, dated notes on each profile, and birthdays for partners, kids, and pets.',
    highlights: ['Paper look'],
    minAppVersion: '2.0',
    prominent: true,
  },
  {
    id: '2026-11-v1-6',
    version: '1.6',
    date: '2026-11-19',
    title: 'Recently updated, and a People list that stays open',
    summary: 'Recently updated follows the edits you actually made.',
    highlights: ['People stays open'],
    minAppVersion: '1.6',
  },
];

test('findAvailableUpdateRelease returns the newer catalog release for an older install', () => {
  const update = findAvailableUpdateRelease(releases, '1.6');
  assert.equal(update?.version, '2.0');
  assert.equal(update?.title, 'A new look, notes, and family birthdays');
});

test('findAvailableUpdateRelease returns null when the install is already current', () => {
  assert.equal(findAvailableUpdateRelease(releases, '2.0'), null);
  assert.equal(findAvailableUpdateRelease(releases, '2.1'), null);
});

test('findAvailableUpdateRelease ignores unparseable installed versions', () => {
  assert.equal(findAvailableUpdateRelease(releases, ''), null);
  assert.equal(findAvailableUpdateRelease(releases, 'beta'), null);
});

test('isUpdateLaterSnoozeActive hides the same version for three days', () => {
  const nowMs = Date.parse('2026-12-20T12:00:00.000Z');
  const snooze = { version: '2.0', atMs: nowMs - UPDATE_LATER_SNOOZE_MS + 1000 };
  assert.equal(isUpdateLaterSnoozeActive(snooze, '2.0', nowMs), true);
  assert.equal(
    isUpdateLaterSnoozeActive(
      { version: '2.0', atMs: nowMs - UPDATE_LATER_SNOOZE_MS },
      '2.0',
      nowMs,
    ),
    false,
  );
});

test('isUpdateLaterSnoozeActive does not hide a newer available version', () => {
  const nowMs = Date.parse('2026-12-20T12:00:00.000Z');
  assert.equal(
    isUpdateLaterSnoozeActive({ version: '2.0', atMs: nowMs }, '2.1', nowMs),
    false,
  );
});
