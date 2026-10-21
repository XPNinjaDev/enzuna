import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { CheckBox } from '@/components/people/CreateListSheet';
import { PeopleListRow } from '@/components/people/PeopleListRow';
import { Screen } from '@/components/ui/Screen';
import { theme } from '@/constants/theme';
import { trackListMembersAdded } from '@/lib/analytics/events';
import { addContactsToList } from '@/lib/database/contact-lists';
import { getPeopleList, type PeopleListItem } from '@/lib/database/contacts';
import { groupIncludesMember } from '@/lib/utils/contact-sync';

export default function AddPeopleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const navigation = useNavigation();
  const router = useRouter();
  const [people, setPeople] = useState<PeopleListItem[]>([]);
  const [memberIds, setMemberIds] = useState<Set<string>>(() => new Set());
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [query, setQuery] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    const [everyone, members] = await Promise.all([getPeopleList('az'), getPeopleList('az', id)]);
    const ids = new Set(members.flatMap((person) => person.sourceContactIds));
    setMemberIds(ids);
    setPeople(everyone.filter((person) => !groupIncludesMember(person.sourceContactIds, ids)));
  }, [id]);

  useEffect(() => {
    load().catch(console.error);
  }, [load]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return people;
    return people.filter((person) => person.displayName.toLowerCase().includes(needle));
  }, [people, query]);

  const addSelected = useCallback(async () => {
    if (!id || selectedIds.size === 0 || saving) return;
    setSaving(true);
    try {
      const contactIds = people
        .filter((person) => selectedIds.has(person.id))
        .flatMap((person) => person.sourceContactIds);
      const added = await addContactsToList(id, contactIds);
      if (added > 0) trackListMembersAdded(added);
      router.back();
    } catch (error) {
      console.error(error);
    } finally {
      setSaving(false);
    }
  }, [id, people, router, saving, selectedIds]);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: 'Add people',
      headerRight: () => (
        <Pressable
          onPress={() => {
            void addSelected();
          }}
          disabled={selectedIds.size === 0 || saving}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Add">
          <Text style={[styles.add, (selectedIds.size === 0 || saving) && styles.addDisabled]}>
            Add
          </Text>
        </Pressable>
      ),
    });
  }, [addSelected, navigation, saving, selectedIds.size]);

  function toggle(person: PeopleListItem) {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(person.id)) next.delete(person.id);
      else next.add(person.id);
      return next;
    });
  }

  return (
    <Screen edges={['bottom']}>
      <View style={styles.searchWrap}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search people"
          placeholderTextColor={theme.colors.text.tertiary}
          style={styles.search}
          autoCorrect={false}
          accessibilityLabel="Search people"
        />
        <Text style={styles.count}>
          {selectedIds.size} selected
          {memberIds.size > 0 ? ` · ${memberIds.size} already included` : ''}
        </Text>
      </View>
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => {
          const checked = selectedIds.has(item.id);
          return (
            <PeopleListRow
              person={item}
              onPress={() => toggle(item)}
              accessibilityLabel={`${checked ? 'Deselect' : 'Select'} ${item.displayName}`}
              trailing={<CheckBox checked={checked} />}
            />
          );
        }}
        ListEmptyComponent={<Text style={styles.empty}>Everyone in your contacts is already in this list.</Text>}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  searchWrap: {
    paddingHorizontal: theme.spacing[4],
    paddingBottom: theme.spacing[2],
  },
  search: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.full,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: 10,
    fontSize: theme.font.sizes.subhead,
    color: theme.colors.text.primary,
    backgroundColor: theme.colors.surface,
  },
  count: {
    marginTop: theme.spacing[2],
    fontSize: theme.font.sizes.meta,
    color: theme.colors.text.secondary,
  },
  add: {
    color: theme.colors.accent,
    fontSize: theme.font.sizes.body,
    fontWeight: theme.font.weights.semibold,
  },
  addDisabled: {
    opacity: 0.4,
  },
  empty: {
    padding: theme.spacing[6],
    textAlign: 'center',
    color: theme.colors.text.secondary,
    fontSize: theme.font.sizes.body,
    lineHeight: 22,
  },
});
