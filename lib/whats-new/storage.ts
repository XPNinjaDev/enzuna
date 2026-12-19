import AsyncStorage from '@react-native-async-storage/async-storage';

import { parseWhatsNewPayload } from './feed';
import type { WhatsNewCache, WhatsNewRelease } from './types';

const CACHE_KEY = '@enzuna/whats_new_cache';
const LAST_SEEN_ID_KEY = '@enzuna/whats_new_last_seen_id';
const DISMISSED_ID_KEY = '@enzuna/whats_new_dismissed_id';

const DEFAULT_FETCH_TIMEOUT_MS = 4000;

export async function loadWhatsNewCache(): Promise<WhatsNewCache | null> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { fetchedAt?: unknown; releases?: unknown };
    if (typeof parsed.fetchedAt !== 'number' || !Number.isFinite(parsed.fetchedAt)) {
      return null;
    }
    const releases = parseWhatsNewPayload({ releases: parsed.releases });
    if (!releases) return null;
    return { fetchedAt: parsed.fetchedAt, releases };
  } catch {
    return null;
  }
}

export async function saveWhatsNewCache(cache: WhatsNewCache): Promise<void> {
  try {
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Non-fatal: cache write failure falls back to bundled releases.
  }
}

export async function getLastSeenWhatsNewId(): Promise<string | null> {
  return AsyncStorage.getItem(LAST_SEEN_ID_KEY);
}

export async function setLastSeenWhatsNewId(id: string): Promise<void> {
  await AsyncStorage.setItem(LAST_SEEN_ID_KEY, id);
}

export async function getDismissedWhatsNewId(): Promise<string | null> {
  return AsyncStorage.getItem(DISMISSED_ID_KEY);
}

export async function setDismissedWhatsNewId(id: string): Promise<void> {
  await AsyncStorage.setItem(DISMISSED_ID_KEY, id);
}

export async function fetchRemoteWhatsNew(
  url: string,
  timeoutMs = DEFAULT_FETCH_TIMEOUT_MS,
): Promise<WhatsNewRelease[] | null> {
  if (!url) return null;

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller?.signal,
    });
    if (!response.ok) return null;
    const json: unknown = await response.json();
    return parseWhatsNewPayload(json);
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}
