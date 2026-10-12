import type { ContactFieldPatch } from '../utils/contact-sync';

/** Pause after the last keystroke before a text field is written. */
export const TEXT_AUTOSAVE_DELAY_MS = 400;

export type BirthdayParts = {
  day: number;
  month: number;
  year: number | null;
};

export type ContactAutosaveInput = {
  phones: NonNullable<ContactFieldPatch['phones']>;
  emails: NonNullable<ContactFieldPatch['emails']>;
  jobTitle: string | null;
  company: string | null;
  birthdayDay: number | null;
  birthdayMonth: number | null;
  birthdayYear: number | null;
};

/** Contact save payload. Birthday is always included so a later field save cannot drop it. */
export function contactAutosavePatch(input: ContactAutosaveInput): ContactFieldPatch {
  return {
    phones: input.phones,
    emails: input.emails,
    jobTitle: input.jobTitle,
    company: input.company,
    birthdayDay: input.birthdayDay,
    birthdayMonth: input.birthdayMonth,
    birthdayYear: input.birthdayYear,
  };
}

export function contactSaveShouldReplaceState(
  snapshot: { phones: { number: string }[]; emails: { email: string }[] },
  editEpoch: number,
  epochAtSave: number,
): boolean {
  if (editEpoch !== epochAtSave) return false;
  if (snapshot.phones.some((phone) => !phone.number.trim())) return false;
  if (snapshot.emails.some((email) => !email.email.trim())) return false;
  return true;
}

export function birthdayAutosavePatch(value: BirthdayParts | null): ContactFieldPatch {
  if (!value) {
    return { birthdayDay: null, birthdayMonth: null, birthdayYear: null };
  }
  return {
    birthdayDay: value.day,
    birthdayMonth: value.month,
    birthdayYear: value.year,
  };
}

export type Cancelable = { cancel: () => void };
export type Schedule = (callback: () => void, delayMs: number) => Cancelable;

export function createDebouncedAutosave(options: {
  delayMs: number;
  schedule: Schedule;
  save: () => void | Promise<void>;
}) {
  let pending: Cancelable | null = null;
  let save = options.save;

  return {
    setSave(next: () => void | Promise<void>) {
      save = next;
    },
    onChange() {
      pending?.cancel();
      pending = options.schedule(() => {
        pending = null;
        void save();
      }, options.delayMs);
    },
    flush() {
      if (!pending) return;
      pending.cancel();
      pending = null;
      void save();
    },
    cancel() {
      pending?.cancel();
      pending = null;
    },
  };
}

export type PersonAutosaveDeps = {
  saveContactText: () => void | Promise<void>;
  saveBirthday: (value: BirthdayParts | null) => void | Promise<void>;
  saveNationality: (value: string | null) => void | Promise<void>;
  saveLocation: (value: string | null) => void | Promise<void>;
  saveRelationship: () => void | Promise<void>;
  saveCheckIn: (enabled: boolean) => void | Promise<void>;
  saveFirstMet: (iso: string | null) => void | Promise<void>;
  saveLastContacted: (iso: string | null) => void | Promise<void>;
  saveLastMet: (iso: string | null) => void | Promise<void>;
  saveOverviewText: () => void | Promise<void>;
  saveRelatedText: () => void | Promise<void>;
  saveRelatedBirthday: (personId: string, value: BirthdayParts | null) => void | Promise<void>;
  savePreferenceText: () => void | Promise<void>;
  saveFollowUpText: () => void | Promise<void>;
  saveFollowUpDueDate: (id: string, dueDate: string | null) => void | Promise<void>;
  saveFollowUpRecurrence: (id: string, recurrence: unknown) => void | Promise<void>;
};

/** Fields that already saved as soon as the value changed. */
export const IMMEDIATE_PERSON_FIELDS = [
  'birthday',
  'nationality',
  'currentLocation',
  'relationshipStatus',
  'checkInReminders',
  'firstMetDate',
  'lastContactedDate',
  'lastMetDate',
  'relatedBirthday',
  'followUpDueDate',
  'followUpRecurrence',
] as const;

