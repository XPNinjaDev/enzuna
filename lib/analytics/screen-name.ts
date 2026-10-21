/** File segment for `app/person/[id].tsx`. `useSegments` keeps this literal. */
const PERSON_ID_SEGMENT = '[id]';

/**
 * PostHog screen name for the current route.
 *
 * `usePathname` substitutes the contact id, so each person was a separate
 * screen. The profile route groups under `/person`. Static routes such as
 * `/person/recurrence` keep their pathname.
 */
export function analyticsScreenName(pathname: string, segments: readonly string[]): string {
  const personIndex = segments.lastIndexOf('person');
  if (
    personIndex !== -1 &&
    segments[personIndex + 1] === PERSON_ID_SEGMENT &&
    personIndex + 2 === segments.length
  ) {
    return '/person';
  }

  const listIndex = segments.lastIndexOf('list');
  if (listIndex !== -1 && segments[listIndex + 1] === PERSON_ID_SEGMENT) {
    if (segments[listIndex + 2] === 'add-people') return '/list/add-people';
    if (listIndex + 2 === segments.length) return '/list';
  }

  return pathname;
}
