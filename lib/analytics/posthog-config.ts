export const POSTHOG_API_KEY = process.env.EXPO_PUBLIC_POSTHOG_KEY ?? '';
export const POSTHOG_HOST =
  process.env.EXPO_PUBLIC_POSTHOG_HOST ?? 'https://eu.i.posthog.com';

/** Preview/production EAS builds only; disabled locally and without a project key. */
export function isPostHogEnabled(): boolean {
  if (__DEV__) return false;
  if (!POSTHOG_API_KEY) return false;
  return true;
}