/** Fields that used to wait for blur. They now save on change after a short pause. */
export const DEBOUNCED_PERSON_FIELDS = [
  'phones',
  'emails',
  'jobTitle',
  'company',
  'howWeMet',
  'lastMetNote',
  'freeformNotes',
  'relatedName',
  'relatedNotes',
  'preference',
  'followUpDescription',
] as const;

export function createAsyncQueue() {
  let tail: Promise<void> = Promise.resolve();
  return function enqueue<T>(job: () => Promise<T>): Promise<T> {
    const run = tail.then(job, job);
    tail = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  };
}

export function createPersonFieldAutosave(options: {
  delayMs?: number;
  schedule: Schedule;
  deps: PersonAutosaveDeps;
}) {
  let deps = options.deps;
  const delayMs = options.delayMs ?? TEXT_AUTOSAVE_DELAY_MS;
  const contactText = createDebouncedAutosave({
    delayMs,
    schedule: options.schedule,
    save: () => deps.saveContactText(),
  });
  const overviewText = createDebouncedAutosave({
    delayMs,
    schedule: options.schedule,
    save: () => deps.saveOverviewText(),
  });
  const relatedText = createDebouncedAutosave({
    delayMs,
    schedule: options.schedule,
    save: () => deps.saveRelatedText(),
  });
  const relationshipText = createDebouncedAutosave({
    delayMs,
    schedule: options.schedule,
    save: () => deps.saveRelationship(),
  });
  const preferenceText = createDebouncedAutosave({
    delayMs,
    schedule: options.schedule,
    save: () => deps.savePreferenceText(),
  });
  const followUpText = createDebouncedAutosave({
    delayMs,
    schedule: options.schedule,
    save: () => deps.saveFollowUpText(),
  });

  return {
    setDeps(next: PersonAutosaveDeps) {
      deps = next;
    },
    onContactTextChange() {
      contactText.onChange();
    },
    flushContactText() {
      contactText.flush();
    },
    onBirthdayChange(value: BirthdayParts | null) {
      void deps.saveBirthday(value);
    },
    onNationalityChange(value: string | null) {
      void deps.saveNationality(value);
    },
    onLocationChange(value: string | null) {
      void deps.saveLocation(value);
    },
    onRelationshipTextChange() {
      relationshipText.onChange();
    },
    flushRelationship() {
      relationshipText.flush();
    },
    onCheckInChange(enabled: boolean) {
      void deps.saveCheckIn(enabled);
    },
    onFirstMetChange(iso: string | null) {
      void deps.saveFirstMet(iso);
    },
    onLastContactedChange(iso: string | null) {
      void deps.saveLastContacted(iso);
    },
    onLastMetChange(iso: string | null) {
      void deps.saveLastMet(iso);
    },
    onOverviewTextChange() {
      overviewText.onChange();
    },
    flushOverviewText() {
      overviewText.flush();
    },
    onRelatedTextChange() {
      relatedText.onChange();
    },
    flushRelatedText() {
      relatedText.flush();
    },
    onRelatedBirthdayChange(personId: string, value: BirthdayParts | null) {
      void deps.saveRelatedBirthday(personId, value);
    },
    onPreferenceTextChange() {
      preferenceText.onChange();
    },
    flushPreferenceText() {
      preferenceText.flush();
    },
    onFollowUpTextChange() {
      followUpText.onChange();
    },
    flushFollowUpText() {
      followUpText.flush();
    },
    onFollowUpDueDateChange(id: string, dueDate: string | null) {
      void deps.saveFollowUpDueDate(id, dueDate);
    },
    onFollowUpRecurrenceChange(id: string, recurrence: unknown) {
      void deps.saveFollowUpRecurrence(id, recurrence);
    },
    cancelAllText() {
      contactText.cancel();
      overviewText.cancel();
      relatedText.cancel();
      relationshipText.cancel();
      preferenceText.cancel();
      followUpText.cancel();
    },
  };
}
