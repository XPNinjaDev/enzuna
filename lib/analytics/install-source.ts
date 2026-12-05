import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Application from 'expo-application';
import * as Device from 'expo-device';
import * as Linking from 'expo-linking';
import type { PostHog } from 'posthog-react-native';
import { Platform } from 'react-native';

import { getAnalyticsSharingEnabled } from '@/lib/analytics/consent';
import { isInternalTestDevice } from '@/lib/analytics/internal-device';
import { isPostHogEnabled } from '@/lib/analytics/posthog-config';
import {
  isBlankPlayReferrer,
  installSourceProperties,
  pickInstallSource,
  type PlayReferrerStatus,
} from '@/lib/analytics/utm';

const INSTALL_SOURCE_CAPTURED_KEY = '@enzuna/install_source_captured';

let captureInFlight: Promise<void> | null = null;

type PlayReferrerRead =
  | { status: 'value'; referrer: string }
  | { status: 'unavailable' }
  | { status: 'unsupported' }
  | { status: 'retry' };

const PLAY_REFERRER_ATTEMPTS = 3;
const PLAY_REFERRER_RETRY_MS = 1000;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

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
  if (Platform.OS !== 'android') return { status: 'unsupported' };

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

/**
 * The Play service often fails, or returns an empty string, on the first
 * call right after install. `(not set)` is a finished organic answer.
 * An empty string is retried, then recorded as organic Play.
 */
async function readPlayReferrerForCapture(): Promise<PlayReferrerRead> {
  let latest: PlayReferrerRead = { status: 'retry' };

  for (let attempt = 0; attempt < PLAY_REFERRER_ATTEMPTS; attempt += 1) {
    latest = await readPlayReferrer();
    if (latest.status === 'unavailable' || latest.status === 'unsupported') return latest;
    if (latest.status === 'value' && !isBlankPlayReferrer(latest.referrer)) return latest;
    if (attempt === PLAY_REFERRER_ATTEMPTS - 1) return latest;
    await wait(PLAY_REFERRER_RETRY_MS);
  }

  return latest;
}

function referrerStatus(play: PlayReferrerRead): PlayReferrerStatus {
  if (play.status === 'value') return 'value';
  if (play.status === 'unavailable') return 'unavailable';
  return 'unsupported';
}

async function markInternalTestDevice(posthog: PostHog): Promise<void> {
  if (!isInternalTestDevice({ isDevice: Device.isDevice, modelName: Device.modelName })) return;
  posthog.setPersonProperties({ $internal_or_test_user: true }, undefined, false);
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

    await posthog.ready();
    await markInternalTestDevice(posthog);
    if ((await AsyncStorage.getItem(INSTALL_SOURCE_CAPTURED_KEY)) === '1') return;

    const play = await readPlayReferrerForCapture();
    if (play.status === 'retry') return;

    const source = pickInstallSource({
      playReferrer: play.status === 'value' ? play.referrer : null,
      playReferrerStatus: referrerStatus(play),
      initialUrl: await readInitialUrl(),
    });
    const { event, person } = installSourceProperties(source);

    await posthog.register(person);
    posthog.capture('install_source_captured', {
      ...event,
      $set_once: person,
    });
    await posthog.flush();

    await AsyncStorage.setItem(INSTALL_SOURCE_CAPTURED_KEY, '1');
  } catch (error) {
    console.error(error);
  }
}
