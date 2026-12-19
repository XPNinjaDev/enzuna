import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Avatar } from '@/components/ui/Avatar';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { theme, type PaperPalette, type PaperTextStyles } from '@/constants/theme';
import { getPeopleList, type PeopleListItem } from '@/lib/database/contacts';
import { hasInverseRelatedLink } from '@/lib/database/profiles';
import {
  filterAndRankRelatedContacts,
  inverseRelationshipFor,
} from '@/lib/database/related-people-ops';
import type { RelatedPersonRelationship } from '@/lib/database/types';
import { useTheme, useThemedStyles } from '@/lib/theme-pack/useTheme';
import { groupIncludesMember } from '@/lib/utils/contact-sync';
import {
  ageFromBirthYear,
  formatBirthdayHeader,
  formatLastInTouch,
} from '@/lib/utils/dates';

export type LinkableRelationship = Exclude<RelatedPersonRelationship, 'pet'>;

type RelatedPersonPickerSheetProps = {
  visible: boolean;
  mode: 'add' | 'link-existing';
  relationship: LinkableRelationship;
  ownerContactId: string;
  ownerDisplayName: string;
  ownerFirstName?: string | null;
  excludedContactIds: string[];
  initialQuery?: string;
  onClose: () => void;
  onSelectContact: (
    contact: PeopleListItem,
    options: { reciprocal: boolean },
  ) => void | Promise<void>;
  onAddManual?: (name: string) => void | Promise<void>;
};

function firstNameOf(firstName: string | null | undefined, displayName: string): string {
  const cleanFirst = firstName?.trim();
  if (cleanFirst) return cleanFirst;
  return displayName.trim().split(/\s+/)[0] || displayName;
}

function sheetTitleFor(
  mode: 'add' | 'link-existing',
  relationship: LinkableRelationship,
  ownerShortName: string,
): string {
  if (mode === 'link-existing') return 'Link contact';
  if (relationship === 'partner') return `Add ${ownerShortName}'s partner`;
  if (relationship === 'parent') return `Add ${ownerShortName}'s parent`;
  if (relationship === 'sibling') return `Add ${ownerShortName}'s sibling`;
  if (relationship === 'kid') return `Add ${ownerShortName}'s kid`;
  return `Add someone for ${ownerShortName}`;
}

function contactRowMeta(person: PeopleListItem): string | null {
  const birthday = formatBirthdayHeader(
    person.birthdayDay,
    person.birthdayMonth,
    person.birthdayYear,
  );
  if (birthday) {
    const age = ageFromBirthYear(person.birthdayYear);
    return age != null ? `Birthday ${birthday} (${age})` : `Birthday ${birthday}`;
  }
  const lastInTouch = formatLastInTouch(person.lastMetDate, person.lastContactedDate);
  if (lastInTouch) return `Last in touch ${lastInTouch}`;
  if (person.phone?.trim()) return person.phone.trim();
  if (person.email?.trim()) return person.email.trim();
  return null;
}

