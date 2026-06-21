import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useNavigation, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MutableRefObject } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  KeyboardAwareScrollView,
  type KeyboardAwareScrollViewRef,
} from '@/components/ui/KeyboardAwareScrollView';

import { QuickActionButton } from '@/components/ui/Buttons';
import { Avatar } from '@/components/ui/Avatar';
import { ContactFieldsEditor } from '@/components/ui/ContactFieldsEditor';
import { BirthdayPickerField } from '@/components/ui/BirthdayPickerField';
import { DatePickerField } from '@/components/ui/DateFields';
import { NationalityPickerField } from '@/components/ui/NationalityPickerField';
import { RelationshipStatusPickerField } from '@/components/ui/RelationshipStatusPickerField';
import {
  DashedAddButton,
  CollapsibleSubSection,
  FieldLabel,
  InlineInput,
  RemoveButton,
  SaveButton,
  SectionCard,
  SubCard,
} from '@/components/ui/SectionCard';
import { PlaceholderText, Screen } from '@/components/ui/Screen';
import { theme } from '@/constants/theme';
import {
  getContactById,
  presentDeviceContactEditor,
  resolveContactAndProfile,
  saveContactFields,
  type ContactRow,
} from '@/lib/database/contacts';
import {
  addFollowUp,
  addLifeEvent,
  addPreference,
  addRelatedPerson,
  appendNote,
  deleteFollowUp,
  deleteLifeEvent,
  deletePreference,
  deleteRelatedPerson,
  getFullProfile,
  getProfileRelations,
  logContactedToday,
  logMetToday,
  setCheckInMuted,
  updateFollowUp,
  updateLifeEvent,
  updatePreference,
  updateProfileFields,
  updateRelatedPerson,
  type FullProfile,
  type FollowUp,
  type LifeEvent,
  type Preference,
  type RelatedPerson,
} from '@/lib/database/profiles';
import {
  ageFromBirthYear,
  formatBirthdayHeader,
  formatPickerDate,
  isToday,
} from '@/lib/utils/dates';
import type { PreferenceCategory, RelatedPersonRelationship } from '@/lib/database/types';
import type { StoredEmail, StoredPhone } from '@/lib/utils/contact-sync';
import { rescheduleNotificationsInBackground } from '@/lib/notifications';

