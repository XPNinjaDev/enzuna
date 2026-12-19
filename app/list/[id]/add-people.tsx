import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { CheckBox } from '@/components/people/CreateListSheet';
import { PeopleListRow } from '@/components/people/PeopleListRow';
import { Screen } from '@/components/ui/Screen';
import { theme, type PaperPalette } from '@/constants/theme';
import { trackListMembersAdded } from '@/lib/analytics/events';
import { addContactsToList } from '@/lib/database/contact-lists';
import { getPeopleList, type PeopleListItem } from '@/lib/database/contacts';
import { useTheme, useThemedStyles } from '@/lib/theme-pack/useTheme';
import { groupIncludesMember } from '@/lib/utils/contact-sync';

export default function AddPeopleScreen() {
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);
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
  }, [addSelected, navigation, saving, selectedIds.size, styles]);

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
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={16} color={paper.text.tertiary} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search people"
            placeholderTextColor={paper.text.tertiary}
            style={styles.searchInput}
            autoCorrect={false}
            accessibilityLabel="Search people"
          />
          {query.length > 0 ? (
            <Pressable
              onPress={() => setQuery('')}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              style={styles.searchClear}>
              <Ionicons name="close-circle" size={18} color={paper.text.tertiary} />
            </Pressable>
          ) : null}
        </View>
        <Text style={styles.count}>
          {selectedIds.size} selected
          {memberIds.size > 0 ? ` · ${memberIds.size} already included` : ''}
        </Text>
      </View>
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.listContent}
        renderItem={({ item, index }) => {
          const checked = selectedIds.has(item.id);
          return (
            <PeopleListRow
              person={item}
              onPress={() => toggle(item)}
              hideBorder={index === filtered.length - 1}
              accessibilityLabel={`${checked ? 'Deselect' : 'Select'} ${item.displayName}`}
              trailing={<CheckBox checked={checked} />}
            />
          );
        }}
        ListEmptyComponent={
          <Text style={styles.empty}>
            {query.trim()
              ? `No one matching “${query.trim()}”.`
              : 'Everyone in your contacts is already in this list.'}
          </Text>
        }
      />
    </Screen>
  );
}

const createStyles = (paper: PaperPalette) =>
  StyleSheet.create({
    searchWrap: {
      paddingHorizontal: theme.spacing[6],
      paddingTop: theme.spacing[2],
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: paper.hairline,
    },
    searchBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      minHeight: 42,
      borderWidth: 1,
      borderColor: paper.border,
      borderRadius: theme.radius.full,
      paddingHorizontal: 14,
      backgroundColor: paper.surface,
    },
    searchInput: {
      flex: 1,
      fontSize: 14.5,
      color: paper.text.primary,
      paddingVertical: 8,
    },
    searchClear: {
      paddingLeft: 4,
    },
    count: {
      marginTop: 10,
      fontSize: 13,
      color: paper.text.secondary,
    },
    listContent: {
      paddingBottom: theme.spacing[8],
    },
    add: {
      color: paper.navy,
      fontSize: 15,
      fontWeight: theme.font.weights.semibold,
    },
    addDisabled: {
      opacity: 0.4,
    },
    empty: {
      padding: theme.spacing[6],
      textAlign: 'center',
      color: paper.text.secondary,
      fontSize: 14.5,
      lineHeight: 22,
    },
  });
