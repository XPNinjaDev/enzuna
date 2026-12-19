import { validateReplyEmail } from './feedback-validation';

export type UpdatesSubscribeSource = 'whats_new' | 'feedback' | 'settings';

export const MAX_UPDATES_EMAIL_LENGTH = 254;

export function normalizeUpdatesEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validateUpdatesEmail(email: string): string | null {
  const trimmed = email.trim();
  if (!trimmed) {
    return 'Please enter your email address.';
  }
  if (trimmed.length > MAX_UPDATES_EMAIL_LENGTH) {
    return 'Please enter a valid email address.';
  }
  return validateReplyEmail(trimmed);
}
