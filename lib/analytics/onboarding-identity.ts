export type OnboardingIdentifyCall = {
  distinctId: string;
  properties: {
    $set_once: {
      onboarding_completed: true;
    };
  };
};

/**
 * Enzuna has no account. After onboarding, identify the PostHog anonymous
 * installation id so the person profile exists, without attaching a name,
 * email, or anything from the notebook.
 */
export function onboardingIdentifyCall(distinctId: string): OnboardingIdentifyCall | null {
  if (distinctId.length === 0) return null;

  return {
    distinctId,
    properties: {
      $set_once: { onboarding_completed: true },
    },
  };
}