const RELATIONSHIP_OPTIONS: { value: RelatedPersonRelationship; label: string }[] = [
  { value: 'partner', label: 'Partner' },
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

function ProfileMetaChip({
  icon,
  label,
  variant = 'neutral',
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  variant?: 'accent' | 'neutral';
}) {
  const isAccent = variant === 'accent';

  return (
    <View style={[styles.metaChip, isAccent ? styles.metaChipAccent : styles.metaChipNeutral]}>
      <Ionicons
        name={icon}
        size={13}
        color={isAccent ? theme.colors.accent : theme.colors.text.secondary}
      />
      <Text
        style={[styles.metaChipText, isAccent ? styles.metaChipTextAccent : null]}
        numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

function formatBirthdayChipLabel(
  day: number | null | undefined,
  month: number | null | undefined,
  year: number | null | undefined,
): string | null {
  const birthdayLabel = formatBirthdayHeader(day, month, year);
  if (!birthdayLabel) return null;

  const age = ageFromBirthYear(year);
  if (age == null) return birthdayLabel;
  return `${birthdayLabel} · ${age} years`;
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

type LifeEventSnapshot = {
  title: string;
  note: string;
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

function lifeEventSnapshot(event: LifeEvent): LifeEventSnapshot {
  return {
    title: event.title,
    note: event.note ?? '',
  };
}

function preferenceSnapshot(pref: Preference): PreferenceSnapshot {
  return { value: pref.value };
}

function initRelationBaselines(
  relations: Pick<FullProfile, 'relatedPeople' | 'lifeEvents' | 'preferences' | 'followUps'>,
  refs: {
    followUp: MutableRefObject<Map<string, FollowUpSnapshot>>;
    related: MutableRefObject<Map<string, RelatedPersonSnapshot>>;
    lifeEvent: MutableRefObject<Map<string, LifeEventSnapshot>>;
    preference: MutableRefObject<Map<string, PreferenceSnapshot>>;
  },
) {
  refs.followUp.current = new Map(
    relations.followUps.map((item) => [item.id, followUpSnapshot(item)]),
  );
  refs.related.current = new Map(
    relations.relatedPeople.map((item) => [item.id, relatedPersonSnapshot(item)]),
  );
  refs.lifeEvent.current = new Map(
    relations.lifeEvents.map((item) => [item.id, lifeEventSnapshot(item)]),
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
  freeformNotes: string;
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
    freeformNotes: profile.freeformNotes ?? '',
  };
}

function personalDetailsDirty(
  profile: FullProfile['profile'],
  contact: ContactRow,
  profileBaseline: PersonalDetailsBaseline,
  contactBaseline: ContactDetailsBaseline,
): boolean {
  return (
    (profile.relationshipStatus ?? '') !== profileBaseline.relationshipStatus ||
    contactDetailsDirty(contact, contactBaseline)
  );
}

function overviewDirty(profile: FullProfile['profile'], baseline: OverviewBaseline): boolean {
  return (
    (profile.howWeMet ?? '') !== baseline.howWeMet ||
    (profile.lastMetNote ?? '') !== baseline.lastMetNote ||
    (profile.freeformNotes ?? '') !== baseline.freeformNotes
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
  const inputRef = useRef<TextInput>(null);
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
          onSubmitEditing={() => inputRef.current?.blur()}
          returnKeyType="done"
          blurOnSubmit
          placeholder={groupLabel}
          placeholderTextColor={theme.colors.text.tertiary}
          style={styles.prefPillInput}
        />
      </View>
      <Pressable
        style={styles.prefPillRemove}
        onPress={onRemove}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={`Remove ${pref.value || groupLabel}`}>
        <Ionicons name="close-circle" size={20} color={theme.colors.text.tertiary} />
      </Pressable>
    </View>
  );
}

export default function PersonProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const navigation = useNavigation();
  const [contact, setContact] = useState<ContactRow | null>(null);
  const [profileId, setProfileId] = useState<string | null>(null);
  const [data, setData] = useState<FullProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [unsavedFollowUpIds, setUnsavedFollowUpIds] = useState<Set<string>>(() => new Set());
  const [unsavedLifeEventIds, setUnsavedLifeEventIds] = useState<Set<string>>(() => new Set());
  const [unsavedRelatedIds, setUnsavedRelatedIds] = useState<Set<string>>(() => new Set());
  const [unsavedPreferenceIds, setUnsavedPreferenceIds] = useState<Set<string>>(() => new Set());
  const [focusPreferenceId, setFocusPreferenceId] = useState<string | null>(null);
  const [pushNotice, setPushNotice] = useState<string | null>(null);
  const scrollRef = useRef<KeyboardAwareScrollViewRef>(null);
  const followUpBaselinesRef = useRef<Map<string, FollowUpSnapshot>>(new Map());
  const relatedBaselinesRef = useRef<Map<string, RelatedPersonSnapshot>>(new Map());
  const lifeEventBaselinesRef = useRef<Map<string, LifeEventSnapshot>>(new Map());
  const preferenceBaselinesRef = useRef<Map<string, PreferenceSnapshot>>(new Map());
  const personalDetailsBaselineRef = useRef<PersonalDetailsBaseline | null>(null);
  const contactDetailsBaselineRef = useRef<ContactDetailsBaseline | null>(null);
  const overviewBaselineRef = useRef<OverviewBaseline | null>(null);
  const dataRef = useRef(data);
  const unsavedPreferenceIdsRef = useRef(unsavedPreferenceIds);

  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  useEffect(() => {
    unsavedPreferenceIdsRef.current = unsavedPreferenceIds;
  }, [unsavedPreferenceIds]);

  const reloadProfileData = useCallback(async () => {
    if (!profileId) return;
    const full = await getFullProfile(profileId);
    if (full) {
      setData(full);
      initRelationBaselines(full, {
        followUp: followUpBaselinesRef,
        related: relatedBaselinesRef,
        lifeEvent: lifeEventBaselinesRef,
        preference: preferenceBaselinesRef,
      });
      personalDetailsBaselineRef.current = personalDetailsBaseline(full.profile);
      overviewBaselineRef.current = overviewBaseline(full.profile);
    }
    if (id) {
      const refreshedContact = await getContactById(id);
      if (refreshedContact) {
        setContact(refreshedContact);
        contactDetailsBaselineRef.current = contactDetailsBaseline(refreshedContact);
      }
    }
  }, [profileId, id]);

  useLayoutEffect(() => {
    navigation.setOptions({ title: '' });
  }, [navigation]);

  useEffect(() => {
    async function load() {
      if (!id) return;
      setLoading(true);
      try {
        const resolved = await resolveContactAndProfile(id);
        if (!resolved) {
          setContact(null);
          setData(null);
          setProfileId(null);
          return;
        }
        setContact(resolved.contact);
        contactDetailsBaselineRef.current = contactDetailsBaseline(resolved.contact);
        setProfileId(resolved.profileId);
        setData({
          profile: resolved.profile,
          relatedPeople: [],
          lifeEvents: [],
          preferences: [],
          followUps: [],
        });
        setLoading(false);

        const relations = await getProfileRelations(resolved.profileId);
        setData((prev) => (prev ? { ...prev, ...relations } : prev));
        initRelationBaselines(relations, {
          followUp: followUpBaselinesRef,
          related: relatedBaselinesRef,
          lifeEvent: lifeEventBaselinesRef,
          preference: preferenceBaselinesRef,
        });
        personalDetailsBaselineRef.current = personalDetailsBaseline(resolved.profile);
        overviewBaselineRef.current = overviewBaseline(resolved.profile);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      if (!id) return;
      getContactById(id)
        .then((row) => {
          if (row) {
            setContact(row);
            contactDetailsBaselineRef.current = contactDetailsBaseline(row);
          }
        })
        .catch(console.error);
    }, [id]),
  );

  const saveField = async (fields: Parameters<typeof updateProfileFields>[1]) => {
    if (!profileId) return;
    await updateProfileFields(profileId, fields);
    await reloadProfileData();
  };

  const savePersonalDetails = async () => {
    if (!data || !contact) return;

    const phones =
      contact.phones.length > 0
        ? contact.phones
        : contact.phone
          ? [{ label: 'mobile', number: contact.phone, isPrimary: true }]
          : [];
    const emails =
      contact.emails.length > 0
        ? contact.emails
        : contact.email
          ? [{ label: 'home', email: contact.email, isPrimary: true }]
          : [];

    const { contact: saved, push } = await saveContactFields(contact.id, {
      phones,
      emails,
      jobTitle: contact.jobTitle,
      company: contact.company,
      birthdayDay: contact.birthdayDay,
      birthdayMonth: contact.birthdayMonth,
      birthdayYear: contact.birthdayYear,
    });

    if (saved) {
      setContact(saved);
      contactDetailsBaselineRef.current = contactDetailsBaseline(saved);
    }

    await saveField({
      relationshipStatus: data.profile.relationshipStatus ?? '',
    });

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
    if (!contact) return;

    const patch = value
      ? {
          birthdayDay: value.day,
          birthdayMonth: value.month,
          birthdayYear: value.year,
        }
      : {
          birthdayDay: null,
          birthdayMonth: null,
          birthdayYear: null,
        };

    setContact((current) =>
      current
        ? {
            ...current,
            birthdayDay: patch.birthdayDay ?? null,
            birthdayMonth: patch.birthdayMonth ?? null,
            birthdayYear: patch.birthdayYear ?? null,
          }
        : current,
    );

    const { contact: saved, push } = await saveContactFields(contact.id, patch);
    if (saved) {
      setContact(saved);
      contactDetailsBaselineRef.current = contactDetailsBaseline(saved);
    }
    if (!push.pushed) {
      setPushNotice(
        'Saved in Enzuna. Edit this person in Contacts to keep your address book in sync.',
      );
    } else {
      setPushNotice(null);
    }
    rescheduleNotificationsInBackground();
  };

  const handleEditInContacts = async () => {
    if (!contact) return;
    const synced = await presentDeviceContactEditor(contact.deviceContactId);
    if (!synced) return;
    const refreshed = await getContactById(contact.id);
    if (refreshed) {
      setContact(refreshed);
      contactDetailsBaselineRef.current = contactDetailsBaseline(refreshed);
      setPushNotice(null);
    }
  };

  const saveOverviewNotes = async () => {
    if (!data) return;
    await saveField({
      howWeMet: data.profile.howWeMet ?? '',
      lastMetNote: data.profile.lastMetNote ?? '',
      freeformNotes: data.profile.freeformNotes ?? '',
    });
  };

  const saveRelatedPerson = async (person: RelatedPerson) => {
    await updateRelatedPerson(person.id, {
      name: person.name,
      notes: person.notes ?? '',
    });
    relatedBaselinesRef.current.set(person.id, relatedPersonSnapshot(person));
    setUnsavedRelatedIds((current) => {
      const next = new Set(current);
      next.delete(person.id);
      return next;
    });
  };

  const saveLifeEvent = async (event: LifeEvent) => {
    await updateLifeEvent(event.id, {
      title: event.title,
      note: event.note ?? '',
    });
    lifeEventBaselinesRef.current.set(event.id, lifeEventSnapshot(event));
    setUnsavedLifeEventIds((current) => {
      const next = new Set(current);
      next.delete(event.id);
      return next;
    });
    rescheduleNotificationsInBackground();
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
    const savedPref = { ...pref, value: trimmed };
    preferenceBaselinesRef.current.set(prefId, preferenceSnapshot(savedPref));
    setUnsavedPreferenceIds((current) => {
      const next = new Set(current);
      next.delete(prefId);
      return next;
    });
    if (trimmed !== pref.value) {
      setData((prev) =>
        prev
          ? {
              ...prev,
              preferences: prev.preferences.map((p) =>
                p.id === prefId ? { ...p, value: trimmed } : p,
              ),
            }
          : prev,
      );
    }
  };

  const saveFollowUp = async (item: FollowUp) => {
    await updateFollowUp(item.id, { description: item.description });
    followUpBaselinesRef.current.set(item.id, followUpSnapshot(item));
    setUnsavedFollowUpIds((current) => {
      const next = new Set(current);
      next.delete(item.id);
      return next;
    });
    rescheduleNotificationsInBackground();
  };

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

  const isLifeEventDirty = (event: LifeEvent) => {
    if (unsavedLifeEventIds.has(event.id)) {
      return event.title.trim().length > 0 || (event.note ?? '').trim().length > 0;
    }
    const baseline = lifeEventBaselinesRef.current.get(event.id);
    if (!baseline) return false;
    return event.title !== baseline.title || (event.note ?? '') !== baseline.note;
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
    setData((prev) =>
      prev
        ? {
            ...prev,
            relatedPeople: prev.relatedPeople.map((r) =>
              r.id === person.id ? { ...r, birthdayDay, birthdayMonth, birthdayYear } : r,
            ),
          }
        : prev,
    );
    await updateRelatedPerson(person.id, { birthdayDay, birthdayMonth, birthdayYear });
  };

  const autoSaveLifeEventDate = async (event: LifeEvent, eventDate: string | null) => {
    const whenLabel = eventDate ? formatPickerDate(eventDate) : '';
    setData((prev) =>
      prev
        ? {
            ...prev,
            lifeEvents: prev.lifeEvents.map((e) =>
              e.id === event.id ? { ...e, eventDate, whenLabel } : e,
            ),
          }
        : prev,
    );
    await updateLifeEvent(event.id, { eventDate, whenLabel });
    rescheduleNotificationsInBackground();
  };

  const toggleLifeEventFollowUp = async (event: LifeEvent) => {
    const followUpEnabled = !event.followUpEnabled;
    setData((prev) =>
      prev
        ? {
            ...prev,
            lifeEvents: prev.lifeEvents.map((e) =>
              e.id === event.id ? { ...e, followUpEnabled } : e,
            ),
          }
        : prev,
    );
    await updateLifeEvent(event.id, { followUpEnabled });
    rescheduleNotificationsInBackground();
  };

  const autoSaveFollowUpDueDate = async (item: FollowUp, dueDate: string | null) => {
    setData((prev) =>
      prev
        ? {
            ...prev,
            followUps: prev.followUps.map((f) => (f.id === item.id ? { ...f, dueDate } : f)),
          }
        : prev,
    );
    await updateFollowUp(item.id, { dueDate });
    followUpBaselinesRef.current.set(item.id, followUpSnapshot({ ...item, dueDate }));
    rescheduleNotificationsInBackground();
  };

  const toggleFollowUpCompleted = async (item: FollowUp) => {
    const completed = !item.completed;
    setData((prev) =>
      prev
        ? {
            ...prev,
            followUps: prev.followUps.map((f) =>
              f.id === item.id ? { ...f, completed } : f,
            ),
          }
        : prev,
    );
    await updateFollowUp(item.id, { completed });
    followUpBaselinesRef.current.set(item.id, followUpSnapshot({ ...item, completed }));
    rescheduleNotificationsInBackground();
  };

  const handleMetToday = async () => {
    if (!profileId) return;
    await logMetToday(profileId);
    await reloadProfileData();
    rescheduleNotificationsInBackground();
  };

  const handleContactedToday = async () => {
    if (!profileId) return;
    await logContactedToday(profileId);
    await reloadProfileData();
    rescheduleNotificationsInBackground();
  };

  const saveLastMetDate = async (isoDate: string | null) => {
    if (!profileId) return;
    await updateProfileFields(profileId, { lastMetDate: isoDate });
    await reloadProfileData();
    rescheduleNotificationsInBackground();
  };

  const saveLastContactedDate = async (isoDate: string | null) => {
    if (!profileId) return;
    await updateProfileFields(profileId, { lastContactedDate: isoDate });
    await reloadProfileData();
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
      await reloadProfileData();
    } catch (err) {
      console.error(err);
      await reloadProfileData();
    }
  };

  const handleSaveNote = async () => {
    if (!profileId || !noteDraft.trim()) {
      setNoteModalOpen(false);
      return;
    }
    setSavingNote(true);
    try {
      await appendNote(profileId, noteDraft.trim());
      setNoteDraft('');
      setNoteModalOpen(false);
      await reloadProfileData();
    } finally {
      setSavingNote(false);
    }
  };

  if (loading) {
    return (
      <Screen>
        <View style={styles.centered}>
          <ActivityIndicator color={theme.colors.accent} />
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


  const { profile, relatedPeople, lifeEvents, preferences, followUps } = data;
  const activeFollowUps = followUps.filter((f) => !f.completed);
  const pastFollowUps = followUps.filter((f) => f.completed);
  const personalDetailsIsDirty =
    personalDetailsBaselineRef.current != null &&
    contactDetailsBaselineRef.current != null &&
    personalDetailsDirty(
      profile,
      contact,
      personalDetailsBaselineRef.current,
      contactDetailsBaselineRef.current,
    );
  const overviewIsDirty =
    overviewBaselineRef.current != null &&
    overviewDirty(profile, overviewBaselineRef.current);
  const birthdayChipLabel = formatBirthdayChipLabel(
    contact.birthdayDay,
    contact.birthdayMonth,
    contact.birthdayYear,
  );

  const renderFollowUpCard = (item: FollowUp) => {
    const isNew = unsavedFollowUpIds.has(item.id);
    const isDirty = isFollowUpDirty(item);
    return (
      <SubCard
        key={item.id}
        compact
        completed={item.completed}
        saved={!isDirty && !isNew && !item.completed}>
        <View style={styles.followUpHeader}>
          {!isNew ? (
            <Pressable
              style={styles.followUpCheckbox}
              onPress={() => toggleFollowUpCompleted(item)}>
              <Ionicons
                name={item.completed ? 'checkmark-circle' : 'ellipse-outline'}
                size={20}
                color={item.completed ? theme.colors.success : theme.colors.text.tertiary}
              />
            </Pressable>
          ) : null}
          <View style={styles.followUpHeaderSpacer} />
          <RemoveButton
            onPress={async () => {
              await deleteFollowUp(item.id);
              setData((prev) =>
                prev
                  ? {
                      ...prev,
                      followUps: prev.followUps.filter((f) => f.id !== item.id),
                    }
                  : prev,
              );
              followUpBaselinesRef.current.delete(item.id);
              setUnsavedFollowUpIds((current) => {
                const next = new Set(current);
                next.delete(item.id);
                return next;
              });
              rescheduleNotificationsInBackground();
            }}
          />
        </View>
        <InlineInput
          value={item.description}
          onChangeText={(text) =>
            setData((prev) =>
              prev
                ? {
                    ...prev,
                    followUps: prev.followUps.map((f) =>
                      f.id === item.id ? { ...f, description: text } : f,
                    ),
                  }
                : prev,
            )
          }
          placeholder="What to follow up on"
          style={styles.compactInput}
        />
        <View style={styles.followUpDateRow}>
          <DatePickerField
            value={item.dueDate}
            onChange={(iso) => autoSaveFollowUpDueDate(item, iso)}
            onClear={() => autoSaveFollowUpDueDate(item, null)}
            placeholder="Due date"
          />
        </View>
        {isDirty ? <SaveButton onPress={() => saveFollowUp(item)} /> : null}
      </SubCard>
    );
  };

  return (
    <Screen edges={['bottom']} style={styles.screen}>
      <View style={styles.stickyHeader}>
        <Avatar
          name={contact.displayName}
          firstName={contact.firstName}
          middleName={contact.middleName}
          lastName={contact.lastName}
          photoUri={contact.photoUri}
          cacheKey={contact.updatedAt}
          size="profile"
        />
        <View style={styles.stickyHeaderText}>
          <Text style={styles.name} numberOfLines={2}>
            {contact.displayName}
          </Text>
          {birthdayChipLabel || contact.phone || contact.email ? (
            <View style={styles.metaChipRow}>
              {birthdayChipLabel ? (
                <ProfileMetaChip icon="calendar-outline" label={birthdayChipLabel} variant="accent" />
              ) : null}
              {contact.phone ? (
                <ProfileMetaChip icon="call-outline" label={contact.phone} variant="neutral" />
              ) : null}
              {contact.email ? (
                <ProfileMetaChip icon="mail-outline" label={contact.email} variant="neutral" />
              ) : null}
            </View>
          ) : null}
        </View>
      </View>

      <KeyboardAwareScrollView ref={scrollRef} contentContainerStyle={styles.scrollContent}>
        <View style={styles.actions}>
          <View style={styles.actionsRow}>
            <QuickActionButton
              label={isToday(profile.lastMetDate) ? 'Met today ✓' : 'Met today'}
              flex
              onPress={handleMetToday}
              disabled={isToday(profile.lastMetDate)}
            />
            <QuickActionButton
              label={
                isToday(profile.lastContactedDate) ? 'Contacted today ✓' : 'Contacted today'
              }
              flex
              onPress={handleContactedToday}
              disabled={isToday(profile.lastContactedDate)}
            />
          </View>
          {isToday(profile.lastMetDate) || isToday(profile.lastContactedDate) ? (
            <Text style={styles.loggedTodayHint}>Logged today</Text>
          ) : null}
          <QuickActionButton
            label="Add note"
            variant="ghost"
            onPress={() => setNoteModalOpen(true)}
          />
        </View>

        <SectionCard title="Personal details" subtitle="Contact info, birthday, nationality">
          {pushNotice ? <Text style={styles.pushNotice}>{pushNotice}</Text> : null}
          <ContactFieldsEditor
            contact={contact}
            onChange={setContact}
            onEditInContacts={handleEditInContacts}
            onSaveBirthday={saveContactBirthday}
          />
          <FieldLabel label="Nationality">
            <NationalityPickerField
              value={profile.nationality}
              onChange={(nationality) => {
                setData((prev) =>
                  prev
                    ? { ...prev, profile: { ...prev.profile, nationality } }
                    : prev,
                );
                saveField({ nationality: nationality ?? '' });
              }}
              placeholder="e.g. British"
            />
          </FieldLabel>
          <FieldLabel label="Relationship status">
            <RelationshipStatusPickerField
              value={profile.relationshipStatus}
              onChange={(relationshipStatus) =>
                setData((prev) =>
                  prev
                    ? { ...prev, profile: { ...prev.profile, relationshipStatus } }
                    : prev,
                )
              }
              placeholder="Select relationship status"
            />
          </FieldLabel>
          {personalDetailsIsDirty ? <SaveButton onPress={savePersonalDetails} /> : null}
        </SectionCard>

        <SectionCard title="Overview" subtitle="How you met, notes, last catch-up">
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
              onValueChange={handleCheckInRemindersToggle}
              trackColor={{ false: theme.colors.border, true: theme.colors.accent }}
              thumbColor={theme.colors.surface}
            />
          </View>
          <FieldLabel label="Last met">
            <DatePickerField
              value={profile.lastMetDate}
              onChange={saveLastMetDate}
              onClear={() => saveLastMetDate(null)}
              placeholder="Pick last met date"
            />
          </FieldLabel>
          <FieldLabel label="Last contacted">
            <DatePickerField
              value={profile.lastContactedDate}
              onChange={saveLastContactedDate}
              onClear={() => saveLastContactedDate(null)}
              placeholder="Pick last contacted date"
            />
          </FieldLabel>
          <FieldLabel label="How we met">
            <InlineInput
              value={profile.howWeMet ?? ''}
              onChangeText={(text) =>
                setData((prev) =>
                  prev ? { ...prev, profile: { ...prev.profile, howWeMet: text } } : prev,
                )
              }
              placeholder="Where and how you first connected"
              multiline
            />
          </FieldLabel>
          <FieldLabel label="Last met note">
            <InlineInput
              value={profile.lastMetNote ?? ''}
              onChangeText={(text) =>
                setData((prev) =>
                  prev ? { ...prev, profile: { ...prev.profile, lastMetNote: text } } : prev,
                )
              }
              placeholder="What you talked about last time"
              multiline
            />
          </FieldLabel>
          <FieldLabel label="Notes">
            <InlineInput
              value={profile.freeformNotes ?? ''}
              onChangeText={(text) =>
                setData((prev) =>
                  prev ? { ...prev, profile: { ...prev.profile, freeformNotes: text } } : prev,
                )
              }
              placeholder="Anything worth remembering"
              multiline
            />
          </FieldLabel>
          {overviewIsDirty ? <SaveButton onPress={saveOverviewNotes} /> : null}
        </SectionCard>

        <SectionCard
          title="Family & People"
          subtitle={profile.relationshipStatus ?? 'Partner, kids, pets'}>
          {relatedPeople.map((person) => {
            const isNew = unsavedRelatedIds.has(person.id);
            const isDirty = isRelatedPersonDirty(person);
            return (
            <SubCard key={person.id} saved={!isDirty && !isNew}>
              <View style={styles.subCardHeader}>
                <Text style={styles.subCardTitle}>{relationshipLabel(person.relationship)}</Text>
                <RemoveButton
                  onPress={async () => {
                    await deleteRelatedPerson(person.id);
                    setData((prev) =>
                      prev
                        ? {
                            ...prev,
                            relatedPeople: prev.relatedPeople.filter((r) => r.id !== person.id),
                          }
                        : prev,
                    );
                    relatedBaselinesRef.current.delete(person.id);
                    setUnsavedRelatedIds((current) => {
                      const next = new Set(current);
                      next.delete(person.id);
                      return next;
                    });
                  }}
                />
              </View>
              <InlineInput
                value={person.name}
                onChangeText={(text) =>
                  setData((prev) =>
                    prev
                      ? {
                          ...prev,
                          relatedPeople: prev.relatedPeople.map((r) =>
                            r.id === person.id ? { ...r, name: text } : r,
                          ),
                        }
                      : prev,
                  )
                }
                placeholder="Name"
              />
              <FieldLabel label="Birthday">
                <BirthdayPickerField
                  day={person.birthdayDay}
                  month={person.birthdayMonth}
                  year={person.birthdayYear}
                  onChange={(value) => autoSaveRelatedBirthday(person, value)}
                  placeholder="Pick birthday"
                />
              </FieldLabel>
              <InlineInput
                value={person.notes ?? ''}
                onChangeText={(text) =>
                  setData((prev) =>
                    prev
                      ? {
                          ...prev,
                          relatedPeople: prev.relatedPeople.map((r) =>
                            r.id === person.id ? { ...r, notes: text } : r,
                          ),
                        }
                      : prev,
                  )
                }
                placeholder={
                  person.relationship === 'pet' ? 'Notes (breed, etc.)' : 'Notes (age, etc.)'
                }
              />
              {isDirty ? <SaveButton onPress={() => saveRelatedPerson(person)} /> : null}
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
                  const newId = await addRelatedPerson(profileId, option.value);
                  setData((prev) =>
                    prev
                      ? {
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
                            },
                          ],
                        }
                      : prev,
                  );
                  setUnsavedRelatedIds((current) => new Set(current).add(newId));
                }}
              />
            ))}
          </View>
        </SectionCard>

        <SectionCard title="Life events" subtitle="Moves, milestones, moments">
          {lifeEvents.map((event) => {
            const isNew = unsavedLifeEventIds.has(event.id);
            const isDirty = isLifeEventDirty(event);
            return (
            <SubCard key={event.id} saved={!isDirty && !isNew}>
              <View style={styles.subCardHeader}>
                <Text style={styles.subCardTitle}>{event.title || 'New event'}</Text>
                <RemoveButton
                  onPress={async () => {
                    await deleteLifeEvent(event.id);
                    setData((prev) =>
                      prev
                        ? {
                            ...prev,
                            lifeEvents: prev.lifeEvents.filter((e) => e.id !== event.id),
                          }
                        : prev,
                    );
                    lifeEventBaselinesRef.current.delete(event.id);
                    setUnsavedLifeEventIds((current) => {
                      const next = new Set(current);
                      next.delete(event.id);
                      return next;
                    });
                    rescheduleNotificationsInBackground();
                  }}
                />
              </View>
              <FieldLabel label="When">
                <DatePickerField
                  value={event.eventDate}
                  onChange={(iso) => autoSaveLifeEventDate(event, iso)}
                  onClear={() => autoSaveLifeEventDate(event, null)}
                  placeholder="Pick date"
                />
              </FieldLabel>
              <InlineInput
                value={event.title}
                onChangeText={(text) =>
                  setData((prev) =>
                    prev
                      ? {
                          ...prev,
                          lifeEvents: prev.lifeEvents.map((e) =>
                            e.id === event.id ? { ...e, title: text } : e,
                          ),
                        }
                      : prev,
                  )
                }
                placeholder="What happened"
              />
              <InlineInput
                value={event.note ?? ''}
                onChangeText={(text) =>
                  setData((prev) =>
                    prev
                      ? {
                          ...prev,
                          lifeEvents: prev.lifeEvents.map((e) =>
                            e.id === event.id ? { ...e, note: text } : e,
                          ),
                        }
                      : prev,
                  )
                }
                placeholder="Optional note"
                multiline
              />
              <Pressable
                style={styles.toggleRow}
                onPress={() => toggleLifeEventFollowUp(event)}>
                <Ionicons
                  name={event.followUpEnabled ? 'checkbox' : 'square-outline'}
                  size={20}
                  color={theme.colors.accent}
                />
                <Text style={styles.toggleLabel}>Follow up on this</Text>
              </Pressable>
              {isDirty ? <SaveButton onPress={() => saveLifeEvent(event)} /> : null}
            </SubCard>
            );
          })}
          <DashedAddButton
            label="+ Add life event"
            onPress={async () => {
              if (!profileId) return;
              const newId = await addLifeEvent(profileId);
              setData((prev) =>
                prev
                  ? {
                      ...prev,
                      lifeEvents: [
                        ...prev.lifeEvents,
                        {
                          id: newId,
                          profileId,
                          whenLabel: '',
                          title: '',
                          note: null,
                          eventDate: null,
                          followUpEnabled: false,
                          sortOrder: prev.lifeEvents.length,
                        },
                      ],
                    }
                  : prev,
              );
              setUnsavedLifeEventIds((current) => new Set(current).add(newId));
            }}
          />
        </SectionCard>

        <SectionCard title="Preferences" subtitle="Gift ideas, topics, places, avoid">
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
                        onChangeText={(text) =>
                          setData((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  preferences: prev.preferences.map((p) =>
                                    p.id === pref.id ? { ...p, value: text } : p,
                                  ),
                                }
                              : prev,
                          )
                        }
                        onPersist={() => void persistPreference(pref.id)}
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
                    setUnsavedPreferenceIds((current) => new Set(current).add(newId));
                    setFocusPreferenceId(newId);
                  }}
                />
              </View>
            );
          })}
        </SectionCard>

        <SectionCard title="Follow-ups" subtitle="To-dos with reminders">
          {activeFollowUps.map(renderFollowUpCard)}
          {pastFollowUps.length > 0 ? (
            <CollapsibleSubSection title="Past follow ups" count={pastFollowUps.length}>
              {pastFollowUps.map(renderFollowUpCard)}
            </CollapsibleSubSection>
          ) : null}
          {unsavedFollowUpIds.size === 0 ? (
            <DashedAddButton
              label="+ Add follow-up"
              onPress={async () => {
                if (!profileId) return;
                const newId = await addFollowUp(profileId);
                setData((prev) =>
                  prev
                    ? {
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
                            sortOrder: prev.followUps.length,
                          },
                        ],
                      }
                    : prev,
                );
                setUnsavedFollowUpIds((current) => new Set(current).add(newId));
                requestAnimationFrame(() => {
                  scrollRef.current?.scrollToEnd({ animated: true });
                });
              }}
            />
          ) : null}
        </SectionCard>
      </KeyboardAwareScrollView>

      <Modal visible={noteModalOpen} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Add note</Text>
            <TextInput
              value={noteDraft}
              onChangeText={setNoteDraft}
              placeholder="What do you want to remember?"
              placeholderTextColor={theme.colors.text.tertiary}
              style={styles.modalInput}
              multiline
              autoFocus
            />
            <View style={styles.modalActions}>
              <Pressable onPress={() => setNoteModalOpen(false)} style={styles.modalButtonGhost}>
                <Text style={styles.modalGhostLabel}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={handleSaveNote}
                disabled={savingNote}
                style={styles.modalButtonPrimary}>
                <Text style={styles.modalPrimaryLabel}>{savingNote ? 'Saving…' : 'Save'}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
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
  stickyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing[3],
    paddingHorizontal: theme.spacing[4],
    paddingTop: theme.spacing[1],
    paddingBottom: theme.spacing[2],
    backgroundColor: theme.colors.background,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.colors.border,
  },
  stickyHeaderText: {
    flex: 1,
    gap: theme.spacing[1],
  },
  metaChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing[2],
  },
  pushNotice: {
    fontSize: theme.font.sizes.meta,
    color: theme.colors.text.secondary,
    lineHeight: 20,
    marginBottom: theme.spacing[2],
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    maxWidth: '100%',
    paddingHorizontal: theme.spacing[2],
    paddingVertical: 5,
    borderRadius: theme.radius.full,
  },
  metaChipAccent: {
    backgroundColor: theme.colors.accentSoft,
  },
  metaChipNeutral: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  metaChipText: {
    flexShrink: 1,
    fontSize: theme.font.sizes.caption,
    fontWeight: theme.font.weights.medium,
    color: theme.colors.text.secondary,
  },
  metaChipTextAccent: {
    color: theme.colors.accent,
  },
  name: {
    fontSize: theme.font.sizes.title,
    fontWeight: theme.font.weights.semibold,
    color: theme.colors.text.primary,
  },
  actions: {
    gap: theme.spacing[3],
    paddingHorizontal: theme.spacing[4],
    marginBottom: theme.spacing[4],
  },
  actionsRow: {
    flexDirection: 'row',
    gap: theme.spacing[3],
  },
  loggedTodayHint: {
    fontSize: theme.font.sizes.meta,
    color: theme.colors.text.secondary,
    textAlign: 'center',
  },
  reminderToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing[3],
    marginBottom: theme.spacing[3],
    paddingBottom: theme.spacing[3],
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.colors.border,
  },
  reminderToggleCopy: {
    flex: 1,
    gap: 4,
  },
  reminderToggleTitle: {
    fontSize: theme.font.sizes.body,
    fontWeight: theme.font.weights.medium,
    color: theme.colors.text.primary,
  },
  reminderToggleSubtitle: {
    fontSize: theme.font.sizes.meta,
    color: theme.colors.text.secondary,
    lineHeight: 18,
  },
  subCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing[2],
  },
  followUpHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing[2],
    marginBottom: theme.spacing[1],
  },
  followUpCheckbox: {
    flexShrink: 0,
  },
  followUpHeaderSpacer: {
    flex: 1,
  },
  compactInput: {
    minHeight: 36,
    paddingVertical: theme.spacing[1],
  },
  followUpDateRow: {
    marginTop: theme.spacing[1],
  },
  subCardTitle: {
    flex: 1,
    fontSize: theme.font.sizes.caption,
    fontWeight: theme.font.weights.semibold,
    color: theme.colors.text.tertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  addRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing[2],
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing[2],
  },
  toggleLabel: {
    fontSize: theme.font.sizes.meta,
    color: theme.colors.text.secondary,
  },
  prefGroup: {
    gap: theme.spacing[2],
  },
  prefLabel: {
    fontSize: theme.font.sizes.caption,
    fontWeight: theme.font.weights.semibold,
    color: theme.colors.text.tertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  prefPillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing[2],
    alignItems: 'flex-start',
    paddingTop: theme.spacing[1],
  },
  prefPillWrap: {
    position: 'relative',
    alignSelf: 'flex-start',
    maxWidth: '100%',
    marginTop: theme.spacing[2],
    paddingTop: theme.spacing[1],
  },
  prefPill: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.full,
    paddingHorizontal: theme.spacing[3],
    paddingVertical: 7,
    backgroundColor: theme.colors.background,
    maxWidth: 260,
  },
  prefPillSaved: {
    backgroundColor: theme.colors.accentSoft,
    borderColor: theme.colors.accent,
  },
  prefPillInput: {
    fontSize: theme.font.sizes.meta,
    color: theme.colors.text.primary,
    padding: 0,
    margin: 0,
    minWidth: 40,
  },
  prefPillRemove: {
    position: 'absolute',
    top: -6,
    right: -6,
    zIndex: 2,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.full,
  },
  checkbox: {
    marginRight: 'auto',
  },
  checkboxPlaceholder: {
    width: 22,
    marginRight: 'auto',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'center',
    padding: theme.spacing[5],
  },
  modalCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius['2xl'],
    padding: theme.spacing[4],
    gap: theme.spacing[3],
  },
  modalTitle: {
    fontSize: theme.font.sizes.section,
    fontWeight: theme.font.weights.semibold,
    color: theme.colors.text.primary,
  },
  modalInput: {
    minHeight: 100,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: theme.spacing[3],
    fontSize: theme.font.sizes.body,
    color: theme.colors.text.primary,
    textAlignVertical: 'top',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: theme.spacing[2],
  },
  modalButtonGhost: {
    paddingHorizontal: theme.spacing[4],
    paddingVertical: 10,
  },
  modalGhostLabel: {
    color: theme.colors.text.secondary,
    fontWeight: theme.font.weights.medium,
  },
  modalButtonPrimary: {
    backgroundColor: theme.colors.accent,
    borderRadius: theme.radius.full,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: 10,
  },
  modalPrimaryLabel: {
    color: '#FFFFFF',
    fontWeight: theme.font.weights.semibold,
  },
});
