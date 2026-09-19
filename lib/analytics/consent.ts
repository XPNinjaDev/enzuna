import AsyncStorage from '@react-native-async-storage/async-storage';
import type { PostHog } from 'posthog-react-native';

const ANALYTICS_SHARING_KEY = '@enzuna/analytics_sharing_enabled';

/** Opt-out model: enabled unless the user explicitly turned sharing off. */
export async function getAnalyticsSharingEnabled(): Promise<boolean> {
  const value = await AsyncStorage.getItem(ANALYTICS_SHARING_KEY);
  if (value === null) return true;
  return value === 'true';
}

export async function setAnalyticsSharingEnabled(enabled: boolean): Promise<void> {
  await AsyncStorage.setItem(ANALYTICS_SHARING_KEY, enabled ? 'true' : 'false');
}

export async function applyAnalyticsConsent(posthog: PostHog): Promise<void> {
  const enabled = await getAnalyticsSharingEnabled();
  if (enabled) {
    posthog.optIn();
  } else {
    posthog.optOut();
  }
}

export async function setAnalyticsSharingPreference(
  posthog: PostHog,
  enabled: boolean,
): Promise<void> {
  await setAnalyticsSharingEnabled(enabled);
  if (enabled) {
    posthog.optIn();
  } else {
    posthog.optOut();
  }
}
