/** Contacts written per transaction so an open profile can read between batches. */
export const CONTACT_SYNC_BATCH_SIZE = 50;

/**
 * People sync on a phone with a few thousand contacts. Each batch is one
 * stretch where taps cannot land, so this stays smaller than a backup restore.
 */
export const INTERACTIVE_SYNC_BATCH_SIZE = 8;

export function chunkItems<T>(items: readonly T[], batchSize: number): T[][] {
  if (items.length === 0) return [];
  const size = batchSize > 0 ? batchSize : items.length;
  const batches: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    batches.push(items.slice(index, index + size));
  }
  return batches;
}

/** Shell device ids are skipped so the empty renamed card is not written back. */
export function contactsSkippingShells<T extends { id?: string }>(
  contacts: readonly T[],
  skipDeviceIds: ReadonlySet<string>,
): T[] {
  return contacts.filter((contact) => !(contact.id && skipDeviceIds.has(contact.id)));
}
