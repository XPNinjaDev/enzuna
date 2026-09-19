export const SENTRY_DSN = process.env.EXPO_PUBLIC_SENTRY_DSN ?? '';

/** Preview/production EAS builds only; disabled locally and without a DSN. */
export function isSentryEnabled(): boolean {
  if (__DEV__) return false;
  if (!SENTRY_DSN) return false;
  return true;
}
