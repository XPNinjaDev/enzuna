import { compareVersions } from '@/lib/whats-new/feed';
import type { WhatsNewRelease } from '@/lib/whats-new/types';

export const UPDATE_LATER_SNOOZE_MS = 3 * 24 * 60 * 60 * 1000;

export type UpdateLaterSnooze = {
  version: string;
  atMs: number;
};

/**
 * Picks the newest catalog release whose version is ahead of the installed app.
 * Uses the full What's New catalog, including releases gated to a newer minAppVersion.
 */
export function findAvailableUpdateRelease(
  releases: WhatsNewRelease[],
  installedVersion: string | null | undefined,
): WhatsNewRelease | null {
  const installed = installedVersion?.trim() ?? '';
  if (!installed) return null;

  let best: WhatsNewRelease | null = null;
  for (const release of releases) {
    const ahead = compareVersions(release.version, installed);
    if (ahead === null || ahead <= 0) continue;

    if (!best) {
      best = release;
      continue;
    }

    const vsBest = compareVersions(release.version, best.version);
    if (vsBest !== null && vsBest > 0) {
      best = release;
      continue;
    }
    if (vsBest === 0 && release.date > best.date) {
      best = release;
    }
  }

  return best;
}

export function isUpdateLaterSnoozeActive(
  snooze: UpdateLaterSnooze | null,
  availableVersion: string,
  nowMs: number,
  snoozeMs = UPDATE_LATER_SNOOZE_MS,
): boolean {
  if (!snooze) return false;
  const sameVersion = compareVersions(snooze.version, availableVersion);
  if (sameVersion !== 0) return false;
  if (!Number.isFinite(snooze.atMs)) return false;
  return nowMs - snooze.atMs < snoozeMs;
}
