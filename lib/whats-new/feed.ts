import type { WhatsNewRelease } from './types';

export const WHATS_NEW_REFRESH_INTERVAL_MS = 12 * 60 * 60 * 1000;
export const FRESH_INSTALL_WINDOW_MS = 24 * 60 * 60 * 1000;

function parseVersionParts(version: string): number[] | null {
  const cleaned = version.trim().replace(/^v/i, '').split('-')[0] ?? '';
  if (!cleaned) return null;
  const parts = cleaned.split('.');
  if (parts.length === 0) return null;
  const nums: number[] = [];
  for (const part of parts) {
    if (!/^\d+$/.test(part)) return null;
    nums.push(Number(part));
  }
  return nums;
}

/**
 * Compares dot-separated numeric app versions (e.g. "1.6" vs "1.10.0").
 * Returns null if either version is not parseable.
 */
export function compareVersions(a: string, b: string): number | null {
  const pa = parseVersionParts(a);
  const pb = parseVersionParts(b);
  if (!pa || !pb) return null;

  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i += 1) {
    const va = pa[i] ?? 0;
    const vb = pb[i] ?? 0;
    if (va < vb) return -1;
    if (va > vb) return 1;
  }
  return 0;
}

function asNonEmptyString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function parseRelease(raw: unknown): WhatsNewRelease | null {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;

  const id = asNonEmptyString(record.id);
  const version = asNonEmptyString(record.version);
  const date = asNonEmptyString(record.date);
  const title = asNonEmptyString(record.title);
  const summary = asNonEmptyString(record.summary);
  if (!id || !version || !date || !title || !summary) return null;

  const rawHighlights = Array.isArray(record.highlights) ? record.highlights : [];
  const highlights = rawHighlights
    .map((item) => asNonEmptyString(item))
    .filter((item): item is string => item !== null);

  const minAppVersion = asNonEmptyString(record.minAppVersion) ?? undefined;
  const maxAppVersion = asNonEmptyString(record.maxAppVersion) ?? undefined;
  const feedbackTopic = asNonEmptyString(record.feedbackTopic) ?? undefined;
  const prominent = record.prominent === true;

  return {
    id,
    version,
    date,
    title,
    summary,
    highlights,
    minAppVersion,
    maxAppVersion,
    prominent,
    feedbackTopic,
  };
}

/**
 * Defensively parses a remote or cached JSON payload.
 * Returns null if the payload is invalid or contains no valid releases.
 */
export function parseWhatsNewPayload(raw: unknown): WhatsNewRelease[] | null {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;
  if (!Array.isArray(record.releases)) return null;

  const seenIds = new Set<string>();
  const releases: WhatsNewRelease[] = [];

  for (const item of record.releases) {
    const parsed = parseRelease(item);
    if (!parsed || seenIds.has(parsed.id)) continue;
    seenIds.add(parsed.id);
    releases.push(parsed);
  }

  return releases.length > 0 ? releases : null;
}

/**
 * Filters releases to those applicable for the installed app version.
 * Preserves newest-first ordering (sorted by ISO date descending when present).
 */
export function filterReleasesForAppVersion(
  releases: WhatsNewRelease[],
  appVersion: string | null | undefined,
): WhatsNewRelease[] {
  const versionStr = appVersion?.trim() ?? '';

  const filtered = releases.filter((release) => {
    if (!versionStr) return true;
    if (release.minAppVersion) {
      const cmp = compareVersions(versionStr, release.minAppVersion);
      if (cmp !== null && cmp < 0) return false;
    }
    if (release.maxAppVersion) {
      const cmp = compareVersions(versionStr, release.maxAppVersion);
      if (cmp !== null && cmp > 0) return false;
    }
    return true;
  });

  return [...filtered].sort((a, b) => b.date.localeCompare(a.date));
}

export function isFreshInstall(
  firstOpenAtIso: string | null | undefined,
  nowMs: number,
  windowMs = FRESH_INSTALL_WINDOW_MS,
): boolean {
  if (!firstOpenAtIso) return true;
  const openedMs = Date.parse(firstOpenAtIso);
  if (!Number.isFinite(openedMs)) return true;
  return nowMs - openedMs < windowMs;
}

export function isFetchDue(
  lastFetchedAtMs: number | null,
  nowMs: number,
  intervalMs = WHATS_NEW_REFRESH_INTERVAL_MS,
): boolean {
  if (lastFetchedAtMs === null || !Number.isFinite(lastFetchedAtMs)) return true;
  return nowMs - lastFetchedAtMs >= intervalMs;
}

export type ResolvedWhatsNewState = {
  releases: WhatsNewRelease[];
  latestRelease: WhatsNewRelease | null;
  shouldSeedLastSeenId: string | null;
  hasUnread: boolean;
  prominentBannerRelease: WhatsNewRelease | null;
};

export function resolveWhatsNewState(input: {
  releases: WhatsNewRelease[];
  lastSeenId: string | null;
  dismissedBannerId: string | null;
  firstOpenAtIso: string | null;
  nowMs: number;
}): ResolvedWhatsNewState {
  const latestRelease = input.releases[0] ?? null;
  if (!latestRelease) {
    return {
      releases: [],
      latestRelease: null,
      shouldSeedLastSeenId: null,
      hasUnread: false,
      prominentBannerRelease: null,
    };
  }

  // On fresh installs (within 24h) with no seen history yet, seed the latest
  // release as already seen so day-0 users are not greeted with an update badge.
  const shouldSeedLastSeenId =
    input.lastSeenId === null && isFreshInstall(input.firstOpenAtIso, input.nowMs)
      ? latestRelease.id
      : null;

  const effectiveLastSeenId = shouldSeedLastSeenId ?? input.lastSeenId;
  const hasUnread = effectiveLastSeenId !== latestRelease.id;

  const prominentBannerRelease =
    hasUnread &&
    latestRelease.prominent === true &&
    input.dismissedBannerId !== latestRelease.id
      ? latestRelease
      : null;

  return {
    releases: input.releases,
    latestRelease,
    shouldSeedLastSeenId,
    hasUnread,
    prominentBannerRelease,
  };
}

export function formatReleaseDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return isoDate;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date = new Date(year, month, day);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}
