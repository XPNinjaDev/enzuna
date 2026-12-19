import assert from 'node:assert/strict';
import test from 'node:test';

import {
  DAY_MS,
  EMPTY_FEEDBACK_PROMPT_STATE,
  FEEDBACK_SUBMISSION_COOLDOWN_DAYS,
  isFeedbackPromptEligible,
  MAX_DISMISSALS,
  MIN_DAYS_SINCE_INSTALL,
  MIN_ENGAGEMENT_COUNT,
  RESPONSE_COOLDOWN_DAYS,
  shouldRequestStoreReview,
  type FeedbackPromptEligibilityInput,
} from './eligibility';

const NOW = Date.parse('2026-12-19T12:00:00Z');
const OLD_INSTALL_ISO = new Date(NOW - (MIN_DAYS_SINCE_INSTALL + 2) * DAY_MS).toISOString();

function baseInput(
  overrides: Partial<FeedbackPromptEligibilityInput> = {},
): FeedbackPromptEligibilityInput {
  return {
    onboardingComplete: true,
    walkthroughActive: false,
    hasProminentWhatsNew: false,
    firstOpenAtIso: OLD_INSTALL_ISO,
    engagementCount: MIN_ENGAGEMENT_COUNT,
    state: { ...EMPTY_FEEDBACK_PROMPT_STATE },
    nowMs: NOW,
    ...overrides,
  };
}

test('eligible when all baseline guardrails are met', () => {
  assert.equal(isFeedbackPromptEligible(baseInput()), true);
});

test('suppressed during onboarding, walkthrough, or when WhatsNew card is active', () => {
  assert.equal(isFeedbackPromptEligible(baseInput({ onboardingComplete: false })), false);
  assert.equal(isFeedbackPromptEligible(baseInput({ walkthroughActive: true })), false);
  assert.equal(isFeedbackPromptEligible(baseInput({ hasProminentWhatsNew: true })), false);
});

test('requires minimum days since install and minimum local engagement', () => {
  const tooNew = new Date(NOW - (MIN_DAYS_SINCE_INSTALL - 1) * DAY_MS).toISOString();
  assert.equal(isFeedbackPromptEligible(baseInput({ firstOpenAtIso: null })), false);
  assert.equal(isFeedbackPromptEligible(baseInput({ firstOpenAtIso: tooNew })), false);
  assert.equal(
    isFeedbackPromptEligible(baseInput({ engagementCount: MIN_ENGAGEMENT_COUNT - 1 })),
    false,
  );
});

test('respects 90-day response cooldown and 60-day feedback submission cooldown', () => {
  assert.equal(
    isFeedbackPromptEligible(
      baseInput({
        state: {
          ...EMPTY_FEEDBACK_PROMPT_STATE,
          lastRespondedAtMs: NOW - (RESPONSE_COOLDOWN_DAYS - 1) * DAY_MS,
          lastResponseOutcome: 'helpful',
        },
      }),
    ),
    false,
  );
  assert.equal(
    isFeedbackPromptEligible(
      baseInput({
        state: {
          ...EMPTY_FEEDBACK_PROMPT_STATE,
          lastRespondedAtMs: NOW - RESPONSE_COOLDOWN_DAYS * DAY_MS,
          lastResponseOutcome: 'helpful',
        },
      }),
    ),
    true,
  );

  assert.equal(
    isFeedbackPromptEligible(
      baseInput({
        state: {
          ...EMPTY_FEEDBACK_PROMPT_STATE,
          lastFeedbackSubmittedAtMs: NOW - (FEEDBACK_SUBMISSION_COOLDOWN_DAYS - 1) * DAY_MS,
        },
      }),
    ),
    false,
  );
  assert.equal(
    isFeedbackPromptEligible(
      baseInput({
        state: {
          ...EMPTY_FEEDBACK_PROMPT_STATE,
          lastFeedbackSubmittedAtMs: NOW - FEEDBACK_SUBMISSION_COOLDOWN_DAYS * DAY_MS,
        },
      }),
    ),
    true,
  );
});

test('waits 90 days after first dismissal and permanently suppresses after second dismissal', () => {
  assert.equal(
    isFeedbackPromptEligible(
      baseInput({
        state: {
          ...EMPTY_FEEDBACK_PROMPT_STATE,
          dismissCount: 1,
          lastDismissedAtMs: NOW - (RESPONSE_COOLDOWN_DAYS - 5) * DAY_MS,
        },
      }),
    ),
    false,
  );
  assert.equal(
    isFeedbackPromptEligible(
      baseInput({
        state: {
          ...EMPTY_FEEDBACK_PROMPT_STATE,
          dismissCount: 1,
          lastDismissedAtMs: NOW - RESPONSE_COOLDOWN_DAYS * DAY_MS,
        },
      }),
    ),
    true,
  );
  assert.equal(
    isFeedbackPromptEligible(
      baseInput({
        state: {
          ...EMPTY_FEEDBACK_PROMPT_STATE,
          dismissCount: MAX_DISMISSALS,
          lastDismissedAtMs: NOW - 365 * DAY_MS,
        },
      }),
    ),
    false,
  );
});

test('shouldRequestStoreReview runs at most once per app version', () => {
  assert.equal(shouldRequestStoreReview(EMPTY_FEEDBACK_PROMPT_STATE, '1.6'), true);
  assert.equal(shouldRequestStoreReview(EMPTY_FEEDBACK_PROMPT_STATE, ''), false);
  assert.equal(
    shouldRequestStoreReview(
      { ...EMPTY_FEEDBACK_PROMPT_STATE, lastStoreReviewVersion: '1.6' },
      '1.6',
    ),
    false,
  );
  assert.equal(
    shouldRequestStoreReview(
      { ...EMPTY_FEEDBACK_PROMPT_STATE, lastStoreReviewVersion: '1.6' },
      '1.7',
    ),
    true,
  );
});
