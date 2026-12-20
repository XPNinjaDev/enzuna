import * as Application from 'expo-application';
import Constants from 'expo-constants';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';

import { useWhatsNew } from '@/lib/whats-new/useWhatsNew';
import type { WhatsNewRelease } from '@/lib/whats-new/types';

import {
  findAvailableUpdateRelease,
  isUpdateLaterSnoozeActive,
  type UpdateLaterSnooze,
} from './availability';
import { loadUpdateLaterSnooze, saveUpdateLaterSnooze } from './storage';
import { openPlayStoreListing } from './store';

function getInstalledAppVersion(): string {
  return Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? '';
}

export function useAppUpdate(): {
  availableRelease: WhatsNewRelease | null;
  updateNow: () => Promise<void>;
  updateLater: () => Promise<void>;
} {
  const { loaded, catalogReleases } = useWhatsNew();
  const [snooze, setSnooze] = useState<UpdateLaterSnooze | null>(null);
  const [snoozeLoaded, setSnoozeLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadUpdateLaterSnooze()
      .then((stored) => {
        if (!cancelled) {
          setSnooze(stored);
          setSnoozeLoaded(true);
        }
      })
      .catch(() => {
        if (!cancelled) setSnoozeLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const availableRelease = useMemo(() => {
    if (!loaded || !snoozeLoaded) return null;
    if (Platform.OS !== 'android') return null;
    const found = findAvailableUpdateRelease(catalogReleases, getInstalledAppVersion());
    if (!found) return null;
    if (isUpdateLaterSnoozeActive(snooze, found.version, Date.now())) return null;
    return found;
  }, [catalogReleases, loaded, snooze, snoozeLoaded]);

  const updateNow = useCallback(async () => {
    await openPlayStoreListing();
  }, []);

  const updateLater = useCallback(async () => {
    if (!availableRelease) return;
    const next = { version: availableRelease.version, atMs: Date.now() };
    setSnooze(next);
    await saveUpdateLaterSnooze(next);
  }, [availableRelease]);

  return { availableRelease, updateNow, updateLater };
}
