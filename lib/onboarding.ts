import { router, type Href } from 'expo-router';

import { trackOnboardingCompleted } from '@/lib/analytics/events';
import { identifyAfterOnboarding } from '@/lib/analytics/identify';
import { setOnboardingComplete } from '@/lib/storage';

let completionDestination: Href | null = null;

export function pendingCompletionDestination(): Href | null {
  return completionDestination;
}

export function clearCompletionDestination(): void {
  completionDestination = null;
}

export async function completeOnboarding(destination: Href = '/(tabs)') {
  completionDestination = destination;
  await setOnboardingComplete();
  await identifyAfterOnboarding();
  trackOnboardingCompleted();
  router.replace(destination);
}
