import { lastTouchIsoDate } from '../utils/dates';

export type PeopleSortMode = 'az' | 'last_met' | 'recent';

export type PeopleSortable = {
  displayName: string;
  updatedAt: string;
  profileUpdatedAt: string | null;
  lastMetDate: string | null;
  lastContactedDate: string | null;
};

/**
 * Recency for People → Recently updated.
 * A person-page edit can land on the profile row or the contact row; the later
 * of the two is the edit. Device sync must not rewrite the contact timestamp
 * when nothing changed, or every unedited person ties and the list falls back
 * to address-book order.
 */
export function personRecency(
  profileUpdatedAt: string | null | undefined,
  updatedAt: string | null | undefined,
): string {
  const profile = profileUpdatedAt ?? '';
  const contact = updatedAt ?? '';
  return profile > contact ? profile : contact;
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
    sorted.sort((a, b) =>
      personRecency(b.profileUpdatedAt, b.updatedAt).localeCompare(
        personRecency(a.profileUpdatedAt, a.updatedAt),
      ),
    );
  } else {
    sorted.sort((a, b) =>
      a.displayName.localeCompare(b.displayName, undefined, { sensitivity: 'base' }),
    );
  }
  return sorted;
}
