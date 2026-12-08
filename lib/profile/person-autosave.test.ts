import assert from 'node:assert/strict';

import {
  birthdayAutosavePatch,
  contactAutosavePatch,
  contactSaveShouldReplaceState,
  createAsyncQueue,
  createPersonFieldAutosave,
  DEBOUNCED_PERSON_FIELDS,
  IMMEDIATE_PERSON_FIELDS,
  type PersonAutosaveDeps,
  type Schedule,
} from './person-autosave';

type Entry = { fn: () => void; ms: number; cancelled: boolean };

function createScheduler() {
  const queued: Entry[] = [];
  const schedule: Schedule = (fn, ms) => {
    const entry: Entry = { fn, ms, cancelled: false };
    queued.push(entry);
    return {
      cancel() {
        entry.cancelled = true;
      },
    };
  };
  return {
    schedule,
    queued,
    runDue() {
      const pending = queued.filter((entry) => !entry.cancelled);
      for (const entry of pending) entry.fn();
    },
  };
}

function harness() {
  const calls = {
    contact: 0,
    birthday: [] as ({ day: number; month: number; year: number | null } | null)[],
    nationality: [] as (string | null)[],
    location: [] as (string | null)[],
    relationship: 0,
    checkIn: [] as boolean[],
    firstMet: [] as (string | null)[],
    lastContacted: [] as (string | null)[],
    lastMet: [] as (string | null)[],
    overview: 0,
    related: 0,
    relatedBirthday: [] as string[],
    preference: 0,
    followUp: 0,
    dueDate: [] as (string | null)[],
    recurrence: [] as string[],
  };
  const scheduler = createScheduler();
  const deps: PersonAutosaveDeps = {
    saveContactText: () => {
      calls.contact += 1;
    },
    saveBirthday: (value) => {
      calls.birthday.push(value);
    },
    saveNationality: (value) => {
      calls.nationality.push(value);
    },
    saveLocation: (value) => {
      calls.location.push(value);
    },
    saveRelationship: () => {
      calls.relationship += 1;
    },
    saveCheckIn: (enabled) => {
      calls.checkIn.push(enabled);
    },
    saveFirstMet: (iso) => {
      calls.firstMet.push(iso);
    },
    saveLastContacted: (iso) => {
      calls.lastContacted.push(iso);
    },
    saveLastMet: (iso) => {
      calls.lastMet.push(iso);
    },
    saveOverviewText: () => {
      calls.overview += 1;
    },
    saveRelatedText: () => {
      calls.related += 1;
    },
    saveRelatedBirthday: (personId) => {
      calls.relatedBirthday.push(personId);
    },
    savePreferenceText: () => {
      calls.preference += 1;
    },
    saveFollowUpText: () => {
      calls.followUp += 1;
    },
    saveFollowUpDueDate: (_id, dueDate) => {
      calls.dueDate.push(dueDate);
    },
    saveFollowUpRecurrence: (id) => {
      calls.recurrence.push(id);
    },
  };
  const autosave = createPersonFieldAutosave({ schedule: scheduler.schedule, deps });
  return { calls, scheduler, autosave };
}

const birthday = contactAutosavePatch({
  phones: [{ label: 'mobile', number: '555' }],
  emails: [],
  jobTitle: 'Guide',
  company: null,
  birthdayDay: 2,
  birthdayMonth: 11,
  birthdayYear: null,
});
assert.equal(birthday.birthdayDay, 2);
assert.equal(birthday.birthdayMonth, 11);
assert.equal(birthday.birthdayYear, null);
assert.equal(birthday.jobTitle, 'Guide');
assert.deepEqual(birthdayAutosavePatch(null), {
  birthdayDay: null,
  birthdayMonth: null,
  birthdayYear: null,
});
assert.deepEqual(birthdayAutosavePatch({ day: 14, month: 3, year: 1990 }), {
  birthdayDay: 14,
  birthdayMonth: 3,
  birthdayYear: 1990,
});
assert.equal(
  contactSaveShouldReplaceState({ phones: [{ number: '555' }], emails: [] }, 2, 2),
  true,
);
assert.equal(
  contactSaveShouldReplaceState({ phones: [{ number: '' }], emails: [] }, 2, 2),
  false,
);
assert.equal(
  contactSaveShouldReplaceState({ phones: [], emails: [{ email: ' ' }] }, 2, 2),
  false,
);
assert.equal(
  contactSaveShouldReplaceState({ phones: [], emails: [] }, 3, 2),
  false,
);

