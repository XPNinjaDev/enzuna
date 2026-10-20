import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Application from 'expo-application';
import * as Linking from 'expo-linking';
import type { PostHog } from 'posthog-react-native';
import { Platform } from 'react-native';

import { getAnalyticsSharingEnabled } from '@/lib/analytics/consent';
import { isPostHogEnabled } from '@/lib/analytics/posthog-config';
import { installSourceProperties, pickInstallSource } from '@/lib/analytics/utm';

const INSTALL_SOURCE_CAPTURED_KEY = '@enzuna/install_source_captured';

let captureInFlight: Promise<void> | null = null;

type PlayReferrerRead =
  | { status: 'value'; referrer: string }
  | { status: 'unavailable' }
  | { status: 'retry' };

function referrerErrorCode(error: unknown): string {
  if (!error || typeof error !== 'object' || !('code' in error)) return '';
  return String(error.code);
}

/**
 * Android-only. A missing Play Store (sideload, emulator) is final.
 * Connection failures are retried on a later launch, while the referrer
 * is still available.
 */
async function readPlayReferrer(): Promise<PlayReferrerRead> {
  if (Platform.OS !== 'android') return { status: 'unavailable' };

  try {
    const referrer = await Application.getInstallReferrerAsync();
    return { status: 'value', referrer: referrer ?? '' };
  } catch (error) {
    if (referrerErrorCode(error) === 'ERR_APPLICATION_INSTALL_REFERRER_UNAVAILABLE') {
      return { status: 'unavailable' };
    }
    console.error(error);
    return { status: 'retry' };
  }
}

async function readInitialUrl(): Promise<string | null> {
  try {
    return await Linking.getInitialURL();
  } catch (error) {
    console.error(error);
    return null;
  }
}

/**
 * Capture Play install referrer or link UTM once per install, after analytics
 * consent. Opted-out installs are skipped and can still be captured if sharing
 * is turned on later.
 */
export function captureInstallSource(posthog: PostHog): Promise<void> {
  if (captureInFlight) return captureInFlight;
  captureInFlight = captureInstallSourceOnce(posthog).finally(() => {
    captureInFlight = null;
  });
  return captureInFlight;
}

async function captureInstallSourceOnce(posthog: PostHog): Promise<void> {
  try {
    if (!isPostHogEnabled()) return;
    if (!(await getAnalyticsSharingEnabled())) return;
    if ((await AsyncStorage.getItem(INSTALL_SOURCE_CAPTURED_KEY)) === '1') return;

    await posthog.ready();

    const play = await readPlayReferrer();
    if (play.status === 'retry') return;

    const source = pickInstallSource({
      playReferrer: play.status === 'value' ? play.referrer : null,
      initialUrl: await readInitialUrl(),
    });
    const { event, person } = installSourceProperties(source);

    await posthog.register(person);
    posthog.capture('install_source_captured', {
      ...event,
      $set_once: person,
    });

    await AsyncStorage.setItem(INSTALL_SOURCE_CAPTURED_KEY, '1');
  } catch (error) {
    console.error(error);
  }
}
