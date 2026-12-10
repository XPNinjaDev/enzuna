export type LocalContactPruneRow = {
  deviceContactId: string;
  hasProfile: boolean;
  /** List membership is notebook data and must survive a missing OS id. */
  hasListMembership?: boolean;
  /** Contacts linked from another person's Family & close ones must survive a missing OS id. */
  hasRelatedLink?: boolean;
};

/** Address-book shells can be pruned; notebook people must survive a missing OS id. */
export function staleDeviceContactIdsToPrune(
  localRows: LocalContactPruneRow[],
  deviceIds: Set<string>,
): string[] {
  return localRows
    .filter(
      (row) =>
        !deviceIds.has(row.deviceContactId) &&
        !row.hasProfile &&
        !row.hasListMembership &&
        !row.hasRelatedLink,
    )
    .map((row) => row.deviceContactId);
}