export function RelatedPersonPickerSheet({
  visible,
  mode,
  relationship,
  ownerContactId,
  ownerDisplayName,
  ownerFirstName,
  excludedContactIds,
  initialQuery = '',
  onClose,
  onSelectContact,
  onAddManual,
}: RelatedPersonPickerSheetProps) {
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [people, setPeople] = useState<PeopleListItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedContact, setSelectedContact] = useState<PeopleListItem | null>(null);
  const [reciprocal, setReciprocal] = useState(true);
  const [alreadyLinkedBack, setAlreadyLinkedBack] = useState(false);
  const [checkingInverse, setCheckingInverse] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const inverseCheckIdRef = useRef(0);

  const excludedKey = excludedContactIds.join('\u0000');

  useEffect(() => {
    if (!visible) return;

    let cancelled = false;
    setQuery(initialQuery);
    setSelectedContact(null);
    setReciprocal(true);
    setAlreadyLinkedBack(false);
    setCheckingInverse(false);
    setSubmitting(false);
    setLoading(true);

    getPeopleList('az')
      .then((rows) => {
        if (cancelled) return;
        const excluded = new Set([ownerContactId, ...(excludedKey ? excludedKey.split('\u0000') : [])]);
        setPeople(rows.filter((person) => !groupIncludesMember(person.sourceContactIds, excluded)));
      })
      .catch((error) => {
        console.error(error);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [visible, ownerContactId, excludedKey, initialQuery]);

  const trimmedQuery = query.trim();
  const filtered = useMemo(
    () => filterAndRankRelatedContacts(people, trimmedQuery),
    [people, trimmedQuery],
  );

  const inverseRelationship = inverseRelationshipFor(relationship);
  const supportsReciprocal = inverseRelationship !== null;
  const ownerShortName = firstNameOf(ownerFirstName, ownerDisplayName);
  const selectedShortName = selectedContact
    ? firstNameOf(selectedContact.firstName, selectedContact.displayName)
    : '';

  async function handleRowPress(person: PeopleListItem) {
    if (submitting) return;

    if (!supportsReciprocal) {
      setSubmitting(true);
      try {
        Keyboard.dismiss();
        await onSelectContact(person, { reciprocal: false });
      } finally {
        setSubmitting(false);
      }
      return;
    }

    Keyboard.dismiss();
    setSelectedContact(person);
    const checkId = ++inverseCheckIdRef.current;
    setCheckingInverse(true);
    try {
      const inverseExists = await hasInverseRelatedLink(ownerContactId, person.id);
      if (inverseCheckIdRef.current !== checkId) return;
      setAlreadyLinkedBack(inverseExists);
      setReciprocal(!inverseExists);
    } catch (error) {
      console.error(error);
      if (inverseCheckIdRef.current !== checkId) return;
      setAlreadyLinkedBack(false);
      setReciprocal(true);
    } finally {
      if (inverseCheckIdRef.current === checkId) {
        setCheckingInverse(false);
      }
    }
  }

  async function handleConfirmPartner() {
    if (!selectedContact || submitting) return;
    setSubmitting(true);
    try {
      await onSelectContact(selectedContact, {
        reciprocal: !alreadyLinkedBack && reciprocal,
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleManualAdd(name: string) {
    if (!onAddManual || submitting) return;
    setSubmitting(true);
    try {
      Keyboard.dismiss();
      await onAddManual(name);
    } finally {
      setSubmitting(false);
    }
  }

  const showTypedFallback = mode === 'add' && trimmedQuery.length > 0 && !selectedContact;
  const showEmptyFallback = mode === 'add' && trimmedQuery.length === 0 && !selectedContact;

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      sheetStyle={[styles.sheet, styles.sheetDefault]}>
      <Text style={styles.title} numberOfLines={1}>
        {sheetTitleFor(mode, relationship, ownerShortName)}
      </Text>
      <Text style={styles.subtitle}>
        {mode === 'link-existing'
          ? 'Connect this entry to someone in your contacts'
          : 'Pick from contacts or type any name'}
      </Text>

      <View style={styles.searchBar}>
        <Ionicons name="search-outline" size={16} color={paper.text.tertiary} />
        <TextInput
          value={query}
          onChangeText={(text) => {
            setQuery(text);
            if (selectedContact) {
              setSelectedContact(null);
            }
          }}
          placeholder={mode === 'link-existing' ? 'Search contacts' : 'Search contacts or type a name'}
          placeholderTextColor={paper.text.tertiary}
          style={styles.searchInput}
          autoCorrect={false}
          autoCapitalize="words"
          autoFocus
          accessibilityLabel="Search contacts"
        />
        {query.length > 0 ? (
          <Pressable
            onPress={() => {
              setQuery('');
              setSelectedContact(null);
            }}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Clear search">
            <Ionicons name="close-circle" size={18} color={paper.text.tertiary} />
          </Pressable>
        ) : null}
      </View>

      {loading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator color={paper.navy} />
        </View>
      ) : (
        <View style={styles.listCard}>
          <FlatList
            data={filtered}
            keyExtractor={(item) => item.id}
            style={styles.list}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            renderItem={({ item, index }) => {
              const isSelected = selectedContact?.id === item.id;
              const meta = contactRowMeta(item);
              const isLast = index === filtered.length - 1;
              return (
                <Pressable
                  onPress={() => {
                    void handleRowPress(item);
                  }}
                  disabled={submitting}
                  style={({ pressed }) => [
                    styles.row,
                    isSelected && styles.rowSelected,
                    isLast && styles.rowLast,
                    pressed && styles.pressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={`Select ${item.displayName}`}>
                  <Avatar
                    name={item.displayName}
                    firstName={item.firstName}
                    middleName={item.middleName}
                    lastName={item.lastName}
                    photoUri={item.photoUri}
                    cacheKey={item.updatedAt}
                    size="sm"
                  />
                  <View style={styles.rowText}>
                    <Text
                      style={[styles.rowName, isSelected && styles.rowNameSelected]}
                      numberOfLines={1}>
                      {item.displayName}
                    </Text>
                    {meta ? (
                      <Text style={styles.rowMeta} numberOfLines={1}>
                        {meta}
                      </Text>
                    ) : null}
                  </View>
                  {isSelected ? (
                    <View style={styles.checkBadge}>
                      <Ionicons name="checkmark" size={13} color={paper.onAccent} />
                    </View>
                  ) : (
                    <Ionicons
                      name="chevron-forward"
                      size={16}
                      color={paper.text.tertiary}
                    />
                  )}
                </Pressable>
              );
            }}
            ListEmptyComponent={
              <View style={styles.emptyWrap}>
                <Text style={styles.emptyText}>
                  {trimmedQuery
                    ? `No contacts matching “${trimmedQuery}”.`
                    : 'No available contacts to link.'}
                </Text>
              </View>
            }
          />
        </View>
      )}

      {supportsReciprocal && inverseRelationship && selectedContact ? (
        <View style={styles.confirmBlock}>
          {!alreadyLinkedBack ? (
            <View style={styles.toggleCard}>
              <View style={styles.toggleCopy}>
                <Text style={styles.toggleTitle}>
                  Also add {ownerShortName} as {selectedShortName}&apos;s {inverseRelationship}
                </Text>
                <Text style={styles.toggleSubtitle}>
                  Links both profiles so you can jump either way
                </Text>
              </View>
              <Switch
                value={reciprocal}
                onValueChange={setReciprocal}
                disabled={checkingInverse || submitting}
                trackColor={{
                  false: paper.switchTrackOff,
                  true: paper.navy,
                }}
                thumbColor={paper.surface}
              />
            </View>
          ) : (
            <Text style={styles.alreadyLinkedNote}>
              {selectedShortName} already links to {ownerShortName} on their profile.
            </Text>
          )}
          <Pressable
            onPress={() => {
              void handleConfirmPartner();
            }}
            disabled={checkingInverse || submitting}
            style={({ pressed }) => [
              styles.primaryButton,
              (checkingInverse || submitting) && styles.primaryButtonDisabled,
              pressed && styles.pressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel={`Link ${selectedContact.displayName}`}>
            <Text style={styles.primaryButtonLabel}>
              {submitting ? 'Linking…' : `Link ${selectedContact.displayName}`}
            </Text>
          </Pressable>
        </View>
      ) : showTypedFallback ? (
        <Pressable
          onPress={() => {
            void handleManualAdd(trimmedQuery);
          }}
          disabled={submitting}
          style={({ pressed }) => [styles.pinnedFallbackCard, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={`Add ${trimmedQuery} without linking`}>
          <View style={styles.fallbackIcon}>
            <Ionicons name="add" size={18} color={paper.navy} />
          </View>
          <View style={styles.rowText}>
            <Text style={styles.fallbackTitle} numberOfLines={1}>
              Add “{trimmedQuery}” without linking
            </Text>
            <Text style={styles.rowMeta} numberOfLines={1}>
              Save as name only, not tied to Contacts
            </Text>
          </View>
        </Pressable>
      ) : showEmptyFallback ? (
        <Pressable
          onPress={() => {
            void handleManualAdd('');
          }}
          disabled={submitting}
          style={({ pressed }) => [styles.manualFooterButton, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Add by name without linking">
          <Text style={styles.manualFooterText}>Not in contacts? Add by name</Text>
        </Pressable>
      ) : null}
    </BottomSheet>
  );
}

const createStyles = (paper: PaperPalette, paperText: PaperTextStyles) =>
  StyleSheet.create({
    sheet: {
      paddingHorizontal: 22,
    },
    sheetDefault: {
      maxHeight: '84%',
    },
    title: {
      fontFamily: theme.font.serifSemibold,
      fontSize: 21,
      color: paper.text.primary,
      flexShrink: 0,
    },
    subtitle: {
      marginTop: 4,
      marginBottom: 12,
      fontSize: 13,
      color: paper.text.secondary,
      lineHeight: 19,
      flexShrink: 0,
    },
    searchBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      minHeight: 42,
      backgroundColor: paper.surface,
      borderWidth: 1,
      borderColor: paper.border,
      borderRadius: 12,
      paddingHorizontal: 12,
      marginBottom: 10,
      flexShrink: 0,
    },
    searchInput: {
      flex: 1,
      fontSize: 15,
      color: paper.text.primary,
      paddingVertical: 8,
    },
    loadingWrap: {
      paddingVertical: theme.spacing[6],
      alignItems: 'center',
    },
    listCard: {
      backgroundColor: paper.surface,
      borderWidth: 1,
      borderColor: paper.border,
      borderRadius: 16,
      overflow: 'hidden',
      flexShrink: 1,
      minHeight: 56,
    },
    list: {
      flexGrow: 0,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
      paddingHorizontal: 14,
      paddingVertical: 11,
      borderBottomWidth: 1,
      borderBottomColor: paper.hairline,
    },
    rowSelected: {
      backgroundColor: paper.accentSoft,
    },
    rowLast: {
      borderBottomWidth: 0,
    },
    rowText: {
      flex: 1,
      minWidth: 0,
    },
    rowName: {
      ...paperText.personName,
      fontSize: 16,
      lineHeight: 20,
    },
    rowNameSelected: {
      color: paper.navy,
    },
    rowMeta: {
      fontSize: 12.5,
      color: paper.text.secondary,
      marginTop: 1,
    },
    checkBadge: {
      width: 22,
      height: 22,
      borderRadius: theme.radius.full,
      backgroundColor: paper.navy,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pinnedFallbackCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
      marginTop: 10,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: 14,
      backgroundColor: paper.surfaceWarm,
      borderWidth: 1,
      borderColor: paper.accentBorder,
      flexShrink: 0,
    },
    fallbackIcon: {
      width: 34,
      height: 34,
      borderRadius: theme.radius.full,
      borderWidth: 1.5,
      borderStyle: 'dashed',
      borderColor: paper.navy,
      backgroundColor: paper.accentSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    fallbackTitle: {
      fontSize: 14.5,
      fontWeight: theme.font.weights.semibold,
      color: paper.navy,
    },
    emptyWrap: {
      paddingHorizontal: 16,
      paddingVertical: 16,
    },
    emptyText: {
      fontSize: 13.5,
      color: paper.text.tertiary,
      textAlign: 'center',
      lineHeight: 19,
    },
    confirmBlock: {
      marginTop: 12,
      gap: 12,
      flexShrink: 0,
    },
    toggleCard: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
      backgroundColor: paper.surface,
      borderWidth: 1,
      borderColor: paper.border,
      borderRadius: 14,
      paddingHorizontal: 14,
      paddingVertical: 11,
    },
    toggleCopy: {
      flex: 1,
      gap: 2,
    },
    toggleTitle: {
      fontSize: 14,
      fontWeight: theme.font.weights.semibold,
      color: paper.text.primary,
    },
    toggleSubtitle: {
      fontSize: 12,
      color: paper.text.secondary,
      lineHeight: 16,
    },
    alreadyLinkedNote: {
      fontSize: 12.5,
      color: paper.text.secondary,
      textAlign: 'center',
      lineHeight: 18,
    },
    primaryButton: {
      minHeight: 44,
      borderRadius: theme.radius.full,
      backgroundColor: paper.navy,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 20,
    },
    primaryButtonDisabled: {
      opacity: 0.45,
    },
    primaryButtonLabel: {
      fontSize: 15,
      fontWeight: theme.font.weights.semibold,
      color: paper.onAccent,
    },
    manualFooterButton: {
      marginTop: 12,
      alignSelf: 'center',
      paddingVertical: 6,
      paddingHorizontal: 12,
      flexShrink: 0,
    },
    manualFooterText: {
      fontSize: 13.5,
      fontWeight: theme.font.weights.medium,
      color: paper.navy,
    },
    pressed: {
      opacity: 0.72,
    },
  });
