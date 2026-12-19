import AsyncStorage from '@react-native-async-storage/async-storage';

import { parseThemePackPayload } from './pack';
import type { ThemePackCache, ThemePackPayload } from './types';

const CACHE_KEY = '@enzuna/theme_pack_cache';
const SEASONAL_ENABLED_KEY = '@enzuna/seasonal_themes_enabled';
const DISMISSED_BANNER_ID_KEY = '@enzuna/theme_pack_dismissed_banner_id';

const DEFAULT_FETCH_TIMEOUT_MS = 4000;

export async function loadThemePackCache(): Promise<ThemePackCache | null> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { fetchedAt?: unknown; payload?: unknown };
    if (typeof parsed.fetchedAt !== 'number' || !Number.isFinite(parsed.fetchedAt)) {
      return null;
    }
    const payload = parseThemePackPayload(parsed.payload);
    if (!payload) return null;
    return { fetchedAt: parsed.fetchedAt, payload };
  } catch {
    return null;
  }
}

export async function saveThemePackCache(cache: ThemePackCache): Promise<void> {
  try {
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Non-fatal: cache write failure falls back to Editorial Paper.
  }
}

export async function getSeasonalThemesEnabled(): Promise<boolean> {
  try {
    const raw = await AsyncStorage.getItem(SEASONAL_ENABLED_KEY);
    if (raw === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

export async function setSeasonalThemesEnabledStorage(enabled: boolean): Promise<void> {
  await AsyncStorage.setItem(SEASONAL_ENABLED_KEY, enabled ? 'true' : 'false');
}

export async function getDismissedThemeBannerId(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(DISMISSED_BANNER_ID_KEY);
  } catch {
    return null;
  }
}

export async function setDismissedThemeBannerId(id: string): Promise<void> {
  await AsyncStorage.setItem(DISMISSED_BANNER_ID_KEY, id);
}

export async function fetchRemoteThemePack(
  url: string,
  timeoutMs = DEFAULT_FETCH_TIMEOUT_MS,
): Promise<ThemePackPayload | null> {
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
    return parseThemePackPayload(json);
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}
