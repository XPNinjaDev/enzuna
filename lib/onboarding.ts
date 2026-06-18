import { router } from 'expo-router';

import { setOnboardingComplete } from '@/lib/storage';

export async function completeOnboarding() {
  await setOnboardingComplete();
  router.replace('/(tabs)');
}
