import type { PostHog } from 'posthog-react-native';

import { getPostHogClient } from '@/lib/analytics/client';
import { getAnalyticsSharingEnabled } from '@/lib/analytics/consent';
import { onboardingIdentifyCall } from '@/lib/analytics/onboarding-identity';
import { isPostHogEnabled } from '@/lib/analytics/posthog-config';
import { isOnboardingComplete } from '@/lib/storage';

/**
 * Call PostHog identify once this installation has finished onboarding.
 * Safe to call on later launches and when analytics is turned back on.
 * Failures stay inside analytics and do not block onboarding.
 */
export async function identifyAfterOnboarding(client?: PostHog | null): Promise<void> {
  try {
    if (!isPostHogEnabled()) return;
    if (!(await getAnalyticsSharingEnabled())) return;
    if (!(await isOnboardingComplete())) return;

    const posthog = client ?? getPostHogClient();
    if (!posthog) return;

    await posthog.ready();
    const call = onboardingIdentifyCall(posthog.getDistinctId());
    if (!call) return;

    posthog.identify(call.distinctId, call.properties);
  } catch (error) {
    console.error(error);
  }
}
