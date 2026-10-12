import { router } from 'expo-router';

import { trackOnboardingCompleted } from '@/lib/analytics/events';
import { identifyAfterOnboarding } from '@/lib/analytics/identify';
import { setOnboardingComplete } from '@/lib/storage';

export async function completeOnboarding() {
  await setOnboardingComplete();
  await identifyAfterOnboarding();
  trackOnboardingCompleted();
  router.replace('/(tabs)');
}
