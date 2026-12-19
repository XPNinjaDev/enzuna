export const DAY_MS = 24 * 60 * 60 * 1000;

export const MIN_DAYS_SINCE_INSTALL = 10;
export const MIN_ENGAGEMENT_COUNT = 3;
export const RESPONSE_COOLDOWN_DAYS = 90;
export const FEEDBACK_SUBMISSION_COOLDOWN_DAYS = 60;
export const MAX_DISMISSALS = 2;

export type FeedbackPromptState = {
  lastDismissedAtMs: number | null;
  lastRespondedAtMs: number | null;
  lastResponseOutcome: 'helpful' | 'improve' | null;
  lastFeedbackSubmittedAtMs: number | null;
  dismissCount: number;
  lastStoreReviewVersion: string | null;
};

export const EMPTY_FEEDBACK_PROMPT_STATE: FeedbackPromptState = {
  lastDismissedAtMs: null,
  lastRespondedAtMs: null,
  lastResponseOutcome: null,
  lastFeedbackSubmittedAtMs: null,
  dismissCount: 0,
  lastStoreReviewVersion: null,
};

export type FeedbackPromptEligibilityInput = {
  onboardingComplete: boolean;
  walkthroughActive: boolean;
  hasProminentWhatsNew: boolean;
  firstOpenAtIso: string | null;
  engagementCount: number;
  state: FeedbackPromptState;
  nowMs: number;
};

export function isFeedbackPromptEligible(input: FeedbackPromptEligibilityInput): boolean {
  if (!input.onboardingComplete) return false;
  if (input.walkthroughActive) return false;
  if (input.hasProminentWhatsNew) return false;

  if (input.state.dismissCount >= MAX_DISMISSALS) return false;
  if (input.engagementCount < MIN_ENGAGEMENT_COUNT) return false;

  if (!input.firstOpenAtIso) return false;
  const firstOpenMs = Date.parse(input.firstOpenAtIso);
  if (!Number.isFinite(firstOpenMs)) return false;
  if (input.nowMs - firstOpenMs < MIN_DAYS_SINCE_INSTALL * DAY_MS) return false;

  if (
    input.state.lastRespondedAtMs !== null &&
    input.nowMs - input.state.lastRespondedAtMs < RESPONSE_COOLDOWN_DAYS * DAY_MS
  ) {
    return false;
  }

  if (
    input.state.lastDismissedAtMs !== null &&
    input.nowMs - input.state.lastDismissedAtMs < RESPONSE_COOLDOWN_DAYS * DAY_MS
  ) {
    return false;
  }

  if (
    input.state.lastFeedbackSubmittedAtMs !== null &&
    input.nowMs - input.state.lastFeedbackSubmittedAtMs <
      FEEDBACK_SUBMISSION_COOLDOWN_DAYS * DAY_MS
  ) {
    return false;
  }

  return true;
}

export function shouldRequestStoreReview(
  state: FeedbackPromptState,
  appVersion: string | null | undefined,
): boolean {
  const version = appVersion?.trim() ?? '';
  if (!version) return false;
  return state.lastStoreReviewVersion !== version;
}
