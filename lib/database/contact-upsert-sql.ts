/**
 * Keep the local primary key stable when device_contact_id was relinked after a
 * phone rename. Upserting with id=deviceId would hit UNIQUE(contacts.id) against
 * the old row while ON CONFLICT(device_contact_id) targets a different key.
 *
 * The other direction collides too: a leftover row can still own id=deviceId
 * while its device_contact_id is something else. The incoming phone contact then
 * needs a fresh local id so the insert does not fail.
 */
export function resolveContactUpsertId(
  deviceId: string,
  localId: string | null | undefined,
  occupiedIds?: Set<string>,
): string {
  if (localId && localId.length > 0) return localId;
  if (!occupiedIds || !occupiedIds.has(deviceId)) {
    occupiedIds?.add(deviceId);
    return deviceId;
  }

  let suffix = 0;
  let candidate = `${deviceId}:local`;
  while (occupiedIds.has(candidate)) {
    suffix += 1;
    candidate = `${deviceId}:local:${suffix}`;
  }
  occupiedIds.add(candidate);
  return candidate;
}

/** Fields compared by the upsert, excluding photo_uri. Photo paths change on every read. */
const STORED_PARAM_INDEXES = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 17, 18, 19] as const;

export function storedContactMatchesUpsert(
  params: readonly (string | number | null)[],
  stored: readonly (string | number | null)[],
): boolean {
  for (const index of STORED_PARAM_INDEXES) {
    const next = params[index] ?? null;
    const current = stored[index] ?? null;
    if (next == null && current == null) continue;
    if (next == null || current == null) return false;
    if (String(next) !== String(current)) return false;
  }
  return true;
}

/**
 * Insert or refresh a device contact.
 * `updated_at` moves only when a stored field actually changes. Photo URIs from
 * the OS are often cache paths that change on every read, so they refresh the
 * column without counting as an edit. An unchanged resync must not make every
 * person look recently updated.
 */
export const UPSERT_CONTACT_SQL = `
  INSERT INTO contacts (
    id, device_contact_id, display_name, first_name, middle_name, last_name,
    phone, email, phones_json, emails_json,
    company, job_title, department, nickname, addresses_json, urls_json,
    photo_uri, birthday_day, birthday_month, birthday_year, updated_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
  ON CONFLICT(device_contact_id) DO UPDATE SET
    display_name = excluded.display_name,
    first_name = excluded.first_name,
    middle_name = excluded.middle_name,
    last_name = excluded.last_name,
    phone = excluded.phone,
    email = excluded.email,
    phones_json = excluded.phones_json,
    emails_json = excluded.emails_json,
    company = excluded.company,
    job_title = excluded.job_title,
    department = excluded.department,
    nickname = excluded.nickname,
    addresses_json = excluded.addresses_json,
    urls_json = excluded.urls_json,
    photo_uri = excluded.photo_uri,
    birthday_day = excluded.birthday_day,
    birthday_month = excluded.birthday_month,
    birthday_year = excluded.birthday_year,
    updated_at = CASE
      WHEN contacts.display_name IS NOT excluded.display_name
        OR contacts.first_name IS NOT excluded.first_name
        OR contacts.middle_name IS NOT excluded.middle_name
        OR contacts.last_name IS NOT excluded.last_name
        OR contacts.phone IS NOT excluded.phone
        OR contacts.email IS NOT excluded.email
        OR contacts.phones_json IS NOT excluded.phones_json
        OR contacts.emails_json IS NOT excluded.emails_json
        OR contacts.company IS NOT excluded.company
        OR contacts.job_title IS NOT excluded.job_title
        OR contacts.department IS NOT excluded.department
        OR contacts.nickname IS NOT excluded.nickname
        OR contacts.addresses_json IS NOT excluded.addresses_json
        OR contacts.urls_json IS NOT excluded.urls_json
        OR contacts.birthday_day IS NOT excluded.birthday_day
        OR contacts.birthday_month IS NOT excluded.birthday_month
        OR contacts.birthday_year IS NOT excluded.birthday_year
      THEN datetime('now')
      ELSE contacts.updated_at
    END
`;
