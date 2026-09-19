import { useEffect } from 'react';

import { trackOnboardingStepViewed, type OnboardingStep } from '@/lib/analytics/events';

export function useTrackOnboardingStep(step: OnboardingStep): void {
  useEffect(() => {
    trackOnboardingStepViewed(step);
  }, [step]);
}
