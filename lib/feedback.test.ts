import {
  base64SizeBytes,
  MAX_TOPIC_LENGTH,
  feedbackMessagePlaceholder,
  normalizeFeedbackTopic,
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

assert(normalizeFeedbackTopic(undefined) === undefined, 'empty topic');
assert(normalizeFeedbackTopic('   ') === undefined, 'blank topic');
assert(
  normalizeFeedbackTopic('  Whats new:\n v1.6  ') === 'Whats new: v1.6',
  'trimmed whitespace topic',
);
assert(
  normalizeFeedbackTopic(['First topic', 'Second']) === 'First topic',
  'array topic picks first',
);
assert(
  normalizeFeedbackTopic('a'.repeat(MAX_TOPIC_LENGTH + 20))?.length === MAX_TOPIC_LENGTH,
  'topic truncated to max length',
);

assert(
  feedbackMessagePlaceholder(undefined) === "What's on your mind?",
  'default feedback placeholder',
);
assert(
  feedbackMessagePlaceholder('improve') === 'What can we improve?',
  'improve intent uses tailored placeholder',
);
assert(
  feedbackMessagePlaceholder(['improve']) === 'What can we improve?',
  'array improve intent uses tailored placeholder',
);
assert(
  feedbackMessagePlaceholder('helpful') === "What's on your mind?",
  'helpful intent keeps the default placeholder',
);

console.log('feedback tests passed');
