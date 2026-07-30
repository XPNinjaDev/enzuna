import {
  base64SizeBytes,
  validateFeedbackAttachments,
  validateFeedbackMessage,
  validateReplyEmail,
} from './feedback-validation';

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message);
}

assert(validateFeedbackMessage('') === 'Please write at least 10 characters.', 'empty message');
assert(validateFeedbackMessage('   short   ') === 'Please write at least 10 characters.', 'short message');
assert(validateFeedbackMessage('This is long enough feedback.') === null, 'valid message');
assert(
  validateFeedbackMessage('x'.repeat(2001)) === 'Please keep your message under 2000 characters.',
  'too long',
);

assert(validateReplyEmail('') === null, 'empty reply email');
assert(validateReplyEmail('bad@') !== null, 'invalid reply email');
assert(validateReplyEmail('good@example.com') === null, 'valid reply email');

const tinyPngBase64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

assert(validateFeedbackAttachments([]) === null, 'empty attachments');
assert(
  validateFeedbackAttachments([
    {
      fileName: 'shot.png',
      mimeType: 'image/png',
      content: tinyPngBase64,
    },
  ]) === null,
  'valid attachment',
);
assert(
  validateFeedbackAttachments([
    {
      fileName: 'bad.txt',
      mimeType: 'text/plain',
      content: tinyPngBase64,
    },
  ]) !== null,
  'invalid attachment mime type',
);
assert(base64SizeBytes(tinyPngBase64) > 0, 'base64 size');

console.log('feedback tests passed');
