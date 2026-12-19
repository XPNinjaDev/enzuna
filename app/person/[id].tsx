import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useNavigation, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MutableRefObject } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  KeyboardAwareScrollView,
  useKeyboardScroll,
  type KeyboardAwareScrollViewRef,
} from '@/components/ui/KeyboardAwareScrollView';

import { CompletedFollowUpList } from '@/components/ui/CompletedFollowUpList';
import { FollowUpDoneToggle } from '@/components/ui/FollowUpDoneToggle';
import { QuickActionButton } from '@/components/ui/Buttons';
import { ContactListsSheet } from '@/components/people/ContactListsSheet';
import {
  NoteComposer,
  PersonNoteList,
  usePersonNoteComposer,
} from '@/components/people/PersonNotes';
import { ProfileSetupChecklist } from '@/components/profile/ProfileSetupChecklist';
import {
  RelatedPersonPickerSheet,
  type LinkableRelationship,
} from '@/components/profile/RelatedPersonPickerSheet';
import { Avatar } from '@/components/ui/Avatar';
import { ContactFieldsEditor } from '@/components/ui/ContactFieldsEditor';
import { BirthdayPickerField } from '@/components/ui/BirthdayPickerField';
import { DatePickerField } from '@/components/ui/DateFields';
import { LocationPickerField } from '@/components/ui/LocationPickerField';
import { NationalityPickerField } from '@/components/ui/NationalityPickerField';
import { RelationshipStatusPickerField } from '@/components/ui/RelationshipStatusPickerField';
import {
  DashedAddButton,
  CollapsibleSubSection,
  FieldLabel,
  InlineInput,
  RemoveButton,
  SectionCard,
  SubCard,
} from '@/components/ui/SectionCard';
import { ReturnGuideOverlay, useReturnGuide } from '@/components/guide/ReturnGuideOverlay';
import { PlaceholderText, Screen } from '@/components/ui/Screen';
import { theme, type PaperPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/lib/theme-pack/useTheme';
import {
  clearReturnGuide,
  focusReturnGuideFollowUp,
  getReturnGuide,
  setReturnGuideStep,
} from '@/lib/notifications/return-guide';
import { contactReplacementFor, subscribeContactReplacements } from '@/lib/contact-replacements';
import {
  trackPersonProfileOpened,
  trackReminderCreated,
  trackWalkthroughChecklistShown,
  trackWalkthroughFinished,
  trackWalkthroughSkipped,
  trackWalkthroughTaskCompleted,
} from '@/lib/analytics/events';
import {
  birthdayAutosavePatch,
  contactAutosavePatch,
  contactSaveShouldReplaceState,
  createAsyncQueue,
  createPersonFieldAutosave,
  type PersonAutosaveDeps,
} from '@/lib/profile/person-autosave';
import {
  getContactById,
  presentDeviceContactEditor,
  resolveContactAndProfile,
  saveContactFields,
  type ContactRow,
  type PeopleListItem,
} from '@/lib/database/contacts';
import {
  addFollowUp,
  addPreference,
  addRelatedPerson,
  completeFollowUp,
  deleteFollowUp,
  deletePreference,
  deleteRelatedPerson,
  getFullProfile,
  getProfileRelations,
  linkRelatedPerson,
  listRelatedPeople,
  logContactedToday,
  logMetToday,
  setCheckInMuted,
  unlinkRelatedPerson,
  updateFollowUp,
  updatePreference,
  updateProfileFields,
  updateRelatedPerson,
  type FullProfile,
  type FollowUp,
  type Preference,
  type RelatedPerson,
} from '@/lib/database/profiles';
import { listNotes } from '@/lib/database/notes';
import {
  clearTodayFollowUpDismissal,
  recordTodayDismissal,
} from '@/lib/database/today-dismissals';
import {
  ageFromBirthYear,
  formatBirthdayHeader,
  formatPickerDate,
  formatProfileFollowUpCompletedDate,
  addDaysToIso,
  isToday,
  todayIsoDate,
} from '@/lib/utils/dates';
import { describeRecurrence, type RecurrenceRule } from '@/lib/utils/recurrence';
import { setRecurrenceEditSession } from '@/lib/recurrence-edit-store';
import { RecurrencePickerSheet } from '@/components/ui/RecurrencePickerSheet';
import type { PreferenceCategory, RelatedPersonRelationship } from '@/lib/database/types';
import type { StoredEmail, StoredPhone } from '@/lib/utils/contact-sync';
import { getListsForContact, type ContactListSummary } from '@/lib/database/contact-lists';
import { rescheduleNotificationsInBackground } from '@/lib/notifications';
import {
  areRequiredSetupTasksComplete,
  isFollowUpTaskComplete,
  isLastMetTaskComplete,
  isNoteTaskComplete,
  setupChecklistName,
} from '@/lib/profile/setup-checklist';
import {
  completeWalkthrough,
  getWalkthroughState,
  skipWalkthrough,
} from '@/lib/storage';

const RELATIONSHIP_OPTIONS: { value: RelatedPersonRelationship; label: string }[] = [
  { value: 'partner', label: 'Partner' },
  { value: 'parent', label: 'Parent' },
  { value: 'sibling', label: 'Sibling' },
  { value: 'kid', label: 'Kid' },
  { value: 'pet', label: 'Pet' },
  { value: 'other', label: 'Other' },
];

const PREFERENCE_GROUPS: { category: PreferenceCategory; label: string }[] = [
  { category: 'gifts', label: 'Gift ideas' },
  { category: 'topics', label: 'Topics' },
  { category: 'places', label: 'Places' },
  { category: 'avoid', label: 'Avoid' },
];

function relationshipLabel(value: RelatedPersonRelationship): string {
  return RELATIONSHIP_OPTIONS.find((o) => o.value === value)?.label ?? value;
}

function newRelatedCardHeading(
  relationship: RelatedPersonRelationship,
  contact: ContactRow,
): string {
  const shortName =
    contact.firstName?.trim() || contact.displayName.trim().split(/\s+/)[0] || contact.displayName;
  if (relationship === 'partner') return `Add ${shortName}'s partner`;
  if (relationship === 'parent') return `Add ${shortName}'s parent`;
  if (relationship === 'sibling') return `Add ${shortName}'s sibling`;
  if (relationship === 'kid') return `Add ${shortName}'s kid`;
  if (relationship === 'pet') return `Add ${shortName}'s pet`;
  return `Add someone for ${shortName}`;
}

function formatHeroMetaLine(
  contact: ContactRow,
  profile: FullProfile['profile'],
): string | null {
  const parts: string[] = [];

  if (profile.currentLocation?.trim()) {
    const city = profile.currentLocation.trim().split(',')[0]?.trim();
    if (city) parts.push(city);
  }

  const birthdayLabel = formatBirthdayHeader(
    contact.birthdayDay,
    contact.birthdayMonth,
    contact.birthdayYear,
  );
  if (birthdayLabel) {
    const age = ageFromBirthYear(contact.birthdayYear);
    parts.push(age != null ? `Birthday ${birthdayLabel} (${age})` : `Birthday ${birthdayLabel}`);
  }

  if (contact.jobTitle?.trim()) {
    parts.push(contact.jobTitle.trim());
  } else if (contact.company?.trim()) {
    parts.push(contact.company.trim());
  }

  if (parts.length === 0) {
    if (contact.phone?.trim()) parts.push(contact.phone.trim());
    else if (contact.email?.trim()) parts.push(contact.email.trim());
  }

  return parts.length > 0 ? parts.join(' · ') : null;
}

function summarizeFollowUps(activeFollowUps: FollowUp[]): string {
  const first = activeFollowUps.find((item) => item.description.trim().length > 0);
  if (!first) return 'To-dos with reminders';
  const desc = first.description.trim();
  if (!first.dueDate) return desc;
  return `${desc} · ${formatPickerDate(first.dueDate)}`;
}

function relatedPersonDisplayName(person: RelatedPerson): string {
  return (person.linkedContact?.displayName ?? person.name).trim();
}

function summarizeFamily(
  relatedPeople: RelatedPerson[],
  relationshipStatus: string | null | undefined,
): string {
  const named = relatedPeople.filter((p) => relatedPersonDisplayName(p).length > 0);
  if (named.length === 0) return relationshipStatus ?? 'Partner, parents, siblings, kids, pets';
  return named
    .slice(0, 2)
    .map((p) => `${relationshipLabel(p.relationship)}: ${relatedPersonDisplayName(p)}`)
    .join(' · ');
}

function summarizePreferences(preferences: Preference[]): string {
  const values = preferences.map((p) => p.value.trim()).filter(Boolean);
  if (values.length === 0) return 'Gift ideas, topics, places, avoid';
  return values.slice(0, 3).join(', ');
}

function summarizePersonalDetails(contact: ContactRow, profile: FullProfile['profile']): string {
  const parts: string[] = [];
  if (contact.phone?.trim()) parts.push(contact.phone.trim());
  if (contact.email?.trim()) parts.push(contact.email.trim());
  if (profile.nationality?.trim()) parts.push(profile.nationality.trim());
  if (parts.length === 0) return 'Contact info, birthday, nationality, location';
  return parts.slice(0, 2).join(' · ');
}

type FollowUpSnapshot = {
  description: string;
  dueDate: string | null;
  reminderScheduled: boolean;
  completed: boolean;
};

function followUpSnapshot(item: FollowUp): FollowUpSnapshot {
  return {
    description: item.description,
    dueDate: item.dueDate,
    reminderScheduled: item.reminderScheduled,
    completed: item.completed,
  };
}

type RelatedPersonSnapshot = {
  name: string;
  notes: string;
};

type PreferenceSnapshot = {
  value: string;
};

function relatedPersonSnapshot(person: RelatedPerson): RelatedPersonSnapshot {
  return {
    name: person.name,
    notes: person.notes ?? '',
  };
}

function preferenceSnapshot(pref: Preference): PreferenceSnapshot {
  return { value: pref.value };
}

function initRelationBaselines(
  relations: Pick<FullProfile, 'relatedPeople' | 'preferences' | 'followUps'>,
  refs: {
    followUp: MutableRefObject<Map<string, FollowUpSnapshot>>;
    related: MutableRefObject<Map<string, RelatedPersonSnapshot>>;
    preference: MutableRefObject<Map<string, PreferenceSnapshot>>;
  },
) {
  refs.followUp.current = new Map(
    relations.followUps.map((item) => [item.id, followUpSnapshot(item)]),
  );
  refs.related.current = new Map(
    relations.relatedPeople.map((item) => [item.id, relatedPersonSnapshot(item)]),
  );
  refs.preference.current = new Map(
    relations.preferences.map((item) => [item.id, preferenceSnapshot(item)]),
  );
}

type ContactDetailsBaseline = {
  phones: StoredPhone[];
  emails: StoredEmail[];
  jobTitle: string;
  company: string;
  birthdayDay: number | null;
  birthdayMonth: number | null;
  birthdayYear: number | null;
};

type PersonalDetailsBaseline = {
  relationshipStatus: string;
};

function contactDetailsBaseline(contact: ContactRow): ContactDetailsBaseline {
  return {
    phones: contact.phones,
    emails: contact.emails,
    jobTitle: contact.jobTitle ?? '',
    company: contact.company ?? '',
    birthdayDay: contact.birthdayDay,
    birthdayMonth: contact.birthdayMonth,
    birthdayYear: contact.birthdayYear,
  };
}

function contactDetailsDirty(contact: ContactRow, baseline: ContactDetailsBaseline): boolean {
  return (
    JSON.stringify(contact.phones) !== JSON.stringify(baseline.phones) ||
    JSON.stringify(contact.emails) !== JSON.stringify(baseline.emails) ||
    (contact.jobTitle ?? '') !== baseline.jobTitle ||
    (contact.company ?? '') !== baseline.company ||
    contact.birthdayDay !== baseline.birthdayDay ||
    contact.birthdayMonth !== baseline.birthdayMonth ||
    contact.birthdayYear !== baseline.birthdayYear
  );
}

type OverviewBaseline = {
  howWeMet: string;
  lastMetNote: string;
};

function personalDetailsBaseline(
  profile: FullProfile['profile'],
): PersonalDetailsBaseline {
  return {
    relationshipStatus: profile.relationshipStatus ?? '',
  };
}

function overviewBaseline(profile: FullProfile['profile']): OverviewBaseline {
  return {
    howWeMet: profile.howWeMet ?? '',
    lastMetNote: profile.lastMetNote ?? '',
  };
}

/** Keep a space the user just typed when the saved copy only differs by surrounding whitespace. */
function keepTypingText(live: string | null | undefined, saved: string | null | undefined): string | null {
  const liveText = live ?? '';
  const savedText = saved ?? '';
  if (liveText.trim() === savedText.trim()) {
    if (liveText.length === 0) return savedText.length === 0 ? null : savedText;
    return liveText;
  }
  return savedText.length === 0 ? null : savedText;
}

function keepTypingField(live: string, saved: string): string {
  return keepTypingText(live, saved) ?? saved;
}

function contactKeepingInProgressText(live: ContactRow, saved: ContactRow): ContactRow {
  const phones =
    live.phones.length === saved.phones.length
      ? saved.phones.map((phone, index) => {
          const current = live.phones[index];
          return {
            ...phone,
            label: keepTypingField(current?.label ?? '', phone.label),
            number: keepTypingField(current?.number ?? '', phone.number),
          };
        })
      : saved.phones;
  const emails =
    live.emails.length === saved.emails.length
      ? saved.emails.map((email, index) => {
          const current = live.emails[index];
          return {
            ...email,
            label: keepTypingField(current?.label ?? '', email.label),
            email: keepTypingField(current?.email ?? '', email.email),
          };
        })
      : saved.emails;

  return {
    ...saved,
    jobTitle: keepTypingText(live.jobTitle, saved.jobTitle),
    company: keepTypingText(live.company, saved.company),
    phones,
    emails,
    phone: phones[0]?.number ?? saved.phone,
    email: emails[0]?.email ?? saved.email,
  };
}

function displayedPhoneCount(contact: ContactRow): number {
  if (contact.phones.length > 0) return contact.phones.length;
  return contact.phone?.trim() ? 1 : 0;
}

function displayedEmailCount(contact: ContactRow): number {
  if (contact.emails.length > 0) return contact.emails.length;
  return contact.email?.trim() ? 1 : 0;
}

function overviewDirty(profile: FullProfile['profile'], baseline: OverviewBaseline): boolean {
  return (
    (profile.howWeMet ?? '') !== baseline.howWeMet ||
    (profile.lastMetNote ?? '') !== baseline.lastMetNote
  );
}

type PreferencePillProps = {
  pref: Preference;
  groupLabel: string;
  isNew: boolean;
  isDirty: boolean;
  autoFocus?: boolean;
  onChangeText: (text: string) => void;
  onPersist: () => void;
  onRemove: () => void;
  onAutoFocused?: () => void;
};

function PreferencePill({
  pref,
  groupLabel,
  isNew,
  isDirty,
  autoFocus = false,
  onChangeText,
  onPersist,
  onRemove,
  onAutoFocused,
}: PreferencePillProps) {
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);
  const inputRef = useRef<TextInput>(null);
  const keyboardScroll = useKeyboardScroll();
  const isSaved = !isNew && !isDirty;

  useEffect(() => {
    if (!autoFocus) return;
    const frame = requestAnimationFrame(() => {
      inputRef.current?.focus();
      onAutoFocused?.();
    });
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 50);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [autoFocus, onAutoFocused]);

  return (
    <View style={styles.prefPillWrap}>
      <View style={[styles.prefPill, isSaved && styles.prefPillSaved]}>
        <TextInput
          ref={inputRef}
          value={pref.value}
          onChangeText={onChangeText}
          onBlur={onPersist}
          onFocus={() => {
            keyboardScroll?.scrollToFocusedInput(inputRef.current);
          }}
          onSubmitEditing={() => inputRef.current?.blur()}
          returnKeyType="done"
          blurOnSubmit
          placeholder={groupLabel}
          placeholderTextColor={paper.text.tertiary}
          style={[styles.prefPillInput, isSaved && styles.prefPillInputSaved]}
        />
      </View>
      {!isNew ? (
        <Pressable
          style={styles.prefPillRemove}
          onPress={onRemove}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={`Remove ${pref.value || groupLabel}`}>
          <Ionicons name="close-circle" size={18} color={paper.text.tertiary} />
        </Pressable>
      ) : null}
    </View>
  );
}

