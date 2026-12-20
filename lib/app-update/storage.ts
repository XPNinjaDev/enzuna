import AsyncStorage from '@react-native-async-storage/async-storage';

import type { UpdateLaterSnooze } from './availability';

const UPDATE_LATER_KEY = '@enzuna/app_update_later';

export async function loadUpdateLaterSnooze(): Promise<UpdateLaterSnooze | null> {
  try {
    const raw = await AsyncStorage.getItem(UPDATE_LATER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { version?: unknown; atMs?: unknown };
    if (typeof parsed.version !== 'string' || parsed.version.trim().length === 0) {
      return null;
    }
    if (typeof parsed.atMs !== 'number' || !Number.isFinite(parsed.atMs)) {
      return null;
    }
    return { version: parsed.version.trim(), atMs: parsed.atMs };
  } catch {
    return null;
  }
}

export async function saveUpdateLaterSnooze(snooze: UpdateLaterSnooze): Promise<void> {
  await AsyncStorage.setItem(UPDATE_LATER_KEY, JSON.stringify(snooze));
}
