import AsyncStorage from '@react-native-async-storage/async-storage';

import { getOrCreateFeedbackDeviceId } from '@/lib/feedback';
import {
  normalizeUpdatesEmail,
  type UpdatesSubscribeSource,
  validateUpdatesEmail,
} from '@/lib/updates-subscribe-validation';

const UPDATES_SUBSCRIBED_KEY = '@enzuna/updates_subscribed';

export const UPDATES_SUBSCRIBE_API_URL =
  process.env.EXPO_PUBLIC_UPDATES_SUBSCRIBE_URL ?? '';

export type UpdatesSubscribeErrorCode =
  | 'not_configured'
  | 'validation'
  | 'network'
  | 'rate_limited'
  | 'server';

export class UpdatesSubscribeError extends Error {
  code: UpdatesSubscribeErrorCode;

  constructor(code: UpdatesSubscribeErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

export {
  normalizeUpdatesEmail,
  type UpdatesSubscribeSource,
  validateUpdatesEmail,
} from '@/lib/updates-subscribe-validation';

export async function getUpdatesSubscribed(): Promise<boolean> {
  const value = await AsyncStorage.getItem(UPDATES_SUBSCRIBED_KEY);
  return value === '1';
}

export async function setUpdatesSubscribed(subscribed: boolean): Promise<void> {
  if (subscribed) {
    await AsyncStorage.setItem(UPDATES_SUBSCRIBED_KEY, '1');
  } else {
    await AsyncStorage.removeItem(UPDATES_SUBSCRIBED_KEY);
  }
}

export async function subscribeToUpdates(input: {
  email: string;
  source: UpdatesSubscribeSource;
}): Promise<void> {
  if (!UPDATES_SUBSCRIBE_API_URL) {
    throw new UpdatesSubscribeError(
      'not_configured',
      'Email updates are not configured for this build.',
    );
  }

  const emailError = validateUpdatesEmail(input.email);
  if (emailError) {
    throw new UpdatesSubscribeError('validation', emailError);
  }

  const deviceId = await getOrCreateFeedbackDeviceId();
  const email = normalizeUpdatesEmail(input.email);

  let response: Response;
  try {
    response = await fetch(UPDATES_SUBSCRIBE_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        deviceId,
        source: input.source,
      }),
    });
  } catch {
    throw new UpdatesSubscribeError(
      'network',
      "Couldn't reach the server. Check your connection and try again.",
    );
  }

  if (!response.ok) {
    if (response.status === 400) {
      throw new UpdatesSubscribeError('validation', 'Please enter a valid email address.');
    }
    if (response.status === 429) {
      throw new UpdatesSubscribeError(
        'rate_limited',
        'Too many attempts recently. Please try again in an hour.',
      );
    }
    throw new UpdatesSubscribeError('server', 'Something went wrong. Please try again.');
  }

  await setUpdatesSubscribed(true);
}
