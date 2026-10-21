import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { PeopleListRow } from '@/components/people/PeopleListRow';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { theme } from '@/constants/theme';
import {
  createContactList,
  listNameErrorMessage,
  type ListNameError,
} from '@/lib/database/contact-lists';
import { getPeopleList, type PeopleListItem } from '@/lib/database/contacts';
import { trackListCreated, trackListMembersAdded } from '@/lib/analytics/events';

type CreateListSheetProps = {
  visible: boolean;
  onClose: () => void;
  onCreated: (listId: string) => void;
};

export function CreateListSheet({ visible, onClose, onCreated }: CreateListSheetProps) {
  const [name, setName] = useState('');
  const [query, setQuery] = useState('');
  const [people, setPeople] = useState<PeopleListItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [error, setError] = useState<ListNameError | null>(null);
  const [saving, setSaving] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    if (!visible) return;
    setName('');
    setQuery('');
    setSelectedIds(new Set());
    setError(null);
    setSaving(false);
    if (!visible) return;
    getPeopleList('az').then(setPeople).catch(console.error);
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, (event) => {
      setKeyboardHeight(event.endCoordinates.height);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => setKeyboardHeight(0));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [visible]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return people;
    return people.filter((person) => person.displayName.toLowerCase().includes(needle));
  }, [people, query]);

  function toggle(person: PeopleListItem) {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(person.id)) next.delete(person.id);
      else next.add(person.id);
      return next;
    });
  }

  async function createList() {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      const contactIds = [...selectedIds];
      const result = await createContactList(name, contactIds);
      if (!result.ok || !result.id) {
        setError(result.ok ? 'empty' : result.error);
        return;
      }
      trackListCreated(contactIds.length);
      if (contactIds.length > 0) trackListMembersAdded(contactIds.length);
      onCreated(result.id);
    } catch (err) {
      console.error(err);
      setError('empty');
    } finally {
      setSaving(false);
    }
  }

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      keyboardHeight={keyboardHeight}
      sheetStyle={styles.sheet}>
      <View style={styles.header}>
        <Text style={styles.title}>Create list</Text>
        <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel="Cancel">
          <Text style={styles.cancel}>Cancel</Text>
        </Pressable>
      </View>
      <TextInput
        value={name}
        onChangeText={(text) => {
          setName(text);
          setError(null);
        }}
        placeholder="List name"
        placeholderTextColor={theme.colors.text.tertiary}
        style={styles.nameInput}
        autoCorrect={false}
        accessibilityLabel="List name"
      />
      {error ? <Text style={styles.error}>{listNameErrorMessage(error)}</Text> : null}
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Search people"
        placeholderTextColor={theme.colors.text.tertiary}
        style={styles.search}
        autoCorrect={false}
        accessibilityLabel="Search people"
      />
      <Text style={styles.count}>{selectedIds.size} selected</Text>
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        style={styles.list}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => {
          const checked = selectedIds.has(item.id);
          return (
            <PeopleListRow
              person={item}
              onPress={() => toggle(item)}
              accessibilityLabel={`${checked ? 'Remove' : 'Add'} ${item.displayName}`}
              trailing={<CheckBox checked={checked} />}
            />
          );
        }}
      />
      <Pressable
        onPress={() => {
          void createList();
        }}
        disabled={saving}
        style={[styles.createButton, saving && styles.createButtonDisabled]}
        accessibilityRole="button"
        accessibilityLabel="Create list">
        <Text style={styles.createLabel}>{saving ? 'Creating…' : 'Create list'}</Text>
      </Pressable>
    </BottomSheet>
  );
}

export function CheckBox({ checked }: { checked: boolean }) {
  return (
    <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
      {checked ? <Ionicons name="checkmark" size={14} color={theme.colors.onAccent} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    maxHeight: '88%',
    paddingTop: theme.spacing[5],
    paddingHorizontal: theme.spacing[4],
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing[3],
  },
  title: {
    fontSize: theme.font.sizes.section,
    fontWeight: theme.font.weights.semibold,
    color: theme.colors.text.primary,
  },
  cancel: {
    color: theme.colors.accent,
    fontSize: theme.font.sizes.body,
    fontWeight: theme.font.weights.medium,
  },
  nameInput: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.spacing[3],
    paddingVertical: 12,
    fontSize: theme.font.sizes.body,
    color: theme.colors.text.primary,
    backgroundColor: theme.colors.background,
  },
  error: {
    marginTop: theme.spacing[2],
    color: theme.colors.destructive,
    fontSize: theme.font.sizes.meta,
  },
  search: {
    marginTop: theme.spacing[3],
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.full,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: 10,
    fontSize: theme.font.sizes.subhead,
    color: theme.colors.text.primary,
  },
  count: {
    marginTop: theme.spacing[2],
    marginBottom: theme.spacing[1],
    fontSize: theme.font.sizes.meta,
    color: theme.colors.text.secondary,
  },
  list: {
    maxHeight: 320,
  },
  createButton: {
    alignSelf: 'flex-end',
    marginTop: theme.spacing[3],
    minHeight: 40,
    paddingHorizontal: theme.spacing[4],
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  createButtonDisabled: {
    opacity: 0.6,
  },
  createLabel: {
    color: theme.colors.onAccent,
    fontWeight: theme.font.weights.semibold,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.surface,
  },
  checkboxChecked: {
    backgroundColor: theme.colors.accent,
    borderColor: theme.colors.accent,
  },
});
