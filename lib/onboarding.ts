import { router } from 'expo-router';

import { trackOnboardingCompleted } from '@/lib/analytics/events';
import { setOnboardingComplete } from '@/lib/storage';

export async function completeOnboarding() {
  await setOnboardingComplete();
  trackOnboardingCompleted();
  router.replace('/(tabs)');
}
