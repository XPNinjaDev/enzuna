import assert from 'node:assert/strict';
import test from 'node:test';

import type { FollowUp, PersonProfile } from '../database/profiles';
import { WALKTHROUGH_COPY } from '../walkthrough/copy';
import { hasMeaningfulDetailCounts } from '../walkthrough/meaningful-details';
import {
  areRequiredSetupTasksComplete,
  isFollowUpTaskComplete,
  isLastMetTaskComplete,
  isNoteTaskComplete,
  setupChecklistName,
} from './setup-checklist';

function profile(overrides: Partial<PersonProfile> = {}): PersonProfile {
  return {
    id: 'profile-1',
    contactId: 'contact-1',
    howWeMet: null,
    firstMetDate: null,
    lastMetDate: null,
    lastMetNote: null,
    nationality: null,
    currentLocation: null,
    profession: null,
    relationshipStatus: null,
    birthdayDay: null,
    birthdayMonth: null,
    birthdayYear: null,
    lastContactedDate: null,
    checkInSnoozedUntil: null,
    checkInMuted: false,
    updatedAt: '2026-10-22T08:00:00.000Z',
    ...overrides,
  };
}

function followUp(overrides: Partial<FollowUp> = {}): FollowUp {
  return {
    id: 'follow-up-1',
    profileId: 'profile-1',
    description: '',
    dueDate: null,
    reminderScheduled: true,
    completed: false,
    completedAt: null,
    recurrence: null,
    sortOrder: 0,
    ...overrides,
  };
}

test('uses the explicit first name or display-name fallback', () => {
  assert.equal(setupChecklistName(' Alex ', 'Alex Morgan'), 'Alex');
  assert.equal(setupChecklistName(null, 'Maya Rosen'), 'Maya');
  assert.equal(setupChecklistName(null, '  '), 'this person');
});

test('requires a saved note and Last met date', () => {
  const empty = profile();
  assert.equal(isNoteTaskComplete([]), false);
  assert.equal(isNoteTaskComplete([{ body: '   ' }]), false);
  assert.equal(isLastMetTaskComplete(empty), false);
  assert.equal(areRequiredSetupTasksComplete(empty, []), false);

  const complete = profile({ lastMetDate: '2026-10-22' });
  const notes = [{ body: 'Remember this' }];
  assert.equal(isNoteTaskComplete(notes), true);
  assert.equal(isLastMetTaskComplete(complete), true);
  assert.equal(areRequiredSetupTasksComplete(complete, notes), true);
});

test('does not count an empty follow-up as complete', () => {
  assert.equal(isFollowUpTaskComplete([followUp()]), false);
  assert.equal(isFollowUpTaskComplete([followUp({ description: 'Send the photos' })]), true);
  assert.equal(isFollowUpTaskComplete([followUp({ dueDate: '2026-10-23' })]), true);
});

test('meaningful-detail counts distinguish a fresh import from a used notebook', () => {
  const empty = {
    profiles: 0,
    relatedPeople: 0,
    lifeEvents: 0,
    preferences: 0,
    followUps: 0,
  };
  assert.equal(hasMeaningfulDetailCounts(empty), false);
  assert.equal(hasMeaningfulDetailCounts({ ...empty, preferences: 1 }), true);
});

test('approved walkthrough copy contains no em dash', () => {
  for (const value of Object.values(WALKTHROUGH_COPY)) {
    assert.equal(value.includes('—'), false, value);
  }
});
