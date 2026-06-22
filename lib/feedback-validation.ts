export const MIN_MESSAGE_LENGTH = 10;
export const MAX_MESSAGE_LENGTH = 2000;

export function validateFeedbackMessage(message: string): string | null {
  const trimmed = message.trim();
  if (trimmed.length < MIN_MESSAGE_LENGTH) {
    return `Please write at least ${MIN_MESSAGE_LENGTH} characters.`;
  }
  if (trimmed.length > MAX_MESSAGE_LENGTH) {
    return `Please keep your message under ${MAX_MESSAGE_LENGTH} characters.`;
  }
  return null;
}

export function validateReplyEmail(replyEmail: string): string | null {
  const trimmed = replyEmail.trim();
  if (!trimmed) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return 'Please enter a valid email address.';
  }
  return null;
}
