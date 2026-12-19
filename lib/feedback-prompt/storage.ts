import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  EMPTY_FEEDBACK_PROMPT_STATE,
  type FeedbackPromptState,
} from './eligibility';

const FEEDBACK_PROMPT_STATE_KEY = '@enzuna/feedback_prompt_state';

function asNullableNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

export async function loadFeedbackPromptState(): Promise<FeedbackPromptState> {
  try {
    const raw = await AsyncStorage.getItem(FEEDBACK_PROMPT_STATE_KEY);
    if (!raw) return { ...EMPTY_FEEDBACK_PROMPT_STATE };
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      lastDismissedAtMs: asNullableNumber(parsed.lastDismissedAtMs),
      lastRespondedAtMs: asNullableNumber(parsed.lastRespondedAtMs),
      lastResponseOutcome:
        parsed.lastResponseOutcome === 'helpful' || parsed.lastResponseOutcome === 'improve'
          ? parsed.lastResponseOutcome
          : null,
      lastFeedbackSubmittedAtMs: asNullableNumber(parsed.lastFeedbackSubmittedAtMs),
      dismissCount:
        typeof parsed.dismissCount === 'number' &&
        Number.isInteger(parsed.dismissCount) &&
        parsed.dismissCount >= 0
          ? parsed.dismissCount
          : 0,
      lastStoreReviewVersion:
        typeof parsed.lastStoreReviewVersion === 'string' &&
        parsed.lastStoreReviewVersion.trim().length > 0
          ? parsed.lastStoreReviewVersion.trim()
          : null,
    };
  } catch {
    return { ...EMPTY_FEEDBACK_PROMPT_STATE };
  }
}

async function saveFeedbackPromptState(state: FeedbackPromptState): Promise<void> {
  await AsyncStorage.setItem(FEEDBACK_PROMPT_STATE_KEY, JSON.stringify(state));
}

export async function recordFeedbackPromptDismissed(nowMs = Date.now()): Promise<FeedbackPromptState> {
  const current = await loadFeedbackPromptState();
  const next: FeedbackPromptState = {
    ...current,
    lastDismissedAtMs: nowMs,
    dismissCount: current.dismissCount + 1,
  };
  await saveFeedbackPromptState(next);
  return next;
}

export async function recordFeedbackPromptResponded(
  outcome: 'helpful' | 'improve',
  options?: { storeReviewVersion?: string; nowMs?: number },
): Promise<FeedbackPromptState> {
  const current = await loadFeedbackPromptState();
  const next: FeedbackPromptState = {
    ...current,
    lastRespondedAtMs: options?.nowMs ?? Date.now(),
    lastResponseOutcome: outcome,
    lastStoreReviewVersion:
      options?.storeReviewVersion ?? current.lastStoreReviewVersion,
  };
  await saveFeedbackPromptState(next);
  return next;
}

export async function recordFeedbackSubmittedTimestamp(
  nowMs = Date.now(),
): Promise<FeedbackPromptState> {
  const current = await loadFeedbackPromptState();
  const next: FeedbackPromptState = {
    ...current,
    lastFeedbackSubmittedAtMs: nowMs,
  };
  await saveFeedbackPromptState(next);
  return next;
}
