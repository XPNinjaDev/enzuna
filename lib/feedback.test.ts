import {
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

console.log('feedback tests passed');
