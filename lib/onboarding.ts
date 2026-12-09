import { router, type Href } from 'expo-router';

import { trackOnboardingCompleted } from '@/lib/analytics/events';
import { identifyAfterOnboarding } from '@/lib/analytics/identify';
import { ensureFirstOpenAt } from '@/lib/database/first-open';
import { rescheduleNotificationsInBackground } from '@/lib/notifications';
import {
  clearOnboardingDestination,
  getOnboardingDestination,
  setOnboardingComplete,
  setOnboardingDestination,
  type OnboardingDestination,
} from '@/lib/storage';

let completionDestination: Href | null = null;

export function pendingCompletionDestination(): Href | null {
  return completionDestination;
}

export function clearCompletionDestination(): void {
  completionDestination = null;
}

export async function stageOnboardingDestination(destination: OnboardingDestination): Promise<void> {
  await setOnboardingDestination(destination);
}

export async function resolveOnboardingDestination(): Promise<Href> {
  const stored = await getOnboardingDestination();
  return stored;
}

export async function completeOnboarding(destination?: Href) {
  const href = destination ?? (await getOnboardingDestination());
  completionDestination = href;
  await setOnboardingComplete();
  await ensureFirstOpenAt();
  trackOnboardingCompleted();
  await clearOnboardingDestination();
  router.replace(href);
  void identifyAfterOnboarding();
  rescheduleNotificationsInBackground();
}