{
  const { calls, scheduler, autosave } = harness();
  autosave.onBirthdayChange({ day: 2, month: 11, year: 1969 });
  autosave.onBirthdayChange(null);
  assert.deepEqual(calls.birthday, [{ day: 2, month: 11, year: 1969 }, null]);
  assert.equal(scheduler.queued.length, 0);
}

{
  const { calls, scheduler, autosave } = harness();
  autosave.onNationalityChange('British');
  autosave.onLocationChange('London, United Kingdom');
  autosave.onCheckInChange(false);
  autosave.onFirstMetChange('2020-01-02');
  autosave.onLastContactedChange(null);
  autosave.onLastMetChange('2024-05-01');
  autosave.onRelatedBirthdayChange('rel-1', { day: 1, month: 1, year: null });
  autosave.onFollowUpDueDateChange('fu-1', '2026-10-12');
  autosave.onFollowUpDueDateChange('fu-1', null);
  autosave.onFollowUpRecurrenceChange('fu-1', { kind: 'weekly' });
  assert.deepEqual(calls.nationality, ['British']);
  assert.deepEqual(calls.location, ['London, United Kingdom']);
  assert.deepEqual(calls.checkIn, [false]);
  assert.deepEqual(calls.firstMet, ['2020-01-02']);
  assert.deepEqual(calls.lastContacted, [null]);
  assert.deepEqual(calls.lastMet, ['2024-05-01']);
  assert.deepEqual(calls.relatedBirthday, ['rel-1']);
  assert.deepEqual(calls.dueDate, ['2026-10-12', null]);
  assert.deepEqual(calls.recurrence, ['fu-1']);
  assert.equal(scheduler.queued.length, 0);
  assert.equal(IMMEDIATE_PERSON_FIELDS.length, 11);
}

{
  const { calls, scheduler, autosave } = harness();
  autosave.onContactTextChange();
  autosave.onOverviewTextChange();
  autosave.onRelatedTextChange();
  autosave.onPreferenceTextChange();
  autosave.onFollowUpTextChange();
  autosave.onRelationshipTextChange();
  assert.equal(calls.contact, 0);
  assert.equal(calls.overview, 0);
  assert.equal(calls.related, 0);
  assert.equal(calls.preference, 0);
  assert.equal(calls.followUp, 0);
  assert.equal(calls.relationship, 0);
  assert.equal(scheduler.queued.length, 6);
  scheduler.runDue();
  assert.equal(calls.contact, 1);
  assert.equal(calls.overview, 1);
  assert.equal(calls.related, 1);
  assert.equal(calls.preference, 1);
  assert.equal(calls.followUp, 1);
  assert.equal(calls.relationship, 1);
  assert.equal(DEBOUNCED_PERSON_FIELDS.length, 10);
}

{
  const { calls, scheduler, autosave } = harness();
  autosave.onContactTextChange();
  autosave.onOverviewTextChange();
  autosave.flushContactText();
  autosave.flushOverviewText();
  assert.equal(calls.contact, 1);
  assert.equal(calls.overview, 1);
  scheduler.runDue();
  assert.equal(calls.contact, 1);
  assert.equal(calls.overview, 1);
}

{
  const { calls, scheduler, autosave } = harness();
  autosave.onRelationshipTextChange();
  autosave.flushRelationship();
  assert.equal(calls.relationship, 1);
  scheduler.runDue();
  assert.equal(calls.relationship, 1);
}

{
  const { calls, scheduler, autosave } = harness();
  autosave.onPreferenceTextChange();
  autosave.onFollowUpTextChange();
  autosave.onRelatedTextChange();
  autosave.cancelAllText();
  scheduler.runDue();
  assert.equal(calls.preference, 0);
  assert.equal(calls.followUp, 0);
  assert.equal(calls.related, 0);
}

async function testContactSaveQueue() {
  const enqueue = createAsyncQueue();
  const order: string[] = [];
  let releaseFirst: () => void = () => {};
  const first = enqueue(async () => {
    order.push('first-start');
    await new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });
    order.push('first-end');
  });
  const second = enqueue(async () => {
    order.push('second');
  });
  await Promise.resolve();
  assert.deepEqual(order, ['first-start']);
  releaseFirst();
  await first;
  await second;
  assert.deepEqual(order, ['first-start', 'first-end', 'second']);
}

void testContactSaveQueue().then(() => {
  console.log('person-autosave tests passed');
});