type RelatedPickerState =
  | { mode: 'add'; relationship: LinkableRelationship }
  | {
      mode: 'link-existing';
      relatedId: string;
      relationship: LinkableRelationship;
      initialQuery: string;
    };

export default function PersonProfileScreen() {
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { id, openFollowUp: openFollowUpParam } = useLocalSearchParams<{
    id: string;
    openFollowUp?: string | string[];
  }>();
  const openFollowUpId = Array.isArray(openFollowUpParam)
    ? openFollowUpParam[0]
    : openFollowUpParam;
  const returnGuide = useReturnGuide();
  const guideForPerson = returnGuide?.contactId === id;
  const guideAddRef = useRef<View>(null);
  const guideWriteRef = useRef<View>(null);
  const guideDateRef = useRef<View>(null);
  const navigation = useNavigation();
  const [contact, setContact] = useState<ContactRow | null>(null);
  const [profileId, setProfileId] = useState<string | null>(null);
  const [data, setData] = useState<FullProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [unsavedFollowUpIds, setUnsavedFollowUpIds] = useState<Set<string>>(() => new Set());
  const [unsavedRelatedIds, setUnsavedRelatedIds] = useState<Set<string>>(() => new Set());
  const [unsavedPreferenceIds, setUnsavedPreferenceIds] = useState<Set<string>>(() => new Set());
  const [focusPreferenceId, setFocusPreferenceId] = useState<string | null>(null);
  const [focusRelatedId, setFocusRelatedId] = useState<string | null>(null);
  const [focusFollowUpId, setFocusFollowUpId] = useState<string | null>(null);
  const [committedContactCounts, setCommittedContactCounts] = useState({
    phones: 0,
    emails: 0,
  });
  const [pushNotice, setPushNotice] = useState<string | null>(null);
  const [recurrenceSheetFollowUpId, setRecurrenceSheetFollowUpId] = useState<string | null>(null);
  const [contactLists, setContactLists] = useState<ContactListSummary[]>([]);
  const [listsSheetOpen, setListsSheetOpen] = useState(false);
  const [relatedPicker, setRelatedPicker] = useState<RelatedPickerState | null>(null);
  const [openedPastFollowUpId, setOpenedPastFollowUpId] = useState<string | null>(
    () => openFollowUpId ?? null,
  );
  const [walkthroughPhase, setWalkthroughPhase] = useState<'hidden' | 'tasks' | 'success'>(
    'hidden',
  );
  const [overviewOpen, setOverviewOpen] = useState(false);
  const [followUpsOpen, setFollowUpsOpen] = useState(Boolean(openFollowUpId));
  const scrollRef = useRef<KeyboardAwareScrollViewRef>(null);

  useEffect(() => {
    if (!guideForPerson || !returnGuide) return;
    setFollowUpsOpen(true);
    const target =
      returnGuide.step === 'write'
        ? guideWriteRef.current
        : returnGuide.step === 'date'
          ? guideDateRef.current
          : guideAddRef.current;
    const timer = setTimeout(() => {
      if (target) scrollRef.current?.scrollToElement(target, { animated: true });
    }, 320);
    return () => clearTimeout(timer);
  }, [guideForPerson, returnGuide]);
  const checklistRef = useRef<View>(null);
  const lastMetRef = useRef<View>(null);
  const router = useRouter();
  const followUpBaselinesRef = useRef<Map<string, FollowUpSnapshot>>(new Map());
  const relatedBaselinesRef = useRef<Map<string, RelatedPersonSnapshot>>(new Map());
  const preferenceBaselinesRef = useRef<Map<string, PreferenceSnapshot>>(new Map());
  const personalDetailsBaselineRef = useRef<PersonalDetailsBaseline | null>(null);
  const contactDetailsBaselineRef = useRef<ContactDetailsBaseline | null>(null);
  const overviewBaselineRef = useRef<OverviewBaseline | null>(null);
  const dataRef = useRef(data);
  const contactRef = useRef(contact);
  const contactEditEpochRef = useRef(0);
  const contactSavedEpochRef = useRef(0);
  const contactRevisionRef = useRef(0);
  const enqueueContactSaveRef = useRef(createAsyncQueue());
  const personAutosaveRef = useRef(
    createPersonFieldAutosave({
      schedule: (callback, delayMs) => {
        const id = setTimeout(callback, delayMs);
        return { cancel: () => clearTimeout(id) };
      },
      deps: {
        saveContactText: () => undefined,
        saveBirthday: () => undefined,
        saveNationality: () => undefined,
        saveLocation: () => undefined,
        saveRelationship: () => undefined,
        saveCheckIn: () => undefined,
        saveFirstMet: () => undefined,
        saveLastContacted: () => undefined,
        saveLastMet: () => undefined,
        saveOverviewText: () => undefined,
        saveRelatedText: () => undefined,
        saveRelatedBirthday: () => undefined,
        savePreferenceText: () => undefined,
        saveFollowUpText: () => undefined,
        saveFollowUpDueDate: () => undefined,
        saveFollowUpRecurrence: () => undefined,
      },
    }),
  );
  const personAutosave = personAutosaveRef.current;
  const unsavedFollowUpIdsRef = useRef(unsavedFollowUpIds);
  const unsavedRelatedIdsRef = useRef(unsavedRelatedIds);
  const unsavedPreferenceIdsRef = useRef(unsavedPreferenceIds);
  const flushPendingEditsRef = useRef<() => Promise<void>>(async () => {});
  const flushingEditsRef = useRef<Promise<void> | null>(null);
  const profileTrackedRef = useRef(false);
  const scrolledToOpenFollowUpRef = useRef<string | null>(null);
  const checklistTrackedRef = useRef(false);
  const walkthroughCompletionBaselineRef = useRef<{
    note: boolean;
    lastMet: boolean;
    followUp: boolean;
  } | null>(null);

  useEffect(() => {
    profileTrackedRef.current = false;
    scrolledToOpenFollowUpRef.current = null;
    checklistTrackedRef.current = false;
    walkthroughCompletionBaselineRef.current = null;
    setOverviewOpen(false);
    setFollowUpsOpen(Boolean(openFollowUpId));
  }, [id, openFollowUpId]);

  useEffect(() => {
    setOpenedPastFollowUpId(openFollowUpId ?? null);
    if (openFollowUpId) setFollowUpsOpen(true);
  }, [id, openFollowUpId]);

  useEffect(() => {
    if (!openFollowUpId || scrolledToOpenFollowUpRef.current === openFollowUpId) {
      return;
    }
    if (!data?.followUps.some((item) => item.id === openFollowUpId)) {
      return;
    }
    scrolledToOpenFollowUpRef.current = openFollowUpId;
    const timeout = setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 100);
    return () => clearTimeout(timeout);
  }, [openFollowUpId, data]);

  useEffect(() => {
    if (loading || !contact || !profileId || profileTrackedRef.current) return;
    profileTrackedRef.current = true;
    trackPersonProfileOpened();
  }, [loading, contact, profileId]);

  useEffect(() => {
    if (!contact) return;
    let cancelled = false;
    getWalkthroughState()
      .then((state) => {
        if (cancelled) return;
        const active = state.status === 'pending' && state.contactId === contact.id;
        setWalkthroughPhase(active ? 'tasks' : 'hidden');
        if (active && !checklistTrackedRef.current) {
          checklistTrackedRef.current = true;
          trackWalkthroughChecklistShown();
        }
      })
      .catch(console.error);
    return () => {
      cancelled = true;
    };
  }, [contact]);

  useEffect(() => {
    if (walkthroughPhase === 'hidden' || !data) {
      walkthroughCompletionBaselineRef.current = null;
      return;
    }
    const completion = {
      note: isNoteTaskComplete(data.notes),
      lastMet: isLastMetTaskComplete(data.profile),
      followUp: isFollowUpTaskComplete(data.followUps),
    };
    const previous = walkthroughCompletionBaselineRef.current;
    if (previous) {
      if (!previous.note && completion.note) trackWalkthroughTaskCompleted('note');
      if (!previous.lastMet && completion.lastMet) trackWalkthroughTaskCompleted('last_met');
      if (!previous.followUp && completion.followUp) trackWalkthroughTaskCompleted('follow_up');
    }
    walkthroughCompletionBaselineRef.current = completion;
  }, [data, walkthroughPhase]);

  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  useEffect(() => {
    contactRef.current = contact;
  }, [contact]);

  useEffect(() => {
    unsavedFollowUpIdsRef.current = unsavedFollowUpIds;
  }, [unsavedFollowUpIds]);

  useEffect(() => {
    unsavedRelatedIdsRef.current = unsavedRelatedIds;
  }, [unsavedRelatedIds]);

  useEffect(() => {
    unsavedPreferenceIdsRef.current = unsavedPreferenceIds;
  }, [unsavedPreferenceIds]);

  const scrollToChecklist = useCallback(() => {
    requestAnimationFrame(() => {
      scrollRef.current?.scrollToElement(checklistRef.current, { animated: true });
    });
    setTimeout(() => {
      scrollRef.current?.scrollToElement(checklistRef.current, { animated: true });
    }, 120);
  }, []);

  const syncContactBaseline = (row: ContactRow) => {
    contactDetailsBaselineRef.current = contactDetailsBaseline(row);
    setCommittedContactCounts({
      phones: displayedPhoneCount(row),
      emails: displayedEmailCount(row),
    });
  };

  const reloadProfileData = useCallback(async () => {
    if (!profileId) return;
    const full = await getFullProfile(profileId);
    if (full) {
      setData(full);
      initRelationBaselines(full, {
        followUp: followUpBaselinesRef,
        related: relatedBaselinesRef,
        preference: preferenceBaselinesRef,
      });
      personalDetailsBaselineRef.current = personalDetailsBaseline(full.profile);
      overviewBaselineRef.current = overviewBaseline(full.profile);
    }
    if (id) {
      const refreshedContact = await getContactById(id);
      if (refreshedContact) {
        setContact(refreshedContact);
        syncContactBaseline(refreshedContact);
      }
    }
  }, [profileId, id]);

  useLayoutEffect(() => {
    const primaryList = contactLists[0]?.name;
    const listBadgeLabel = primaryList
      ? contactLists.length > 1
        ? `${primaryList} +${contactLists.length - 1}`
        : primaryList
      : '+ List';
    navigation.setOptions({
      title: '',
      headerRight: () => (
        <Pressable
          onPress={() => setListsSheetOpen(true)}
          hitSlop={8}
          style={styles.headerListButton}
          accessibilityRole="button"
          accessibilityLabel={primaryList ? `Lists: ${listBadgeLabel}` : 'Add to list'}>
          <Text style={styles.headerListLabel} numberOfLines={1}>
            {listBadgeLabel}
          </Text>
        </Pressable>
      ),
    });
  }, [navigation, contactLists, styles]);

  useEffect(() => {
    if (!id) return;
    const redirect = () => {
      const target = contactReplacementFor(id);
      if (!target || target === id) return;
      router.replace({
        pathname: '/person/[id]',
        params: openFollowUpId ? { id: target, openFollowUp: openFollowUpId } : { id: target },
      });
    };
    redirect();
    return subscribeContactReplacements(redirect);
  }, [id, openFollowUpId, router]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!id) return;
      setLoading(true);
      try {
        const resolved = await resolveContactAndProfile(id);
        if (cancelled) return;
        if (!resolved) {
          if (contactReplacementFor(id)) return;
          setContact(null);
          setData(null);
          setProfileId(null);
          return;
        }
        setContact(resolved.contact);
        syncContactBaseline(resolved.contact);
        setProfileId(resolved.profileId);
        setData({
          profile: resolved.profile,
          notes: [],
          relatedPeople: [],
          preferences: [],
          followUps: [],
        });
        setLoading(false);

        const relations = await getProfileRelations(resolved.profileId);
        if (cancelled) return;
        setData((prev) => (prev ? { ...prev, ...relations } : prev));
        initRelationBaselines(relations, {
          followUp: followUpBaselinesRef,
          related: relatedBaselinesRef,
          preference: preferenceBaselinesRef,
        });
        personalDetailsBaselineRef.current = personalDetailsBaseline(resolved.profile);
        overviewBaselineRef.current = overviewBaseline(resolved.profile);
      } catch (error) {
        console.error(error);
      } finally {
        if (!cancelled && !contactReplacementFor(id)) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const loadContactLists = useCallback(async () => {
    if (!id) return;
    setContactLists(await getListsForContact(id));
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      loadContactLists().catch(console.error);
    }, [loadContactLists]),
  );

  useFocusEffect(
    useCallback(() => {
      if (!profileId) return;
      if (unsavedRelatedIdsRef.current.size > 0) return;
      const currentRelated = dataRef.current?.relatedPeople ?? [];
      const hasDirtyRelated = currentRelated.some((person) => {
        const baseline = relatedBaselinesRef.current.get(person.id);
        if (!baseline) return false;
        return person.name !== baseline.name || (person.notes ?? '') !== baseline.notes;
      });
      if (hasDirtyRelated) return;

      let cancelled = false;
      listRelatedPeople(profileId)
        .then((fresh) => {
          if (cancelled) return;
          setData((prev) => {
            if (!prev) return prev;
            const next = { ...prev, relatedPeople: fresh };
            dataRef.current = next;
            return next;
          });
          relatedBaselinesRef.current = new Map(
            fresh.map((person) => [person.id, relatedPersonSnapshot(person)]),
          );
        })
        .catch(console.error);
      return () => {
        cancelled = true;
      };
    }, [profileId]),
  );

  useFocusEffect(
    useCallback(() => {
      if (!id) return;
      const epoch = contactEditEpochRef.current;
      const revision = contactRevisionRef.current;
      getContactById(id)
        .then((row) => {
          if (!row) return;
          if (contactRevisionRef.current !== revision) return;
          if (contactEditEpochRef.current !== epoch) return;
          if (contactSavedEpochRef.current !== epoch) return;
          setContact(row);
          syncContactBaseline(row);
        })
        .catch(console.error);
    }, [id]),
  );

  const flushPendingEditsOnLeave = () => {
    if (!flushingEditsRef.current) {
      flushingEditsRef.current = flushPendingEditsRef.current().finally(() => {
        flushingEditsRef.current = null;
      });
    }
    return flushingEditsRef.current;
  };

  useFocusEffect(
    useCallback(() => {
      return () => {
        void flushPendingEditsOnLeave();
      };
    }, []),
  );

  useEffect(() => {
    const unsubscribe = navigation.addListener('beforeRemove', () => {
      void flushPendingEditsOnLeave();
    });
    return unsubscribe;
  }, [navigation]);

  const updateData = (updater: (prev: FullProfile) => FullProfile) => {
    setData((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      dataRef.current = next;
      return next;
    });
  };

  const saveField = async (fields: Parameters<typeof updateProfileFields>[1]) => {
    if (!profileId) return;
    await updateProfileFields(profileId, fields);
    if (fields.relationshipStatus !== undefined && personalDetailsBaselineRef.current) {
      personalDetailsBaselineRef.current = {
        ...personalDetailsBaselineRef.current,
        relationshipStatus: fields.relationshipStatus ?? '',
      };
    }
    if (overviewBaselineRef.current) {
      overviewBaselineRef.current = {
        howWeMet:
          fields.howWeMet !== undefined
            ? (fields.howWeMet ?? '')
            : overviewBaselineRef.current.howWeMet,
        lastMetNote:
          fields.lastMetNote !== undefined
            ? (fields.lastMetNote ?? '')
            : overviewBaselineRef.current.lastMetNote,
      };
    }
  };

  const saveContactDetails = async (source?: ContactRow) => {
    const current = source ?? contactRef.current;
    if (!current || !contactDetailsBaselineRef.current) return;

    const phones =
      current.phones.length > 0
        ? current.phones.filter((phone) => phone.number.trim() || phone.label.trim())
        : current.phone
          ? [{ label: 'mobile', number: current.phone, isPrimary: true }]
          : [];
    const emails =
      current.emails.length > 0
        ? current.emails.filter((email) => email.email.trim() || email.label.trim())
        : current.email
          ? [{ label: 'home', email: current.email, isPrimary: true }]
          : [];

    const nextForCompare = {
      ...current,
      phones,
      emails,
      phone: phones[0]?.number ?? null,
      email: emails[0]?.email ?? null,
    };
    if (!contactDetailsDirty(nextForCompare, contactDetailsBaselineRef.current)) return;

    const epoch = contactEditEpochRef.current;
    const { contact: saved, push } = await enqueueContactSaveRef.current(() =>
      saveContactFields(
        current.id,
        contactAutosavePatch({
          phones,
          emails,
          jobTitle: current.jobTitle,
          company: current.company,
          birthdayDay: current.birthdayDay,
          birthdayMonth: current.birthdayMonth,
          birthdayYear: current.birthdayYear,
        }),
      ),
    );

    contactRevisionRef.current += 1;
    const live = contactRef.current ?? current;
    if (saved && contactSaveShouldReplaceState(live, contactEditEpochRef.current, epoch)) {
      const next = contactKeepingInProgressText(live, saved);
      contactRef.current = next;
      setContact(next);
      syncContactBaseline(next);
      contactSavedEpochRef.current = epoch;
    }

    if (!push.pushed) {
      setPushNotice(
        'Saved in Enzuna. Edit this person in Contacts to keep your address book in sync.',
      );
    } else {
      setPushNotice(null);
    }
  };

  const saveContactBirthday = async (
    value: { day: number; month: number; year: number | null } | null,
  ) => {
    const current = contactRef.current;
    if (!current) return;

    const patch = birthdayAutosavePatch(value);
    contactEditEpochRef.current += 1;
    const epoch = contactEditEpochRef.current;
    const next = {
      ...current,
      birthdayDay: patch.birthdayDay ?? null,
      birthdayMonth: patch.birthdayMonth ?? null,
      birthdayYear: patch.birthdayYear ?? null,
    };
    contactRef.current = next;
    setContact(next);

    const { contact: saved, push } = await enqueueContactSaveRef.current(() =>
      saveContactFields(current.id, patch),
    );
    contactRevisionRef.current += 1;
    const liveAfterBirthday = contactRef.current ?? next;
    if (
      saved &&
      contactSaveShouldReplaceState(liveAfterBirthday, contactEditEpochRef.current, epoch)
    ) {
      const kept = contactKeepingInProgressText(liveAfterBirthday, saved);
      contactRef.current = kept;
      setContact(kept);
      syncContactBaseline(kept);
      contactSavedEpochRef.current = epoch;
    }
    if (!push.pushed) {
      setPushNotice(
        'Saved in Enzuna. Edit this person in Contacts to keep your address book in sync.',
      );
    } else {
      setPushNotice(null);
    }
    if (value) {
      trackReminderCreated('birthday');
    }
    rescheduleNotificationsInBackground();
  };

  const handleEditInContacts = async () => {
    if (!contact) return;
    const synced = await presentDeviceContactEditor(contact.deviceContactId);
    if (!synced) return;
    const refreshed = await getContactById(contact.id);
    if (refreshed) {
      contactRevisionRef.current += 1;
      contactEditEpochRef.current += 1;
      contactSavedEpochRef.current = contactEditEpochRef.current;
      contactRef.current = refreshed;
      setContact(refreshed);
      syncContactBaseline(refreshed);
      setPushNotice(null);
    }
  };

  const saveOverviewNotes = async () => {
    const profile = dataRef.current?.profile;
    if (!profile || !overviewBaselineRef.current) return;
    if (!overviewDirty(profile, overviewBaselineRef.current)) return;
    await saveField({
      howWeMet: profile.howWeMet ?? '',
      lastMetNote: profile.lastMetNote ?? '',
    });
  };

  const saveRelationshipStatus = async () => {
    const profile = dataRef.current?.profile;
    if (!profile || !personalDetailsBaselineRef.current) return;
    if ((profile.relationshipStatus ?? '') === personalDetailsBaselineRef.current.relationshipStatus) {
      return;
    }
    await saveField({ relationshipStatus: profile.relationshipStatus ?? '' });
  };

  const removeRelatedPersonLocally = (personId: string) => {
    setData((prev) =>
      prev
        ? { ...prev, relatedPeople: prev.relatedPeople.filter((r) => r.id !== personId) }
        : prev,
    );
    relatedBaselinesRef.current.delete(personId);
    setUnsavedRelatedIds((current) => {
      const next = new Set(current);
      next.delete(personId);
      return next;
    });
  };

  const markRelatedPersonSaved = (person: RelatedPerson) => {
    relatedBaselinesRef.current.set(person.id, relatedPersonSnapshot(person));
    setUnsavedRelatedIds((current) => {
      const next = new Set(current);
      next.delete(person.id);
      unsavedRelatedIdsRef.current = next;
      return next;
    });
  };

  const persistRelatedPerson = async (
    personId: string,
    birthdayPatch?: { day: number | null; month: number | null; year: number | null },
  ) => {
    const person = dataRef.current?.relatedPeople.find((p) => p.id === personId);
    if (!person) return;

    const next = birthdayPatch
      ? {
          ...person,
          birthdayDay: birthdayPatch.day,
          birthdayMonth: birthdayPatch.month,
          birthdayYear: birthdayPatch.year,
        }
      : person;
    const isNew = unsavedRelatedIdsRef.current.has(personId);
    const hasContent =
      Boolean(next.linkedContactId) ||
      next.name.trim().length > 0 ||
      (next.notes ?? '').trim().length > 0 ||
      next.birthdayDay != null;

    if (!hasContent) return;

    const baseline = relatedBaselinesRef.current.get(personId);
    const textUnchanged =
      !isNew &&
      baseline &&
      next.name === baseline.name &&
      (next.notes ?? '') === baseline.notes;
    if (textUnchanged && !birthdayPatch) return;

    await updateRelatedPerson(personId, {
      name: next.name,
      notes: next.notes ?? '',
      birthdayDay: next.birthdayDay,
      birthdayMonth: next.birthdayMonth,
      birthdayYear: next.birthdayYear,
    });
    markRelatedPersonSaved(next);
    if (birthdayPatch || (baseline && next.name !== baseline.name && next.birthdayDay != null)) {
      rescheduleNotificationsInBackground();
    }
  };

  const persistPreference = async (prefId: string) => {
    const pref = dataRef.current?.preferences.find((p) => p.id === prefId);
    if (!pref) return;

    const trimmed = pref.value.trim();
    const isNew = unsavedPreferenceIdsRef.current.has(prefId);

    if (!trimmed) {
      if (isNew) {
        await deletePreference(prefId);
        setData((prev) =>
          prev
            ? { ...prev, preferences: prev.preferences.filter((p) => p.id !== prefId) }
            : prev,
        );
        preferenceBaselinesRef.current.delete(prefId);
        setUnsavedPreferenceIds((current) => {
          const next = new Set(current);
          next.delete(prefId);
          return next;
        });
      }
      return;
    }

    const baseline = preferenceBaselinesRef.current.get(prefId);
    if (!isNew && baseline && pref.value === baseline.value) return;

    await updatePreference(prefId, trimmed);
    preferenceBaselinesRef.current.set(prefId, preferenceSnapshot(pref));
    setUnsavedPreferenceIds((current) => {
      const next = new Set(current);
      next.delete(prefId);
      return next;
    });
  };

  const removeFollowUpLocally = (itemId: string) => {
    setOpenedPastFollowUpId((current) => (current === itemId ? null : current));
    setData((prev) =>
      prev ? { ...prev, followUps: prev.followUps.filter((f) => f.id !== itemId) } : prev,
    );
    followUpBaselinesRef.current.delete(itemId);
    setUnsavedFollowUpIds((current) => {
      const next = new Set(current);
      next.delete(itemId);
      return next;
    });
  };

  const markFollowUpSaved = (item: FollowUp) => {
    followUpBaselinesRef.current.set(item.id, followUpSnapshot(item));
    setUnsavedFollowUpIds((current) => {
      const next = new Set(current);
      next.delete(item.id);
      unsavedFollowUpIdsRef.current = next;
      return next;
    });
  };

  const persistFollowUp = async (itemId: string) => {
    const item = dataRef.current?.followUps.find((f) => f.id === itemId);
    if (!item) return;

    const isNew = unsavedFollowUpIdsRef.current.has(itemId);
    const hasContent = item.description.trim().length > 0 || Boolean(item.dueDate);
    if (!hasContent) return;

    const baseline = followUpBaselinesRef.current.get(itemId);
    if (!isNew && baseline && item.description === baseline.description) return;

    await updateFollowUp(itemId, { description: item.description });
    markFollowUpSaved(item);
    rescheduleNotificationsInBackground();
  };

  const persistAllRelatedText = async () => {
    for (const person of dataRef.current?.relatedPeople ?? []) {
      await persistRelatedPerson(person.id);
    }
  };

  const persistAllPreferenceText = async () => {
    for (const pref of dataRef.current?.preferences ?? []) {
      await persistPreference(pref.id);
    }
  };

  const persistAllFollowUpText = async () => {
    for (const item of dataRef.current?.followUps ?? []) {
      await persistFollowUp(item.id);
    }
  };

  const discardEmptyUnsavedRelatedPeople = async () => {
    for (const id of [...unsavedRelatedIdsRef.current]) {
      const person = dataRef.current?.relatedPeople.find((p) => p.id === id);
      if (!person) continue;
      const hasContent =
        Boolean(person.linkedContactId) ||
        person.name.trim().length > 0 ||
        (person.notes ?? '').trim().length > 0 ||
        person.birthdayDay != null;
      if (hasContent) {
        await persistRelatedPerson(id);
        continue;
      }
      await deleteRelatedPerson(id);
      removeRelatedPersonLocally(id);
    }
  };

  const refreshRelatedPeople = async (targetProfileId: string) => {
    const fresh = await listRelatedPeople(targetProfileId);
    updateData((prev) => ({ ...prev, relatedPeople: fresh }));
    relatedBaselinesRef.current = new Map(
      fresh.map((person) => [person.id, relatedPersonSnapshot(person)]),
    );
  };

  const handlePickerSelectContact = async (
    selected: PeopleListItem,
    options: { reciprocal: boolean },
  ) => {
    if (!profileId || !relatedPicker) return;
    if (relatedPicker.mode === 'add') {
      await addRelatedPerson(profileId, relatedPicker.relationship, {
        linkedContactId: selected.id,
        reciprocal: options.reciprocal,
      });
    } else {
      await persistRelatedPerson(relatedPicker.relatedId);
      await linkRelatedPerson(relatedPicker.relatedId, selected.id, {
        reciprocal: options.reciprocal,
      });
      setUnsavedRelatedIds((current) => {
        if (!current.has(relatedPicker.relatedId)) return current;
        const next = new Set(current);
        next.delete(relatedPicker.relatedId);
        unsavedRelatedIdsRef.current = next;
        return next;
      });
    }
    await refreshRelatedPeople(profileId);
    rescheduleNotificationsInBackground();
    setRelatedPicker(null);
  };

  const handlePickerAddManual = async (name: string) => {
    if (!profileId || !relatedPicker || relatedPicker.mode !== 'add') return;
    const trimmed = name.trim();
    const newId = await addRelatedPerson(profileId, relatedPicker.relationship, {
      name: trimmed,
    });
    await refreshRelatedPeople(profileId);
    if (!trimmed) {
      setUnsavedRelatedIds((current) => {
        const next = new Set(current).add(newId);
        unsavedRelatedIdsRef.current = next;
        return next;
      });
      setFocusRelatedId(newId);
    }
    setRelatedPicker(null);
  };

  const handleUnlinkRelatedPerson = async (person: RelatedPerson) => {
    if (!profileId) return;
    await persistRelatedPerson(person.id);
    await unlinkRelatedPerson(person.id);
    await refreshRelatedPeople(profileId);
    rescheduleNotificationsInBackground();
  };

  const handleOpenLinkedContact = async (linkedContactId: string) => {
    await flushPendingEditsOnLeave();
    router.push({ pathname: '/person/[id]', params: { id: linkedContactId } });
  };

  const discardEmptyUnsavedFollowUps = async () => {
    for (const id of [...unsavedFollowUpIdsRef.current]) {
      const item = dataRef.current?.followUps.find((f) => f.id === id);
      if (!item) continue;
      const hasContent = item.description.trim().length > 0 || Boolean(item.dueDate);
      if (hasContent) {
        await persistFollowUp(id);
        continue;
      }
      await deleteFollowUp(id);
      removeFollowUpLocally(id);
      rescheduleNotificationsInBackground();
    }
  };

  const flushPendingEdits = async () => {
    personAutosave.cancelAllText();
    Keyboard.dismiss();
    await saveContactDetails(contactRef.current ?? undefined);
    await saveOverviewNotes();
    await saveRelationshipStatus();
    for (const person of dataRef.current?.relatedPeople ?? []) {
      await persistRelatedPerson(person.id);
    }
    await discardEmptyUnsavedRelatedPeople();
    for (const item of dataRef.current?.followUps ?? []) {
      await persistFollowUp(item.id);
    }
    await discardEmptyUnsavedFollowUps();
    for (const pref of dataRef.current?.preferences ?? []) {
      await persistPreference(pref.id);
    }
  };
  flushPendingEditsRef.current = flushPendingEdits;

  const isFollowUpDirty = (item: FollowUp) => {
    if (unsavedFollowUpIds.has(item.id)) {
      return item.description.trim().length > 0;
    }
    const baseline = followUpBaselinesRef.current.get(item.id);
    if (!baseline) return false;
    return item.description !== baseline.description;
  };

  const isRelatedPersonDirty = (person: RelatedPerson) => {
    if (unsavedRelatedIds.has(person.id)) {
      return person.name.trim().length > 0 || (person.notes ?? '').trim().length > 0;
    }
    const baseline = relatedBaselinesRef.current.get(person.id);
    if (!baseline) return false;
    return (
      person.name !== baseline.name || (person.notes ?? '') !== baseline.notes
    );
  };

  const isPreferenceDirty = (pref: Preference) => {
    if (unsavedPreferenceIds.has(pref.id)) {
      return true;
    }
    const baseline = preferenceBaselinesRef.current.get(pref.id);
    if (!baseline) return false;
    return pref.value !== baseline.value;
  };

  const autoSaveRelatedBirthday = async (
    person: RelatedPerson,
    value: { day: number; month: number; year: number | null } | null,
  ) => {
    const birthdayDay = value?.day ?? null;
    const birthdayMonth = value?.month ?? null;
    const birthdayYear = value?.year ?? null;
    updateData((prev) => ({
      ...prev,
      relatedPeople: prev.relatedPeople.map((r) =>
        r.id === person.id ? { ...r, birthdayDay, birthdayMonth, birthdayYear } : r,
      ),
    }));
    await persistRelatedPerson(person.id, { day: birthdayDay, month: birthdayMonth, year: birthdayYear });
  };

  const autoSaveFollowUpDueDate = async (item: FollowUp, dueDate: string | null) => {
    // Recurrence needs an anchor date, so clearing the due date also clears the rule.
    const current = dataRef.current?.followUps.find((f) => f.id === item.id) ?? item;
    const recurrence = dueDate ? current.recurrence : null;
    const next = { ...current, dueDate, recurrence };
    updateData((prev) => ({
      ...prev,
      followUps: prev.followUps.map((f) => (f.id === item.id ? next : f)),
    }));

    const hasContent = next.description.trim().length > 0 || Boolean(dueDate);
    if (!hasContent) return;

    await updateFollowUp(item.id, {
      dueDate,
      recurrence,
      description: next.description,
    });
    markFollowUpSaved(next);
    rescheduleNotificationsInBackground();
  };

  const saveFollowUpRecurrence = async (item: FollowUp, recurrence: RecurrenceRule | null) => {
    setData((prev) =>
      prev
        ? {
            ...prev,
            followUps: prev.followUps.map((f) =>
              f.id === item.id ? { ...f, recurrence } : f,
            ),
          }
        : prev,
    );
    await updateFollowUp(item.id, { recurrence });
    rescheduleNotificationsInBackground();
  };

  const openRecurrencePicker = (item: FollowUp) => {
    if (!item.dueDate) return;
    setRecurrenceSheetFollowUpId(item.id);
  };

  const openCustomRecurrence = (item: FollowUp) => {
    setRecurrenceSheetFollowUpId(null);
    setRecurrenceEditSession({
      anchorDate: item.dueDate,
      rule: item.recurrence,
      onDone: (rule) => {
        void personAutosave.onFollowUpRecurrenceChange(item.id, rule);
      },
    });
    router.push('/person/recurrence');
  };

  const toggleFollowUpCompleted = async (item: FollowUp) => {
    if (item.completed) {
      // Reopen a completed follow-up.
      setOpenedPastFollowUpId((current) => (current === item.id ? null : current));
      setData((prev) =>
        prev
          ? {
              ...prev,
              followUps: prev.followUps.map((f) =>
                f.id === item.id ? { ...f, completed: false, completedAt: null } : f,
              ),
            }
          : prev,
      );
      await updateFollowUp(item.id, { completed: false });
      await clearTodayFollowUpDismissal(item.id);
      followUpBaselinesRef.current.set(item.id, followUpSnapshot({ ...item, completed: false, completedAt: null }));
      rescheduleNotificationsInBackground();
      return;
    }

    const result = await completeFollowUp(item.id);
    await recordTodayDismissal('followup_done', item.id);
    if (result.rescheduled) {
      const next = { ...item, dueDate: result.dueDate, recurrence: result.recurrence, completed: false };
      setData((prev) =>
        prev
          ? {
              ...prev,
              followUps: prev.followUps.map((f) => (f.id === item.id ? next : f)),
            }
          : prev,
      );
      followUpBaselinesRef.current.set(item.id, followUpSnapshot(next));
    } else {
      setData((prev) =>
        prev
          ? {
              ...prev,
              followUps: prev.followUps.map((f) =>
                f.id === item.id
                  ? { ...f, completed: true, completedAt: todayIsoDate() }
                  : f,
              ),
            }
          : prev,
      );
      followUpBaselinesRef.current.set(
        item.id,
        followUpSnapshot({ ...item, completed: true, completedAt: todayIsoDate() }),
      );
    }
    rescheduleNotificationsInBackground();
  };

  const handleMetToday = async () => {
    if (!profileId) return;
    await logMetToday(profileId);
    await reloadProfileData();
    rescheduleNotificationsInBackground();
    if (walkthroughPhase === 'tasks') scrollToChecklist();
  };

  const handleContactedToday = async () => {
    if (!profileId) return;
    await logContactedToday(profileId);
    await reloadProfileData();
    rescheduleNotificationsInBackground();
  };

  const saveLastMetDate = async (isoDate: string | null) => {
    if (!profileId) return;
    updateData((prev) => ({ ...prev, profile: { ...prev.profile, lastMetDate: isoDate } }));
    await updateProfileFields(profileId, { lastMetDate: isoDate });
    rescheduleNotificationsInBackground();
    if (isoDate && walkthroughPhase === 'tasks') scrollToChecklist();
  };

  const saveLastContactedDate = async (isoDate: string | null) => {
    if (!profileId) return;
    updateData((prev) => ({ ...prev, profile: { ...prev.profile, lastContactedDate: isoDate } }));
    await updateProfileFields(profileId, { lastContactedDate: isoDate });
    rescheduleNotificationsInBackground();
  };

  const saveFirstMetDate = async (isoDate: string | null) => {
    if (!profileId) return;
    updateData((prev) => ({ ...prev, profile: { ...prev.profile, firstMetDate: isoDate } }));
    await updateProfileFields(profileId, { firstMetDate: isoDate });
    rescheduleNotificationsInBackground();
  };

  const handleCheckInRemindersToggle = async (enabled: boolean) => {
    if (!contact) return;
    setData((prev) =>
      prev
        ? { ...prev, profile: { ...prev.profile, checkInMuted: !enabled } }
        : prev,
    );
    try {
      await setCheckInMuted(contact.id, !enabled);
      if (enabled) {
        trackReminderCreated('checkin');
      }
      await reloadProfileData();
    } catch (err) {
      console.error(err);
      await reloadProfileData();
    }
  };

  useFocusEffect(
    useCallback(() => {
      if (!profileId) return;
      let cancelled = false;
      listNotes(profileId)
        .then((rows) => {
          if (cancelled) return;
          setData((prev) => (prev ? { ...prev, notes: rows } : prev));
        })
        .catch(console.error);
      return () => {
        cancelled = true;
      };
    }, [profileId]),
  );

  const noteComposer = usePersonNoteComposer(profileId, () => {
    void reloadProfileData().then(() => {
      if (walkthroughPhase === 'tasks') scrollToChecklist();
    });
  });

  const handleAddFollowUp = async () => {
    if (!profileId) return;
    await discardEmptyUnsavedFollowUps();
    const newId = await addFollowUp(profileId);
    trackReminderCreated('followup');
    updateData((prev) => ({
      ...prev,
      followUps: [
        ...prev.followUps,
        {
          id: newId,
          profileId,
          description: '',
          dueDate: null,
          reminderScheduled: true,
          completed: false,
          completedAt: null,
          recurrence: null,
          sortOrder: prev.followUps.length,
        },
      ],
    }));
    setUnsavedFollowUpIds((current) => {
      const next = new Set(current).add(newId);
      unsavedFollowUpIdsRef.current = next;
      return next;
    });
    setFocusFollowUpId(newId);
    if (getReturnGuide()?.step === 'add') focusReturnGuideFollowUp(newId);
    requestAnimationFrame(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    });
  };

  const openLastMetTask = () => {
    setOverviewOpen(true);
    setTimeout(() => {
      scrollRef.current?.scrollToElement(lastMetRef.current, { animated: true });
    }, 320);
  };

  const openFollowUpTask = () => {
    setFollowUpsOpen(true);
    setTimeout(() => {
      void handleAddFollowUp();
    }, 80);
  };

  const handleSkipWalkthrough = async () => {
    await skipWalkthrough();
    trackWalkthroughSkipped();
    setWalkthroughPhase('hidden');
  };

  const handleFinishWalkthrough = async () => {
    await completeWalkthrough();
    trackWalkthroughFinished();
    router.replace('/(tabs)');
  };

  const autosaveDeps: PersonAutosaveDeps = {
    saveContactText: () => saveContactDetails(contactRef.current ?? undefined),
    saveBirthday: (value) => saveContactBirthday(value),
    saveNationality: (nationality) => {
      updateData((prev) => ({
        ...prev,
        profile: { ...prev.profile, nationality },
      }));
      return saveField({ nationality: nationality ?? '' });
    },
    saveLocation: (currentLocation) => {
      updateData((prev) => ({
        ...prev,
        profile: { ...prev.profile, currentLocation },
      }));
      return saveField({ currentLocation: currentLocation ?? '' });
    },
    saveRelationship: () => saveRelationshipStatus(),
    saveCheckIn: (enabled) => handleCheckInRemindersToggle(enabled),
    saveFirstMet: (iso) => saveFirstMetDate(iso),
    saveLastContacted: (iso) => saveLastContactedDate(iso),
    saveLastMet: (iso) => saveLastMetDate(iso),
    saveOverviewText: () => saveOverviewNotes(),
    saveRelatedText: () => persistAllRelatedText(),
    saveRelatedBirthday: (personId, value) => {
      const person = dataRef.current?.relatedPeople.find((item) => item.id === personId);
      if (!person) return undefined;
      return autoSaveRelatedBirthday(person, value);
    },
    savePreferenceText: () => persistAllPreferenceText(),
    saveFollowUpText: () => persistAllFollowUpText(),
    saveFollowUpDueDate: (followUpId, dueDate) => {
      const item = dataRef.current?.followUps.find((row) => row.id === followUpId);
      if (!item) return undefined;
      return autoSaveFollowUpDueDate(item, dueDate);
    },
    saveFollowUpRecurrence: (followUpId, recurrence) => {
      const item = dataRef.current?.followUps.find((row) => row.id === followUpId);
      if (!item) return undefined;
      return saveFollowUpRecurrence(item, recurrence as RecurrenceRule | null);
    },
  };
  personAutosave.setDeps(autosaveDeps);

  if (loading) {
    return (
      <Screen>
        <View style={styles.centered}>
          <ActivityIndicator color={paper.navy} />
        </View>
      </Screen>
    );
  }

  if (!contact || !profileId || !data) {
    return (
      <Screen>
        <View style={styles.centered}>
          <PlaceholderText>Contact not found.</PlaceholderText>
        </View>
      </Screen>
    );
  }

  const { profile, notes, relatedPeople, preferences, followUps } = data;
  const activeFollowUps = followUps.filter((f) => !f.completed);
  const pastFollowUps = followUps.filter((f) => f.completed);
  const recurrenceFollowUp =
    recurrenceSheetFollowUpId != null
      ? followUps.find((f) => f.id === recurrenceSheetFollowUpId) ?? null
      : null;
  const heroMetaLine = formatHeroMetaLine(contact, profile);
  const followUpsSummary = summarizeFollowUps(activeFollowUps);
  const familySummary = summarizeFamily(relatedPeople, profile.relationshipStatus);
  const preferencesSummary = summarizePreferences(preferences);
  const personalDetailsSummary = summarizePersonalDetails(contact, profile);
  const metToday = isToday(profile.lastMetDate);
  const contactedToday = isToday(profile.lastContactedDate);
  const noteTaskCompleted = isNoteTaskComplete(notes);
  const lastMetTaskCompleted = isLastMetTaskComplete(profile);
  const followUpTaskCompleted = isFollowUpTaskComplete(followUps);
  const requiredSetupTasksCompleted = areRequiredSetupTasksComplete(profile, notes);
  const checklistName = setupChecklistName(contact.firstName, contact.displayName);

  const renderFollowUpCard = (item: FollowUp, options?: { onCollapse?: () => void }) => {
    const isNew = unsavedFollowUpIds.has(item.id);
    const isDirty = isFollowUpDirty(item);
    const guideItem = guideForPerson && returnGuide?.followUpId === item.id;
    const guideTextReady = guideItem && item.description.trim().length > 0;
    return (
      <SubCard
        key={item.id}
        compact
        completed={item.completed}
        saved={!isDirty && !isNew && !item.completed}>
        <View style={styles.followUpHeader}>
          {!isNew ? (
            <FollowUpDoneToggle
              completed={item.completed}
              onToggle={() => toggleFollowUpCompleted(item)}
              accessibilityLabel={
                item.completed
                  ? `Undo follow-up for ${contact.displayName}`
                  : `Mark follow-up for ${contact.displayName} as done`
              }
            />
          ) : null}
          <View style={styles.followUpHeaderSpacer} />
          {options?.onCollapse ? (
            <Pressable
              onPress={options.onCollapse}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Close follow-up">
              <Ionicons name="chevron-up" size={18} color={paper.text.tertiary} />
            </Pressable>
          ) : null}
          {!isNew ? (
            <RemoveButton
              onPress={async () => {
                await deleteFollowUp(item.id);
                removeFollowUpLocally(item.id);
                rescheduleNotificationsInBackground();
              }}
            />
          ) : null}
        </View>
        <View ref={guideItem ? guideWriteRef : undefined} collapsable={false}>
          <InlineInput
            value={item.description}
            onChangeText={(text) => {
              updateData((prev) => ({
                ...prev,
                followUps: prev.followUps.map((f) =>
                  f.id === item.id ? { ...f, description: text } : f,
                ),
              }));
              personAutosave.onFollowUpTextChange();
            }}
            onBlur={() => personAutosave.flushFollowUpText()}
            autoFocus={focusFollowUpId === item.id}
            onFocus={() => {
              if (focusFollowUpId === item.id) setFocusFollowUpId(null);
            }}
            placeholder="What to follow up on"
            style={styles.compactInput}
            returnKeyType={guideItem && returnGuide?.step === 'write' ? 'next' : undefined}
            onSubmitEditing={
              guideTextReady && returnGuide?.step === 'write'
                ? () => {
                    Keyboard.dismiss();
                    setReturnGuideStep('date');
                  }
                : undefined
            }
          />
          {guideTextReady && returnGuide?.step === 'write' ? (
            <Pressable
              onPress={() => {
                Keyboard.dismiss();
                setReturnGuideStep('date');
              }}
              style={styles.guideNext}
              accessibilityRole="button"
              accessibilityLabel="Next">
              <Text style={styles.guideNextLabel}>Next</Text>
            </Pressable>
          ) : null}
        </View>
        <View ref={guideItem ? guideDateRef : undefined} collapsable={false} style={styles.followUpDateRow}>
          <DatePickerField
            value={item.dueDate}
            onChange={(iso) => {
              void personAutosave.onFollowUpDueDateChange(item.id, iso);
              if (iso && returnGuide?.step === 'date' && returnGuide.followUpId === item.id) {
                clearReturnGuide();
              }
            }}
            onClear={() => {
              void personAutosave.onFollowUpDueDateChange(item.id, null);
            }}
            placeholder="Due date"
          />
        </View>
        {walkthroughPhase !== 'hidden' && !followUpTaskCompleted ? (
          <View style={styles.followUpQuickRow}>
            <Pressable
              style={styles.followUpQuickChip}
              onPress={() => {
                void personAutosave.onFollowUpDueDateChange(
                  item.id,
                  addDaysToIso(todayIsoDate(), 7),
                );
              }}
              accessibilityRole="button"
              accessibilityLabel="Due next week">
              <Text style={styles.followUpQuickChipText}>Next week</Text>
            </Pressable>
            <Pressable
              style={styles.followUpQuickChip}
              onPress={() => {
                void personAutosave.onFollowUpDueDateChange(
                  item.id,
                  addDaysToIso(todayIsoDate(), 30),
                );
              }}
              accessibilityRole="button"
              accessibilityLabel="Due next month">
              <Text style={styles.followUpQuickChipText}>Next month</Text>
            </Pressable>
          </View>
        ) : null}
        <Pressable
          style={[styles.repeatRow, !item.dueDate && styles.repeatRowDisabled]}
          onPress={() => openRecurrencePicker(item)}
          disabled={!item.dueDate}
          accessibilityRole="button"
          accessibilityLabel="Set repeat">
          <Ionicons
            name="repeat"
            size={16}
            color={item.recurrence ? paper.navy : paper.text.tertiary}
          />
          <Text
            style={[
              styles.repeatLabel,
              item.recurrence && styles.repeatLabelActive,
              !item.dueDate && styles.repeatLabelDisabled,
            ]}
            numberOfLines={1}>
            {item.dueDate
              ? describeRecurrence(item.recurrence)
              : 'Set a due date to repeat'}
          </Text>
          {item.dueDate ? (
            <Ionicons name="chevron-forward" size={15} color={paper.text.tertiary} />
          ) : null}
        </Pressable>
      </SubCard>
    );
  };

  return (
    <Screen edges={['bottom']} style={styles.screen}>
      <KeyboardAwareScrollView ref={scrollRef} contentContainerStyle={styles.scrollContent}>
        <View style={styles.hero}>
          <Avatar
            name={contact.displayName}
            firstName={contact.firstName}
            middleName={contact.middleName}
            lastName={contact.lastName}
            photoUri={contact.photoUri}
            cacheKey={contact.updatedAt}
            size="profile"
          />
          <Text style={styles.name} numberOfLines={2}>
            {contact.displayName}
          </Text>
          {heroMetaLine ? (
            <Text style={styles.heroMeta} numberOfLines={2}>
              {heroMetaLine}
            </Text>
          ) : null}
        </View>

        <View style={styles.actionsStrip}>
          <QuickActionButton
            label="Met"
            variant={metToday ? 'logged' : 'primary'}
            icon={metToday ? 'checkmark' : 'people-outline'}
            flex
            onPress={handleMetToday}
            disabled={metToday}
          />
          <QuickActionButton
            label="Contacted"
            variant={contactedToday ? 'logged' : 'ghost'}
            icon={contactedToday ? 'checkmark' : 'chatbubble-outline'}
            flex
            onPress={handleContactedToday}
            disabled={contactedToday}
          />
          <QuickActionButton
            label="Note"
            variant="ghost"
            icon="add"
            flex
            onPress={noteComposer.openAdd}
          />
        </View>

        {walkthroughPhase !== 'hidden' ? (
          <ProfileSetupChecklist
            ref={checklistRef}
            name={checklistName}
            phase={walkthroughPhase}
            noteCompleted={noteTaskCompleted}
            lastMetCompleted={lastMetTaskCompleted}
            followUpCompleted={followUpTaskCompleted}
            onNote={noteComposer.openAdd}
            onLastMet={openLastMetTask}
            onFollowUp={openFollowUpTask}
            onSkip={() => {
              void handleSkipWalkthrough();
            }}
            onDone={() => {
              if (requiredSetupTasksCompleted) {
                setWalkthroughPhase('success');
                scrollToChecklist();
              }
            }}
            onGoHome={() => {
              void handleFinishWalkthrough();
            }}
          />
        ) : null}

        <View style={styles.notesCard}>
          <PersonNoteList
            notes={notes}
            showHeader
            onPressNote={noteComposer.openEdit}
            onSeeAll={() => {
              router.push({
                pathname: '/person/notes',
                params: { profileId, name: contact.displayName },
              });
            }}
          />
        </View>

        <SectionCard
          title="Follow-ups"
          subtitle={followUpsSummary}
          open={followUpsOpen}
          onOpenChange={setFollowUpsOpen}>
          {activeFollowUps.map((item) => renderFollowUpCard(item))}
          {pastFollowUps.length > 0 ? (
            <CollapsibleSubSection
              title="Past follow ups"
              count={pastFollowUps.length}
              defaultOpen={Boolean(openFollowUpId)}>
              <CompletedFollowUpList
                items={pastFollowUps.map((item) => ({
                  id: item.id,
                  displayName: contact.displayName,
                  firstName: contact.firstName,
                  middleName: contact.middleName,
                  lastName: contact.lastName,
                  label: item.description,
                  completedLabel:
                    formatProfileFollowUpCompletedDate(item.completedAt) ?? '',
                }))}
                expandedId={openedPastFollowUpId}
                renderExpanded={(item) => {
                  const followUp = pastFollowUps.find((row) => row.id === item.id);
                  if (!followUp) return null;
                  return renderFollowUpCard(followUp, {
                    onCollapse: () => setOpenedPastFollowUpId(null),
                  });
                }}
                onOpen={(item) => {
                  setOpenedPastFollowUpId((current) => (current === item.id ? null : item.id));
                }}
                onReopen={(item) => {
                  const followUp = pastFollowUps.find((row) => row.id === item.id);
                  if (followUp) void toggleFollowUpCompleted(followUp);
                }}
              />
            </CollapsibleSubSection>
          ) : null}
          <View ref={guideAddRef} collapsable={false} style={styles.guideAddWrap}>
            <DashedAddButton
              label="+ Add follow-up"
              onPress={() => {
                void handleAddFollowUp();
              }}
            />
          </View>
        </SectionCard>

        <SectionCard title="Personal details" subtitle={personalDetailsSummary}>
          {pushNotice ? <Text style={styles.pushNotice}>{pushNotice}</Text> : null}
          <ContactFieldsEditor
            contact={contact}
            onChange={(next) => {
              contactEditEpochRef.current += 1;
              contactRef.current = next;
              setContact(next);
              personAutosave.onContactTextChange();
            }}
            onPersist={(next) => {
              if (next) {
                contactRef.current = next;
                setContact(next);
              }
              personAutosave.flushContactText();
            }}
            onEditInContacts={handleEditInContacts}
            onSaveBirthday={(value) => {
              void personAutosave.onBirthdayChange(value);
            }}
            committedPhoneCount={committedContactCounts.phones}
            committedEmailCount={committedContactCounts.emails}
          />
          <FieldLabel label="Nationality">
            <NationalityPickerField
              value={profile.nationality}
              onChange={(nationality) => {
                void personAutosave.onNationalityChange(nationality);
              }}
              placeholder="e.g. British"
            />
          </FieldLabel>
          <FieldLabel label="Current location">
            <LocationPickerField
              value={profile.currentLocation}
              onChange={(currentLocation) => {
                void personAutosave.onLocationChange(currentLocation);
              }}
              placeholder="e.g. London, United Kingdom"
            />
          </FieldLabel>
          <FieldLabel label="Relationship status">
            <RelationshipStatusPickerField
              value={profile.relationshipStatus}
              onChange={(relationshipStatus) => {
                updateData((prev) => ({
                  ...prev,
                  profile: { ...prev.profile, relationshipStatus },
                }));
                personAutosave.onRelationshipTextChange();
              }}
              onCommit={() => {
                personAutosave.flushRelationship();
              }}
              placeholder="Select relationship status"
            />
          </FieldLabel>
        </SectionCard>

        <SectionCard title="Preferences" subtitle={preferencesSummary}>
          {PREFERENCE_GROUPS.map((group) => {
            const items = preferences.filter((p) => p.category === group.category);
            return (
              <View key={group.category} style={styles.prefGroup}>
                <Text style={styles.prefLabel}>{group.label}</Text>
                {items.length > 0 ? (
                  <View style={styles.prefPillRow}>
                    {items.map((pref) => (
                      <PreferencePill
                        key={pref.id}
                        pref={pref}
                        groupLabel={group.label}
                        isNew={unsavedPreferenceIds.has(pref.id)}
                        isDirty={isPreferenceDirty(pref)}
                        autoFocus={focusPreferenceId === pref.id}
                        onAutoFocused={() => setFocusPreferenceId(null)}
                        onChangeText={(text) => {
                          updateData((prev) => ({
                            ...prev,
                            preferences: prev.preferences.map((p) =>
                              p.id === pref.id ? { ...p, value: text } : p,
                            ),
                          }));
                          personAutosave.onPreferenceTextChange();
                        }}
                        onPersist={() => personAutosave.flushPreferenceText()}
                        onRemove={async () => {
                          await deletePreference(pref.id);
                          setData((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  preferences: prev.preferences.filter((p) => p.id !== pref.id),
                                }
                              : prev,
                          );
                          preferenceBaselinesRef.current.delete(pref.id);
                          setUnsavedPreferenceIds((current) => {
                            const next = new Set(current);
                            next.delete(pref.id);
                            return next;
                          });
                        }}
                      />
                    ))}
                  </View>
                ) : null}
                <DashedAddButton
                  label={`+ ${group.label}`}
                  onPress={async () => {
                    if (!profileId) return;
                    const newId = await addPreference(profileId, group.category);
                    setData((prev) =>
                      prev
                        ? {
                            ...prev,
                            preferences: [
                              ...prev.preferences,
                              {
                                id: newId,
                                profileId,
                                category: group.category,
                                value: '',
                                sortOrder: prev.preferences.filter((p) => p.category === group.category)
                                  .length,
                              },
                            ],
                          }
                        : prev,
                    );
                    setUnsavedPreferenceIds((current) => {
                      const next = new Set(current).add(newId);
                      unsavedPreferenceIdsRef.current = next;
                      return next;
                    });
                    setFocusPreferenceId(newId);
                  }}
                />
              </View>
            );
          })}
        </SectionCard>

        <SectionCard title="Family & close ones" subtitle={familySummary}>
          {relatedPeople.map((person) => {
            const isNew = unsavedRelatedIds.has(person.id);
            const isDirty = isRelatedPersonDirty(person);
            const linked = person.linkedContactId && person.linkedContact ? person.linkedContact : null;

            if (linked && person.linkedContactId) {
              const linkedBirthday = formatBirthdayHeader(
                linked.birthdayDay,
                linked.birthdayMonth,
                linked.birthdayYear,
              );
              const linkedAge = ageFromBirthYear(linked.birthdayYear);
              const linkedMeta = linkedBirthday
                ? linkedAge != null
                  ? `Birthday ${linkedBirthday} (${linkedAge})`
                  : `Birthday ${linkedBirthday}`
                : null;

              return (
                <SubCard key={person.id} saved={!isDirty && !isNew}>
                  <View style={styles.subCardHeader}>
                    <View style={styles.subCardHeaderLeft}>
                      <Text style={styles.subCardTitleInline}>
                        {relationshipLabel(person.relationship)}
                      </Text>
                      {person.isReciprocal ? (
                        <View style={styles.reciprocalBadge}>
                          <Ionicons name="swap-horizontal" size={11} color={paper.sage} />
                          <Text style={styles.reciprocalBadgeText}>Linked both ways</Text>
                        </View>
                      ) : null}
                    </View>
                    <View style={styles.subCardActions}>
                      <Pressable
                        onPress={() => {
                          void handleUnlinkRelatedPerson(person);
                        }}
                        hitSlop={8}
                        style={({ pressed }) => [styles.headerLinkAction, pressed && styles.pressed]}
                        accessibilityRole="button"
                        accessibilityLabel={`Unlink ${linked.displayName}`}>
                        <Text style={styles.headerLinkActionText}>Unlink</Text>
                      </Pressable>
                      <RemoveButton
                        onPress={async () => {
                          await deleteRelatedPerson(person.id);
                          removeRelatedPersonLocally(person.id);
                          rescheduleNotificationsInBackground();
                        }}
                      />
                    </View>
                  </View>
                  <Pressable
                    onPress={() => {
                      void handleOpenLinkedContact(person.linkedContactId!);
                    }}
                    style={({ pressed }) => [
                      styles.linkedContactTile,
                      pressed && styles.linkedContactTilePressed,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`Open ${linked.displayName}`}>
                    <Avatar
                      name={linked.displayName}
                      firstName={linked.firstName}
                      middleName={linked.middleName}
                      lastName={linked.lastName}
                      photoUri={linked.photoUri}
                      cacheKey={linked.updatedAt}
                      size="sm"
                    />
                    <View style={styles.linkedContactText}>
                      <Text style={styles.linkedContactName} numberOfLines={1}>
                        {linked.displayName}
                      </Text>
                      {linkedMeta ? (
                        <Text style={styles.linkedContactMeta} numberOfLines={1}>
                          {linkedMeta}
                        </Text>
                      ) : null}
                    </View>
                    <Ionicons
                      name="chevron-forward"
                      size={16}
                      color={paper.text.tertiary}
                    />
                  </Pressable>
                  <InlineInput
                    value={person.notes ?? ''}
                    onChangeText={(text) => {
                      updateData((prev) => ({
                        ...prev,
                        relatedPeople: prev.relatedPeople.map((r) =>
                          r.id === person.id ? { ...r, notes: text } : r,
                        ),
                      }));
                      personAutosave.onRelatedTextChange();
                    }}
                    onBlur={() => personAutosave.flushRelatedText()}
                    placeholder="Notes"
                  />
                </SubCard>
              );
            }

            const canLink = person.relationship !== 'pet';
            return (
              <SubCard key={person.id} saved={!isDirty && !isNew}>
                <View style={styles.subCardHeader}>
                  <Text style={styles.subCardTitle}>
                    {isNew
                      ? newRelatedCardHeading(person.relationship, contact)
                      : relationshipLabel(person.relationship)}
                  </Text>
                  <View style={styles.subCardActions}>
                    {canLink ? (
                      <Pressable
                        onPress={() => {
                          setRelatedPicker({
                            mode: 'link-existing',
                            relatedId: person.id,
                            relationship: person.relationship as LinkableRelationship,
                            initialQuery: person.name.trim(),
                          });
                        }}
                        hitSlop={8}
                        style={({ pressed }) => [styles.headerLinkAction, pressed && styles.pressed]}
                        accessibilityRole="button"
                        accessibilityLabel="Link existing contact">
                        <Ionicons name="link-outline" size={13} color={paper.navy} />
                        <Text style={styles.headerLinkActionText}>Link contact</Text>
                      </Pressable>
                    ) : null}
                    {!isNew ? (
                      <RemoveButton
                        onPress={async () => {
                          await deleteRelatedPerson(person.id);
                          removeRelatedPersonLocally(person.id);
                          rescheduleNotificationsInBackground();
                        }}
                      />
                    ) : null}
                  </View>
                </View>
                <InlineInput
                  value={person.name}
                  onChangeText={(text) => {
                    updateData((prev) => ({
                      ...prev,
                      relatedPeople: prev.relatedPeople.map((r) =>
                        r.id === person.id ? { ...r, name: text } : r,
                      ),
                    }));
                    personAutosave.onRelatedTextChange();
                  }}
                  onBlur={() => personAutosave.flushRelatedText()}
                  autoFocus={focusRelatedId === person.id}
                  onFocus={() => {
                    if (focusRelatedId === person.id) setFocusRelatedId(null);
                  }}
                  placeholder="Name"
                />
                <FieldLabel label="Birthday">
                  <BirthdayPickerField
                    day={person.birthdayDay}
                    month={person.birthdayMonth}
                    year={person.birthdayYear}
                    onChange={(value) => {
                      void personAutosave.onRelatedBirthdayChange(person.id, value);
                    }}
                    placeholder="Pick birthday"
                  />
                </FieldLabel>
                <InlineInput
                  value={person.notes ?? ''}
                  onChangeText={(text) => {
                    updateData((prev) => ({
                      ...prev,
                      relatedPeople: prev.relatedPeople.map((r) =>
                        r.id === person.id ? { ...r, notes: text } : r,
                      ),
                    }));
                    personAutosave.onRelatedTextChange();
                  }}
                  onBlur={() => personAutosave.flushRelatedText()}
                  placeholder={
                    person.relationship === 'pet' ? 'Notes (breed, etc.)' : 'Notes (age, etc.)'
                  }
                />
              </SubCard>
            );
          })}
          <View style={styles.addRow}>
            {RELATIONSHIP_OPTIONS.map((option) => (
              <DashedAddButton
                key={option.value}
                label={`+ ${option.label}`}
                onPress={async () => {
                  if (!profileId) return;
                  await discardEmptyUnsavedRelatedPeople();
                  if (option.value !== 'pet') {
                    setRelatedPicker({ mode: 'add', relationship: option.value });
                    return;
                  }
                  const newId = await addRelatedPerson(profileId, option.value);
                  updateData((prev) => ({
                    ...prev,
                    relatedPeople: [
                      ...prev.relatedPeople,
                      {
                        id: newId,
                        profileId,
                        relationship: option.value,
                        name: '',
                        birthdayDay: null,
                        birthdayMonth: null,
                        birthdayYear: null,
                        notes: null,
                        sortOrder: prev.relatedPeople.length,
                        linkedContactId: null,
                        isReciprocal: false,
                        linkedContact: null,
                      },
                    ],
                  }));
                  setUnsavedRelatedIds((current) => {
                    const next = new Set(current).add(newId);
                    unsavedRelatedIdsRef.current = next;
                    return next;
                  });
                  setFocusRelatedId(newId);
                }}
              />
            ))}
          </View>
        </SectionCard>

        <SectionCard
          title="Overview"
          subtitle="How you met, last catch-up"
          open={overviewOpen}
          onOpenChange={setOverviewOpen}>
          <View style={styles.reminderToggleRow}>
            <View style={styles.reminderToggleCopy}>
              <Text style={styles.reminderToggleTitle}>Reach-out reminders</Text>
              <Text style={styles.reminderToggleSubtitle}>
                {profile.checkInMuted
                  ? `You won't get check-in nudges for ${contact.displayName}.`
                  : 'Gentle nudges when it has been a while since you were in touch.'}
              </Text>
            </View>
            <Switch
              value={!profile.checkInMuted}
              onValueChange={(enabled) => {
                void personAutosave.onCheckInChange(enabled);
              }}
              trackColor={{ false: paper.border, true: paper.navy }}
              thumbColor={paper.surface}
            />
          </View>
          <FieldLabel label="First met">
            <DatePickerField
              value={profile.firstMetDate}
              onChange={(iso) => {
                void personAutosave.onFirstMetChange(iso);
              }}
              onClear={() => {
                void personAutosave.onFirstMetChange(null);
              }}
              placeholder="Pick first met date"
            />
          </FieldLabel>
          <FieldLabel label="How we first met">
            <InlineInput
              value={profile.howWeMet ?? ''}
              onChangeText={(text) => {
                updateData((prev) => ({
                  ...prev,
                  profile: { ...prev.profile, howWeMet: text },
                }));
                personAutosave.onOverviewTextChange();
              }}
              onBlur={() => personAutosave.flushOverviewText()}
              placeholder="Where and how you first connected"
              multiline
            />
          </FieldLabel>
          <FieldLabel label="Last contacted">
            <DatePickerField
              value={profile.lastContactedDate}
              onChange={(iso) => {
                void personAutosave.onLastContactedChange(iso);
              }}
              onClear={() => {
                void personAutosave.onLastContactedChange(null);
              }}
              placeholder="Pick last contacted date"
            />
          </FieldLabel>
          <View ref={lastMetRef}>
            <FieldLabel label="Last met">
              <DatePickerField
                value={profile.lastMetDate}
                onChange={(iso) => {
                  void personAutosave.onLastMetChange(iso);
                }}
                onClear={() => {
                  void personAutosave.onLastMetChange(null);
                }}
                placeholder="Pick last met date"
              />
            </FieldLabel>
          </View>
          <FieldLabel label="Last met note">
            <InlineInput
              value={profile.lastMetNote ?? ''}
              onChangeText={(text) => {
                updateData((prev) => ({
                  ...prev,
                  profile: { ...prev.profile, lastMetNote: text },
                }));
                personAutosave.onOverviewTextChange();
              }}
              onBlur={() => personAutosave.flushOverviewText()}
              placeholder="What you talked about last time"
              multiline
            />
          </FieldLabel>
        </SectionCard>
      </KeyboardAwareScrollView>

      <NoteComposer
        visible={noteComposer.open}
        editing={noteComposer.editing}
        personName={contact.displayName}
        body={noteComposer.body}
        notedOn={noteComposer.notedOn}
        saving={noteComposer.saving}
        onChangeBody={noteComposer.setBody}
        onChangeNotedOn={noteComposer.setNotedOn}
        onCancel={noteComposer.close}
        onSave={noteComposer.save}
        onDelete={noteComposer.requestDelete}
      />

      <ContactListsSheet
        visible={listsSheetOpen}
        contactId={contact.id}
        displayName={contact.displayName}
        selectedListIds={contactLists.map((list) => list.id)}
        onClose={() => setListsSheetOpen(false)}
        onSaved={() => {
          setListsSheetOpen(false);
          loadContactLists().catch(console.error);
        }}
      />

      {relatedPicker ? (
        <RelatedPersonPickerSheet
          visible
          mode={relatedPicker.mode}
          relationship={relatedPicker.relationship}
          ownerContactId={contact.id}
          ownerDisplayName={contact.displayName}
          ownerFirstName={contact.firstName}
          excludedContactIds={relatedPeople
            .map((person) => person.linkedContactId)
            .filter((linkedId): linkedId is string => Boolean(linkedId))}
          initialQuery={
            relatedPicker.mode === 'link-existing' ? relatedPicker.initialQuery : ''
          }
          onClose={() => setRelatedPicker(null)}
          onSelectContact={handlePickerSelectContact}
          onAddManual={relatedPicker.mode === 'add' ? handlePickerAddManual : undefined}
        />
      ) : null}

      {recurrenceFollowUp ? (
        <RecurrencePickerSheet
          visible
          anchorDate={recurrenceFollowUp.dueDate}
          rule={recurrenceFollowUp.recurrence}
          onSelect={(rule) => {
            const item = recurrenceFollowUp;
            setRecurrenceSheetFollowUpId(null);
            void personAutosave.onFollowUpRecurrenceChange(item.id, rule);
          }}
          onCustom={() => openCustomRecurrence(recurrenceFollowUp)}
          onCancel={() => setRecurrenceSheetFollowUpId(null)}
        />
      ) : null}
      {guideForPerson && returnGuide && returnGuide.step !== 'search' ? (
        <ReturnGuideOverlay
          targetRef={
            returnGuide.step === 'write'
              ? guideWriteRef
              : returnGuide.step === 'date'
                ? guideDateRef
                : guideAddRef
          }
          visible
          label={
            returnGuide.step === 'write'
              ? guideWriteLabel(data, returnGuide.followUpId)
              : returnGuide.step === 'date'
                ? 'Choose a due date.'
                : 'Tap Add follow-up.'
          }
          measureKey={`${returnGuide.step}:${returnGuide.followUpId ?? ''}:${guideWriteLabel(data, returnGuide.followUpId)}`}
          onDismiss={clearReturnGuide}
        />
      ) : null}
    </Screen>
  );
}

