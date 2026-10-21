import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { PeopleListRow } from '@/components/people/PeopleListRow';
import { Screen } from '@/components/ui/Screen';
import { theme } from '@/constants/theme';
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

export default function EditListScreen() {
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
  }, [dirty, navigation, save, saving]);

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
          <ActivityIndicator color={theme.colors.accent} />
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
          style={styles.nameInput}
          accessibilityLabel="List name"
        />
        {error ? <Text style={styles.error}>{listNameErrorMessage(error)}</Text> : null}
      </View>
      <Text style={styles.sectionLabel}>
        INCLUDED · {visibleMembers.length} {visibleMembers.length === 1 ? 'PERSON' : 'PEOPLE'}
      </Text>
      <Pressable
        style={styles.addRow}
        onPress={() => router.push({ pathname: '/list/[id]/add-people', params: { id: list.id } })}
        accessibilityRole="button"
        accessibilityLabel="Add people">
        <View style={styles.addIcon}>
          <Ionicons name="add" size={22} color={theme.colors.onAccent} />
        </View>
        <Text style={styles.addLabel}>Add people</Text>
        <Ionicons name="chevron-forward" size={18} color={theme.colors.text.tertiary} />
      </Pressable>
      <FlatList
        data={visibleMembers}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
          <PeopleListRow
            person={item}
            trailing={
              <Pressable
                onPress={() => removePerson(item)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${item.displayName} from ${list.name}`}
                style={styles.bin}>
                <Ionicons name="trash-outline" size={18} color={theme.colors.text.tertiary} />
              </Pressable>
            }
          />
        )}
        ListFooterComponent={
          <Pressable
            onPress={confirmDelete}
            style={styles.deleteButton}
            accessibilityRole="button"
            accessibilityLabel={`Delete ${list.name}`}>
            <Text style={styles.deleteLabel}>Delete list</Text>
          </Pressable>
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  nameBlock: {
    paddingHorizontal: theme.spacing[4],
    paddingTop: theme.spacing[2],
  },
  fieldLabel: {
    fontSize: theme.font.sizes.caption,
    fontWeight: theme.font.weights.semibold,
    color: theme.colors.text.tertiary,
    letterSpacing: 0.6,
    marginBottom: theme.spacing[2],
  },
  nameInput: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.spacing[3],
    paddingVertical: 12,
    fontSize: theme.font.sizes.body,
    color: theme.colors.text.primary,
    backgroundColor: theme.colors.surface,
  },
  error: {
    marginTop: theme.spacing[2],
    color: theme.colors.destructive,
    fontSize: theme.font.sizes.meta,
  },
  sectionLabel: {
    paddingHorizontal: theme.spacing[4],
    marginTop: theme.spacing[5],
    marginBottom: theme.spacing[2],
    fontSize: theme.font.sizes.caption,
    fontWeight: theme.font.weights.semibold,
    color: theme.colors.text.tertiary,
    letterSpacing: 0.6,
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing[3],
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[2],
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  addIcon: {
    width: 36,
    height: 36,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addLabel: {
    flex: 1,
    fontSize: theme.font.sizes.body,
    fontWeight: theme.font.weights.medium,
    color: theme.colors.text.primary,
  },
  listContent: {
    paddingBottom: theme.spacing[8],
  },
  bin: {
    minWidth: 36,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteButton: {
    marginTop: theme.spacing[6],
    marginHorizontal: theme.spacing[4],
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteLabel: {
    color: theme.colors.destructive,
    fontSize: theme.font.sizes.body,
    fontWeight: theme.font.weights.medium,
  },
  save: {
    color: theme.colors.accent,
    fontSize: theme.font.sizes.body,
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
    color: theme.colors.text.secondary,
    fontSize: theme.font.sizes.body,
    textAlign: 'center',
  },
});
