import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

import {
  type FeedbackAttachmentPayload,
  normalizeFeedbackTopic,
  validateFeedbackAttachments,
  validateFeedbackMessage,
  validateReplyEmail,
} from '@/lib/feedback-validation';

const FEEDBACK_DEVICE_ID_KEY = '@enzuna/feedback_device_id';

export const FEEDBACK_API_URL = process.env.EXPO_PUBLIC_FEEDBACK_API_URL ?? '';

export type FeedbackErrorCode =
  | 'not_configured'
  | 'network'
  | 'validation'
  | 'rate_limited'
  | 'server';

export class FeedbackError extends Error {
  code: FeedbackErrorCode;

  constructor(code: FeedbackErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

export {
  ALLOWED_ATTACHMENT_MIME_TYPES,
  MAX_ATTACHMENT_BYTES,
  MAX_FEEDBACK_ATTACHMENTS,
  MAX_TOPIC_LENGTH,
  MAX_TOTAL_ATTACHMENT_BYTES,
  type FeedbackAttachmentPayload,
  feedbackMessagePlaceholder,
  normalizeFeedbackTopic,
  validateFeedbackAttachments,
  validateFeedbackMessage,
  validateReplyEmail,
} from '@/lib/feedback-validation';

function createDeviceId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = Math.floor(Math.random() * 16);
    const value = char === 'x' ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });
}

export async function getOrCreateFeedbackDeviceId(): Promise<string> {
  const existing = await AsyncStorage.getItem(FEEDBACK_DEVICE_ID_KEY);
  if (existing) return existing;

  const deviceId = createDeviceId();
  await AsyncStorage.setItem(FEEDBACK_DEVICE_ID_KEY, deviceId);
  return deviceId;
}

function getAppVersion(): string {
  return Constants.expoConfig?.version ?? 'unknown';
}

function mapApiError(status: number, body: { error?: string }): FeedbackError {
  if (status === 400) {
    return new FeedbackError('validation', 'Please check your message and try again.');
  }
  if (status === 429) {
    return new FeedbackError(
      'rate_limited',
      "You've sent a few messages recently. Please try again in an hour.",
    );
  }
  if (status === 502) {
    return new FeedbackError('server', "We couldn't send your feedback right now. Please try again.");
  }
  return new FeedbackError('server', 'Something went wrong. Please try again.');
}

export async function submitFeedback(input: {
  message: string;
  replyEmail?: string;
  topic?: string;
  attachments?: FeedbackAttachmentPayload[];
}): Promise<void> {
  if (!FEEDBACK_API_URL) {
    throw new FeedbackError('not_configured', 'Feedback is not configured for this build.');
  }

  const messageError = validateFeedbackMessage(input.message);
  if (messageError) {
    throw new FeedbackError('validation', messageError);
  }

  const replyEmail = input.replyEmail?.trim() ?? '';
  const replyEmailError = validateReplyEmail(replyEmail);
  if (replyEmailError) {
    throw new FeedbackError('validation', replyEmailError);
  }

  const attachments = input.attachments ?? [];
  const attachmentsError = validateFeedbackAttachments(attachments);
  if (attachmentsError) {
    throw new FeedbackError('validation', attachmentsError);
  }

  const topic = normalizeFeedbackTopic(input.topic);
  const deviceId = await getOrCreateFeedbackDeviceId();

  let response: Response;
  try {
    response = await fetch(FEEDBACK_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: input.message.trim(),
        replyEmail: replyEmail || undefined,
        topic,
        attachments: attachments.length > 0 ? attachments : undefined,
        deviceId,
        appVersion: getAppVersion(),
        platform: Platform.OS,
      }),
    });
  } catch {
    throw new FeedbackError('network', "Couldn't reach the server. Check your connection and try again.");
  }

  if (!response.ok) {
    let body: { error?: string } = {};
    try {
      body = (await response.json()) as { error?: string };
    } catch {
      // ignore parse errors
    }
    throw mapApiError(response.status, body);
  }
}
