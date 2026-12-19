import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { PeopleListRow } from '@/components/people/PeopleListRow';
import { Screen } from '@/components/ui/Screen';
import { theme, type PaperPalette, type PaperTextStyles } from '@/constants/theme';
import { trackListDeleted, trackListMembersRemoved, trackListViewed } from '@/lib/analytics/events';
import {
  deleteContactList,
  getContactList,
  listNameErrorMessage,
  saveContactListEdits,
  type ContactListSummary,
  type ListNameError,
} from '@/lib/database/contact-lists';
import { getPeopleList, type PeopleListItem } from '@/lib/database/contacts';
import { useTheme, useThemedStyles } from '@/lib/theme-pack/useTheme';

export default function EditListScreen() {
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { id } = useLocalSearchParams<{ id: string }>();
  const navigation = useNavigation();
  const router = useRouter();
  const [list, setList] = useState<ContactListSummary | null>(null);
  const [name, setName] = useState('');
  const [members, setMembers] = useState<PeopleListItem[]>([]);
  const [removedIds, setRemovedIds] = useState<Set<string>>(() => new Set());
  const [error, setError] = useState<ListNameError | null>(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const viewedRef = useRef(false);
  const dirtyRef = useRef(false);

  const load = useCallback(async () => {
    if (!id) return;
    const [nextList, nextMembers] = await Promise.all([
      getContactList(id),
      getPeopleList('az', id),
    ]);
    setList(nextList);
    setMembers(nextMembers);
    if (!dirtyRef.current) {
      setName(nextList?.name ?? '');
      setRemovedIds(new Set());
      setError(null);
    }
    setLoading(false);
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load().catch(console.error);
      if (!viewedRef.current) {
        viewedRef.current = true;
        trackListViewed();
      }
    }, [load]),
  );

  const visibleMembers = members.filter(
    (person) => !person.sourceContactIds.some((contactId) => removedIds.has(contactId)),
  );
  const dirty = list != null && (name.trim() !== list.name || removedIds.size > 0);

  const save = useCallback(async () => {
    if (!id || !dirty || saving) return;
    setSaving(true);
    setError(null);
    try {
      const removed = [...removedIds];
      const result = await saveContactListEdits(id, name, removed);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      if (removed.length > 0) trackListMembersRemoved(removed.length);
      router.back();
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  }, [dirty, id, name, removedIds, router, saving]);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: 'Edit list',
      headerRight: () => (
        <Pressable
          onPress={() => {
            void save();
          }}
          disabled={!dirty || saving}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Save">
          <Text style={[styles.save, (!dirty || saving) && styles.saveDisabled]}>Save</Text>
        </Pressable>
      ),
    });
  }, [dirty, navigation, save, saving, styles]);

  function removePerson(person: PeopleListItem) {
    dirtyRef.current = true;
    setRemovedIds((current) => {
      const next = new Set(current);
      for (const contactId of person.sourceContactIds) next.add(contactId);
      return next;
    });
  }

  function confirmDelete() {
    if (!list) return;
    Alert.alert(
      `Delete “${list.name}”?`,
      'People and their Enzuna details stay safe. Only this list is removed.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete list',
          style: 'destructive',
          onPress: () => {
            void deleteContactList(list.id)
              .then(() => {
                trackListDeleted();
                router.back();
              })
              .catch(console.error);
          },
        },
      ],
    );
  }

  if (loading) {
    return (
      <Screen edges={['bottom']}>
        <View style={styles.centered}>
          <ActivityIndicator color={paper.navy} />
        </View>
      </Screen>
    );
  }

  if (!list) {
    return (
      <Screen edges={['bottom']}>
        <View style={styles.centered}>
          <Text style={styles.empty}>This list is no longer available.</Text>
        </View>
      </Screen>
    );
  }

  return (
    <Screen edges={['bottom']}>
      <View style={styles.nameBlock}>
        <Text style={styles.fieldLabel}>LIST NAME</Text>
        <TextInput
          value={name}
          onChangeText={(text) => {
            dirtyRef.current = true;
            setName(text);
            setError(null);
          }}
          placeholder="List name"
          placeholderTextColor={paper.text.tertiary}
          style={styles.nameInput}
          accessibilityLabel="List name"
        />
        {error ? <Text style={styles.error}>{listNameErrorMessage(error)}</Text> : null}
      </View>
      <Text style={styles.sectionLabel}>
        INCLUDED · {visibleMembers.length} {visibleMembers.length === 1 ? 'PERSON' : 'PEOPLE'}
      </Text>
      <Pressable
        style={({ pressed }) => [styles.addRow, pressed && styles.pressed]}
        onPress={() => router.push({ pathname: '/list/[id]/add-people', params: { id: list.id } })}
        accessibilityRole="button"
        accessibilityLabel="Add people">
        <View style={styles.addIcon}>
          <Ionicons name="add" size={20} color={paper.navy} />
        </View>
        <Text style={styles.addLabel}>Add people</Text>
      </Pressable>
      <FlatList
        data={visibleMembers}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        renderItem={({ item, index }) => (
          <PeopleListRow
            person={item}
            hideBorder={index === visibleMembers.length - 1}
            trailing={
              <Pressable
                onPress={() => removePerson(item)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${item.displayName} from ${list.name}`}
                style={({ pressed }) => [styles.removeCircle, pressed && styles.pressed]}>
                <Ionicons name="remove" size={14} color={paper.clay} />
              </Pressable>
            }
          />
        )}
        ListEmptyComponent={
          <Text style={styles.emptyMembers}>No people in this list yet.</Text>
        }
        ListFooterComponent={
          <View style={styles.footer}>
            <Pressable
              onPress={confirmDelete}
              style={({ pressed }) => [styles.deleteButton, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={`Delete ${list.name}`}>
              <Text style={styles.deleteLabel}>Delete list</Text>
            </Pressable>
          </View>
        }
      />
    </Screen>
  );
}

const createStyles = (paper: PaperPalette, paperText: PaperTextStyles) =>
  StyleSheet.create({
    nameBlock: {
      paddingHorizontal: theme.spacing[6],
      paddingTop: theme.spacing[2],
    },
    fieldLabel: {
      ...paperText.eyebrow,
      marginBottom: 8,
    },
    nameInput: {
      borderWidth: 1,
      borderColor: paper.border,
      borderRadius: 14,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 15,
      color: paper.text.primary,
      backgroundColor: paper.surface,
    },
    error: {
      marginTop: 6,
      color: paper.clay,
      fontSize: 13,
    },
    sectionLabel: {
      ...paperText.eyebrow,
      paddingHorizontal: theme.spacing[6],
      marginTop: 22,
      marginBottom: 10,
    },
    addRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 13,
      paddingHorizontal: theme.spacing[6],
      paddingVertical: 12,
      borderTopWidth: 1,
      borderTopColor: paper.hairline,
      borderBottomWidth: 1,
      borderBottomColor: paper.hairline,
    },
    addIcon: {
      width: 40,
      height: 40,
      borderRadius: theme.radius.full,
      backgroundColor: paper.accentSoft,
      borderWidth: 1,
      borderColor: paper.accentBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    addLabel: {
      flex: 1,
      fontSize: 15,
      fontWeight: theme.font.weights.medium,
      color: paper.navy,
    },
    listContent: {
      paddingBottom: theme.spacing[8],
    },
    removeCircle: {
      width: 26,
      height: 26,
      borderRadius: theme.radius.full,
      backgroundColor: paper.claySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    emptyMembers: {
      paddingHorizontal: theme.spacing[6],
      paddingVertical: 24,
      fontSize: 14,
      color: paper.text.secondary,
    },
    footer: {
      marginTop: theme.spacing[6],
      paddingTop: theme.spacing[4],
      marginHorizontal: theme.spacing[6],
      borderTopWidth: 1,
      borderTopColor: paper.hairline,
      alignItems: 'center',
    },
    deleteButton: {
      minHeight: 44,
      paddingHorizontal: 16,
      alignItems: 'center',
      justifyContent: 'center',
    },
    deleteLabel: {
      color: paper.clay,
      fontSize: 14.5,
      fontWeight: theme.font.weights.medium,
    },
    save: {
      color: paper.navy,
      fontSize: 15,
      fontWeight: theme.font.weights.semibold,
    },
    saveDisabled: {
      opacity: 0.4,
    },
    centered: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: theme.spacing[6],
    },
    empty: {
      color: paper.text.secondary,
      fontSize: 15,
      textAlign: 'center',
    },
    pressed: {
      opacity: 0.65,
    },
  });
