export const MIN_MESSAGE_LENGTH = 10;
export const MAX_MESSAGE_LENGTH = 2000;
export const MAX_FEEDBACK_ATTACHMENTS = 3;
export const MAX_ATTACHMENT_BYTES = 2 * 1024 * 1024;
export const MAX_TOTAL_ATTACHMENT_BYTES = 5 * 1024 * 1024;

export const ALLOWED_ATTACHMENT_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/heic',
  'image/heif',
  'image/webp',
]);

export type FeedbackAttachmentPayload = {
  fileName: string;
  mimeType: string;
  content: string;
};

export function base64SizeBytes(base64: string): number {
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.floor((base64.length * 3) / 4) - padding;
}

export function validateFeedbackAttachments(
  attachments: FeedbackAttachmentPayload[],
): string | null {
  if (attachments.length > MAX_FEEDBACK_ATTACHMENTS) {
    return `You can attach up to ${MAX_FEEDBACK_ATTACHMENTS} images.`;
  }

  let totalBytes = 0;

  for (const attachment of attachments) {
    const mimeType = attachment.mimeType.toLowerCase();
    if (!ALLOWED_ATTACHMENT_MIME_TYPES.has(mimeType)) {
      return 'Only JPEG, PNG, HEIC, and WebP images are supported.';
    }

    const fileName = attachment.fileName.trim();
    if (!fileName || !attachment.content.trim()) {
      return 'One of your images could not be read. Please try again.';
    }

    const sizeBytes = base64SizeBytes(attachment.content);
    if (sizeBytes <= 0) {
      return 'One of your images could not be read. Please try again.';
    }

    if (sizeBytes > MAX_ATTACHMENT_BYTES) {
      return 'Each image must be 2 MB or smaller. Try a smaller screenshot or photo.';
    }

    totalBytes += sizeBytes;
  }

  if (totalBytes > MAX_TOTAL_ATTACHMENT_BYTES) {
    return 'Attached images must total 5 MB or less.';
  }

  return null;
}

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
