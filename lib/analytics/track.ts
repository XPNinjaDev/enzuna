import { getPostHogClient } from '@/lib/analytics/client';
import { isPostHogEnabled } from '@/lib/analytics/posthog-config';

type EventProperties = Record<string, string | number | boolean>;

export function trackEvent(event: string, properties?: EventProperties): void {
  if (!isPostHogEnabled()) return;

  const posthog = getPostHogClient();
  if (!posthog) return;

  posthog.capture(event, properties);
}
