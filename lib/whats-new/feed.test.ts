import assert from 'node:assert/strict';
import test from 'node:test';

import {
  compareVersions,
  filterReleasesForAppVersion,
  FRESH_INSTALL_WINDOW_MS,
  isFetchDue,
  isFreshInstall,
  parseWhatsNewPayload,
  resolveWhatsNewState,
  WHATS_NEW_REFRESH_INTERVAL_MS,
} from './feed';
import type { WhatsNewRelease } from './types';

const sampleReleases: WhatsNewRelease[] = [
  {
    id: '2026-12-v1-6',
    version: '1.6',
    date: '2026-12-19',
    title: 'Linked family & custom lists',
    summary: 'Connect family members to their own profiles.',
    highlights: ['Link family members', 'Organize custom lists'],
    minAppVersion: '1.6',
    prominent: true,
    feedbackTopic: 'Whats new: v1.6',
  },
  {
    id: '2026-10-v1-5',
    version: '1.5',
    date: '2026-10-15',
    title: 'Notebook backups',
    summary: 'Export and import local backups.',
    highlights: ['Local JSON backup'],
    prominent: false,
  },
  {
    id: '2027-01-v1-7',
    version: '1.7',
    date: '2027-01-05',
    title: 'Future release',
    summary: 'Only for 1.7 and up.',
    highlights: ['Upcoming'],
    minAppVersion: '1.7',
    prominent: true,
  },
];

test('compareVersions handles multi-digit and partial semver', () => {
  assert.equal(compareVersions('1.6', '1.6.0'), 0);
  assert.equal(compareVersions('1.6', '1.10'), -1);
  assert.equal(compareVersions('2.0', '1.9.9'), 1);
  assert.equal(compareVersions('v1.6.1', '1.6'), 1);
  assert.equal(compareVersions('unknown', '1.6'), null);
});

test('parseWhatsNewPayload validates and deduplicates releases', () => {
  assert.equal(parseWhatsNewPayload(null), null);
  assert.equal(parseWhatsNewPayload({ releases: [] }), null);
  assert.equal(parseWhatsNewPayload({ releases: [{ id: 'bad' }] }), null);

  const parsed = parseWhatsNewPayload({
    releases: [
      sampleReleases[0],
      { ...sampleReleases[0], title: 'Duplicate ID ignored' },
      { id: '', version: '1.0', date: '2026-01-01', title: 'Bad', summary: 'Bad', highlights: [] },
      sampleReleases[1],
    ],
  });
  assert.ok(parsed);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].id, '2026-12-v1-6');
  assert.equal(parsed[1].id, '2026-10-v1-5');
});

test('filterReleasesForAppVersion gates by minAppVersion and maxAppVersion and sorts newest first', () => {
  const for16 = filterReleasesForAppVersion(
    [sampleReleases[1], sampleReleases[2], sampleReleases[0]],
    '1.6',
  );
  assert.deepEqual(
    for16.map((r) => r.id),
    ['2026-12-v1-6', '2026-10-v1-5'],
  );

  const withMax: WhatsNewRelease[] = [
    { ...sampleReleases[1], maxAppVersion: '1.5' },
    sampleReleases[0],
  ];
  const filteredMax = filterReleasesForAppVersion(withMax, '1.6');
  assert.deepEqual(
    filteredMax.map((r) => r.id),
    ['2026-12-v1-6'],
  );
});

test('isFreshInstall detects installs within 24h', () => {
  const now = Date.parse('2026-12-19T12:00:00Z');
  assert.equal(isFreshInstall(null, now), true);
  assert.equal(isFreshInstall('2026-12-19T00:00:00Z', now), true);
  assert.equal(isFreshInstall(new Date(now - FRESH_INSTALL_WINDOW_MS).toISOString(), now), false);
});

test('resolveWhatsNewState seeds lastSeenId on fresh install and hides badge/banner', () => {
  const now = Date.parse('2026-12-19T12:00:00Z');
  const filtered = filterReleasesForAppVersion(sampleReleases, '1.6');

  const fresh = resolveWhatsNewState({
    releases: filtered,
    lastSeenId: null,
    dismissedBannerId: null,
    firstOpenAtIso: '2026-12-19T10:00:00Z',
    nowMs: now,
  });
  assert.equal(fresh.shouldSeedLastSeenId, '2026-12-v1-6');
  assert.equal(fresh.hasUnread, false);
  assert.equal(fresh.prominentBannerRelease, null);
});

test('resolveWhatsNewState surfaces unread dot and prominent banner for existing users', () => {
  const now = Date.parse('2026-12-19T12:00:00Z');
  const filtered = filterReleasesForAppVersion(sampleReleases, '1.6');

  const existing = resolveWhatsNewState({
    releases: filtered,
    lastSeenId: '2026-10-v1-5',
    dismissedBannerId: null,
    firstOpenAtIso: '2026-10-20T10:00:00Z',
    nowMs: now,
  });
  assert.equal(existing.shouldSeedLastSeenId, null);
  assert.equal(existing.hasUnread, true);
  assert.equal(existing.prominentBannerRelease?.id, '2026-12-v1-6');

  const dismissed = resolveWhatsNewState({
    releases: filtered,
    lastSeenId: '2026-10-v1-5',
    dismissedBannerId: '2026-12-v1-6',
    firstOpenAtIso: '2026-10-20T10:00:00Z',
    nowMs: now,
  });
  assert.equal(dismissed.hasUnread, true);
  assert.equal(dismissed.prominentBannerRelease, null);

  const seen = resolveWhatsNewState({
    releases: filtered,
    lastSeenId: '2026-12-v1-6',
    dismissedBannerId: null,
    firstOpenAtIso: '2026-10-20T10:00:00Z',
    nowMs: now,
  });
  assert.equal(seen.hasUnread, false);
  assert.equal(seen.prominentBannerRelease, null);
});

test('isFetchDue throttles remote refreshes to 12 hours', () => {
  const now = Date.parse('2026-12-19T12:00:00Z');
  assert.equal(isFetchDue(null, now), true);
  assert.equal(isFetchDue(now - 60_000, now), false);
  assert.equal(isFetchDue(now - WHATS_NEW_REFRESH_INTERVAL_MS, now), true);
});
