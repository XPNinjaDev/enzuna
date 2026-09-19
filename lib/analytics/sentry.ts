import * as Sentry from '@sentry/react-native';

import { isSentryEnabled, SENTRY_DSN } from '@/lib/analytics/sentry-config';

let initialized = false;

export function initSentry(): void {
  if (initialized || !isSentryEnabled()) return;

  Sentry.init({
    dsn: SENTRY_DSN,
    enabled: true,
    environment: process.env.EAS_BUILD_PROFILE ?? 'production',
    sendDefaultPii: false,
    tracesSampleRate: 0,
  });

  initialized = true;
}

export { Sentry };

/** Throws an unhandled error so Sentry captures it in preview/production builds. */
export function triggerTestCrash(): void {
  throw new Error('Enzuna Sentry test crash');
}
