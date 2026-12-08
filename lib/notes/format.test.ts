import assert from 'node:assert/strict';
import test from 'node:test';

import {
  clampNotedOn,
  formatNoteDate,
  notedOnFromTimestamp,
  previewNotes,
  seeAllNotesLabel,
} from './format';

const today = '2026-12-08';

test('preview is the first three notes', () => {
  const notes = ['a', 'b', 'c', 'd'];
  assert.deepEqual(previewNotes(notes), ['a', 'b', 'c']);
  assert.deepEqual(previewNotes(['a', 'b']), ['a', 'b']);
  assert.equal(seeAllNotesLabel(3), null);
  assert.equal(seeAllNotesLabel(2), null);
  assert.equal(seeAllNotesLabel(12), 'See all 12 notes');
});

test('formats note dates as Today, Yesterday, or a calendar date', () => {
  assert.equal(formatNoteDate('2026-12-08', today), 'Today');
  assert.equal(formatNoteDate('2026-12-07', today), 'Yesterday');
  assert.match(formatNoteDate('2026-03-12', today), /March/);
  assert.match(formatNoteDate('2026-03-12', today), /12/);
  assert.match(formatNoteDate('2026-03-12', today), /2026/);
});

test('legacy timestamps keep their calendar day and invalid dates become today', () => {
  assert.equal(notedOnFromTimestamp('2026-03-12 08:00:00', today), '2026-03-12');
  assert.equal(notedOnFromTimestamp('2026-03-12T08:00:00.000Z', today), '2026-03-12');
  assert.equal(notedOnFromTimestamp(null, today), today);
  assert.equal(clampNotedOn('2026-12-09', today), today);
  assert.equal(clampNotedOn('2026-03-12', today), '2026-03-12');
  assert.equal(clampNotedOn('soon', today), today);
});
