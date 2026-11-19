import { lastTouchIsoDate } from '../utils/dates';

export type PeopleSortMode = 'az' | 'last_met' | 'recent';

export type PeopleSortable = {
  displayName: string;
  updatedAt: string;
  profileUpdatedAt: string | null;
  lastMetDate: string | null;
  lastContactedDate: string | null;
};

/** How long a run of contact timestamps can be and still count as one sync pass. */
const SYNC_CLUSTER_WINDOW_MS = 120_000;
/** A pass that rewrites this many contacts is a sync, not a burst of edits. */
const SYNC_CLUSTER_MIN_COUNT = 30;
/** Smaller books: the whole list sharing that window is the same kind of sync. */
const SYNC_CLUSTER_WHOLE_BOOK = 8;

/**
 * Recency for People → Recently updated.
 * A person-page edit can land on the profile row or the contact row; the later
 * of the two is the edit. A sync that rewrites the whole address book in one
 * short window is not an edit, so those contact timestamps are left out.
 */
export function personRecency(
  profileUpdatedAt: string | null | undefined,
  updatedAt: string | null | undefined,
): string {
  const profile = profileUpdatedAt ?? '';
  const contact = updatedAt ?? '';
  return profile > contact ? profile : contact;
}

export function timestampMillis(value: string | null | undefined): number | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const iso = trimmed.includes('T') ? trimmed : `${trimmed.replace(' ', 'T')}Z`;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? null : ms;
}

/**
 * Newest contact timestamps written together by one address-book sync.
 * Profile edits that happen to fall in the same minutes still count.
 */
export function syncClusterRange(
  people: ReadonlyArray<{ updatedAt: string | null | undefined }>,
): { startMs: number; endMs: number } | null {
  let endMs = Number.NEGATIVE_INFINITY;
  const times: number[] = [];
  for (const person of people) {
    const ms = timestampMillis(person.updatedAt);
    if (ms == null) continue;
    times.push(ms);
    if (ms > endMs) endMs = ms;
  }
  if (times.length === 0) return null;

  const startMs = endMs - SYNC_CLUSTER_WINDOW_MS;
  let count = 0;
  for (const ms of times) {
    if (ms >= startMs && ms <= endMs) count += 1;
  }

  const wholeBook = count >= SYNC_CLUSTER_WHOLE_BOOK && count === people.length;
  if (count >= SYNC_CLUSTER_MIN_COUNT || wholeBook) return { startMs, endMs };
  return null;
}

function contactTimestampForRecency(
  updatedAt: string | null | undefined,
  cluster: { startMs: number; endMs: number } | null,
): string {
  if (!updatedAt || !cluster) return updatedAt ?? '';
  const ms = timestampMillis(updatedAt);
  if (ms != null && ms >= cluster.startMs && ms <= cluster.endMs) return '';
  return updatedAt;
}

/** SQL twin of personRecency. Scalar max() treats NULL as unknown, so this does not. */
export const PEOPLE_RECENCY_SQL = `CASE
  WHEN p.updated_at IS NULL THEN c.updated_at
  WHEN c.updated_at IS NULL THEN p.updated_at
  WHEN p.updated_at > c.updated_at THEN p.updated_at
  ELSE c.updated_at
END`;

export function sortPeople<T extends PeopleSortable>(people: T[], sort: PeopleSortMode): T[] {
  const sorted = [...people];
  if (sort === 'last_met') {
    sorted.sort((a, b) => {
      const aTouch = lastTouchIsoDate(a.lastMetDate, a.lastContactedDate);
      const bTouch = lastTouchIsoDate(b.lastMetDate, b.lastContactedDate);
      if (aTouch && bTouch) return bTouch.localeCompare(aTouch);
      if (aTouch) return -1;
      if (bTouch) return 1;
      return a.displayName.localeCompare(b.displayName, undefined, { sensitivity: 'base' });
    });
  } else if (sort === 'recent') {
    const cluster = syncClusterRange(sorted);
    sorted.sort((a, b) => {
      const byRecency = personRecency(
        b.profileUpdatedAt,
        contactTimestampForRecency(b.updatedAt, cluster),
      ).localeCompare(
        personRecency(a.profileUpdatedAt, contactTimestampForRecency(a.updatedAt, cluster)),
      );
      if (byRecency !== 0) return byRecency;
      return a.displayName.localeCompare(b.displayName, undefined, { sensitivity: 'base' });
    });
  } else {
    sorted.sort((a, b) =>
      a.displayName.localeCompare(b.displayName, undefined, { sensitivity: 'base' }),
    );
  }
  return sorted;
}