function guideWriteLabel(data: FullProfile | null, followUpId: string | null): string {
  const text = data?.followUps.find((item) => item.id === followUpId)?.description.trim() ?? '';
  return text ? 'Tap Next.' : 'Write the follow-up.';
}

const createStyles = (paper: PaperPalette) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: paper.background,
    },
    scrollContent: {
      paddingBottom: theme.spacing[8],
      flexGrow: 1,
    },
    centered: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: theme.spacing[6],
    },
    headerListButton: {
      paddingHorizontal: theme.spacing[2],
      paddingVertical: 4,
      maxWidth: 160,
    },
    headerListLabel: {
      fontSize: 13,
      fontWeight: theme.font.weights.medium,
      color: paper.text.tertiary,
    },
    hero: {
      alignItems: 'center',
      paddingHorizontal: theme.spacing[6],
      paddingTop: 6,
      paddingBottom: 18,
    },
    name: {
      fontFamily: theme.font.serifSemibold,
      fontSize: 25,
      lineHeight: 30,
      letterSpacing: -0.35,
      color: paper.text.primary,
      textAlign: 'center',
      marginTop: 12,
    },
    heroMeta: {
      fontSize: 13,
      lineHeight: 19,
      color: paper.text.secondary,
      textAlign: 'center',
      marginTop: 5,
    },
    actionsStrip: {
      flexDirection: 'row',
      gap: 8,
      paddingHorizontal: theme.spacing[5],
      marginBottom: 18,
    },
    notesCard: {
      backgroundColor: paper.surface,
      borderWidth: 1,
      borderColor: paper.border,
      borderRadius: theme.radius.xl,
      marginHorizontal: theme.spacing[5],
      marginBottom: theme.spacing[3],
      paddingHorizontal: 18,
      paddingVertical: 16,
    },
    pushNotice: {
      fontSize: 13,
      color: paper.text.secondary,
      lineHeight: 19,
      marginBottom: theme.spacing[2],
    },
    reminderToggleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[3],
      marginBottom: theme.spacing[3],
      paddingBottom: theme.spacing[3],
      borderBottomWidth: 1,
      borderBottomColor: paper.hairline,
    },
    reminderToggleCopy: {
      flex: 1,
      gap: 3,
    },
    reminderToggleTitle: {
      fontSize: 15,
      fontWeight: theme.font.weights.medium,
      color: paper.text.primary,
    },
    reminderToggleSubtitle: {
      fontSize: 13,
      color: paper.text.secondary,
      lineHeight: 18,
    },
    subCardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing[2],
    },
    subCardHeaderLeft: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 6,
    },
    subCardActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    subCardTitleInline: {
      fontSize: 11,
      fontWeight: theme.font.weights.semibold,
      color: paper.text.tertiary,
      textTransform: 'uppercase',
      letterSpacing: 0.9,
    },
    reciprocalBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: theme.radius.full,
      backgroundColor: paper.sageSoft,
    },
    reciprocalBadgeText: {
      fontSize: 11,
      fontWeight: theme.font.weights.medium,
      color: paper.sage,
    },
    headerLinkAction: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      paddingVertical: 2,
    },
    headerLinkActionText: {
      fontSize: 12,
      fontWeight: theme.font.weights.medium,
      color: paper.navy,
    },
    linkedContactTile: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderRadius: 12,
      backgroundColor: paper.surface,
      borderWidth: 1,
      borderColor: paper.border,
    },
    linkedContactTilePressed: {
      backgroundColor: paper.accentSoft,
    },
    linkedContactText: {
      flex: 1,
      minWidth: 0,
    },
    linkedContactName: {
      fontFamily: theme.font.serifSemibold,
      fontSize: 16,
      lineHeight: 20,
      color: paper.text.primary,
    },
    linkedContactMeta: {
      fontSize: 12.5,
      color: paper.text.secondary,
      marginTop: 1,
    },
    pressed: {
      opacity: 0.65,
    },
    followUpHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[2],
      marginBottom: 2,
    },
    followUpHeaderSpacer: {
      flex: 1,
    },
    compactInput: {
      minHeight: 36,
      paddingVertical: 6,
    },
    followUpDateRow: {
      marginTop: 2,
    },
    guideAddWrap: {
      alignSelf: 'flex-start',
    },
    guideNext: {
      alignSelf: 'flex-end',
      marginTop: theme.spacing[2],
      backgroundColor: paper.navy,
      borderRadius: theme.radius.full,
      paddingHorizontal: theme.spacing[4],
      paddingVertical: theme.spacing[2],
    },
    guideNextLabel: {
      color: paper.onAccent,
      fontSize: 13,
      fontWeight: theme.font.weights.semibold,
    },
    followUpQuickRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing[2],
      marginTop: theme.spacing[2],
    },
    followUpQuickChip: {
      paddingHorizontal: theme.spacing[3],
      paddingVertical: 5,
      borderRadius: theme.radius.full,
      backgroundColor: paper.accentSoft,
      borderWidth: 1,
      borderColor: paper.accentBorder,
    },
    followUpQuickChipText: {
      fontSize: 12.5,
      fontWeight: theme.font.weights.medium,
      color: paper.navy,
    },
    subCardTitle: {
      flex: 1,
      fontSize: 11,
      fontWeight: theme.font.weights.semibold,
      color: paper.text.tertiary,
      textTransform: 'uppercase',
      letterSpacing: 0.9,
    },
    addRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing[2],
    },
    repeatRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[2],
      marginTop: 2,
      paddingVertical: 4,
    },
    repeatRowDisabled: {
      opacity: 0.6,
    },
    repeatLabel: {
      flex: 1,
      fontSize: 13,
      color: paper.text.secondary,
    },
    repeatLabelActive: {
      color: paper.navy,
      fontWeight: theme.font.weights.medium,
    },
    repeatLabelDisabled: {
      color: paper.text.tertiary,
    },
    prefGroup: {
      gap: 8,
    },
    prefLabel: {
      fontSize: 11,
      fontWeight: theme.font.weights.semibold,
      color: paper.text.tertiary,
      textTransform: 'uppercase',
      letterSpacing: 0.9,
    },
    prefPillRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing[2],
      alignItems: 'flex-start',
      paddingTop: 2,
    },
    prefPillWrap: {
      position: 'relative',
      alignSelf: 'flex-start',
      maxWidth: '100%',
      marginTop: 4,
      paddingTop: 2,
    },
    prefPill: {
      borderWidth: 1,
      borderColor: paper.border,
      borderRadius: theme.radius.full,
      paddingHorizontal: 12,
      paddingVertical: 6,
      backgroundColor: paper.surfaceWarm,
      maxWidth: 260,
    },
    prefPillSaved: {
      backgroundColor: paper.accentSoft,
      borderColor: paper.accentBorder,
    },
    prefPillInput: {
      fontSize: 13,
      color: paper.text.primary,
      padding: 0,
      margin: 0,
      minWidth: 40,
    },
    prefPillInputSaved: {
      color: paper.navy,
      fontWeight: theme.font.weights.medium,
    },
    prefPillRemove: {
      position: 'absolute',
      top: -6,
      right: -6,
      zIndex: 2,
      backgroundColor: paper.surface,
      borderRadius: theme.radius.full,
    },
  });
