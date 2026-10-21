export type LocalContactPruneRow = {
  deviceContactId: string;
  hasProfile: boolean;
  /** List membership is notebook data and must survive a missing OS id. */
  hasListMembership?: boolean;
};

/** Address-book shells can be pruned; notebook people must survive a missing OS id. */
export function staleDeviceContactIdsToPrune(
  localRows: LocalContactPruneRow[],
  deviceIds: Set<string>,
): string[] {
  return localRows
    .filter(
      (row) => !deviceIds.has(row.deviceContactId) && !row.hasProfile && !row.hasListMembership,
    )
    .map((row) => row.deviceContactId);
}
