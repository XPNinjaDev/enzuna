import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { PeopleListRow } from '@/components/people/PeopleListRow';
import { BottomSheet, useKeyboardListMaxHeight } from '@/components/ui/BottomSheet';
import { theme, type PaperPalette } from '@/constants/theme';
import { trackListCreated, trackListMembersAdded } from '@/lib/analytics/events';
import {
  createContactList,
  listNameErrorMessage,
  type ListNameError,
} from '@/lib/database/contact-lists';
import { getPeopleList, type PeopleListItem } from '@/lib/database/contacts';
import { useTheme, useThemedStyles } from '@/lib/theme-pack/useTheme';

type CreateListSheetProps = {
  visible: boolean;
  onClose: () => void;
  onCreated: (listId: string) => void;
};

export function CreateListSheet({ visible, onClose, onCreated }: CreateListSheetProps) {
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [name, setName] = useState('');
  const [query, setQuery] = useState('');
  const [people, setPeople] = useState<PeopleListItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [error, setError] = useState<ListNameError | null>(null);
  const [saving, setSaving] = useState(false);
  const [reserved, setReserved] = useState(250);
  const topHeight = useRef(0);
  const bottomHeight = useRef(0);
  const listMaxHeight = useKeyboardListMaxHeight(visible, 280, reserved);

  function rememberChrome(part: 'top' | 'bottom', height: number) {
    if (part === 'top') topHeight.current = height;
    else bottomHeight.current = height;
    const next = Math.ceil(topHeight.current + bottomHeight.current);
    if (next > 0) setReserved((current) => (current === next ? current : next));
  }

  useEffect(() => {
    if (!visible) return;
    setName('');
    setQuery('');
    setSelectedIds(new Set());
    setError(null);
    setSaving(false);
    getPeopleList('az').then(setPeople).catch(console.error);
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
    <BottomSheet visible={visible} onClose={onClose} sheetStyle={styles.sheet}>
      <View
        style={styles.chrome}
        onLayout={(event) => rememberChrome('top', event.nativeEvent.layout.height)}>
        <View style={styles.header}>
          <Text style={styles.title}>Create list</Text>
          <Pressable
            onPress={onClose}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Cancel">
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
          placeholderTextColor={paper.text.tertiary}
          style={styles.nameInput}
          autoCorrect={false}
          accessibilityLabel="List name"
        />
        {error ? <Text style={styles.error}>{listNameErrorMessage(error)}</Text> : null}
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search people"
          placeholderTextColor={paper.text.tertiary}
          style={styles.search}
          autoCorrect={false}
          accessibilityLabel="Search people"
        />
        <Text style={styles.count}>{selectedIds.size} selected</Text>
      </View>
      <View style={styles.listCard}>
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          style={[styles.list, { maxHeight: listMaxHeight }]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          renderItem={({ item, index }) => {
            const checked = selectedIds.has(item.id);
            return (
              <PeopleListRow
                person={item}
                onPress={() => toggle(item)}
                accessibilityLabel={`${checked ? 'Remove' : 'Add'} ${item.displayName}`}
                trailing={<CheckBox checked={checked} />}
                hideBorder={index === filtered.length - 1}
              />
            );
          }}
        />
      </View>
      <View
        style={styles.footer}
        onLayout={(event) => rememberChrome('bottom', event.nativeEvent.layout.height)}>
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
      </View>
    </BottomSheet>
  );
}

export function CheckBox({ checked }: { checked: boolean }) {
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
      {checked ? <Ionicons name="checkmark" size={14} color={paper.onAccent} /> : null}
    </View>
  );
}

const createStyles = (paper: PaperPalette) =>
  StyleSheet.create({
    sheet: {
      maxHeight: '88%',
      paddingHorizontal: 22,
    },
    chrome: {
      flexShrink: 0,
    },
    header: {
      flexShrink: 0,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 14,
    },
    title: {
      fontFamily: theme.font.serifSemibold,
      fontSize: 21,
      color: paper.text.primary,
    },
    cancel: {
      color: paper.text.tertiary,
      fontSize: 14,
      fontWeight: theme.font.weights.medium,
    },
    nameInput: {
      flexShrink: 0,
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
      flexShrink: 0,
      marginTop: 6,
      color: paper.clay,
      fontSize: 13,
    },
    search: {
      flexShrink: 0,
      marginTop: 10,
      borderWidth: 1,
      borderColor: paper.border,
      borderRadius: theme.radius.full,
      paddingHorizontal: 14,
      paddingVertical: 10,
      fontSize: 14,
      color: paper.text.primary,
      backgroundColor: paper.surface,
    },
    count: {
      flexShrink: 0,
      marginTop: 10,
      marginBottom: 6,
      fontSize: 12.5,
      color: paper.text.secondary,
    },
    listCard: {
      flexShrink: 1,
      minHeight: 56,
      backgroundColor: paper.surface,
      borderWidth: 1,
      borderColor: paper.border,
      borderRadius: 16,
      overflow: 'hidden',
    },
    list: {
      flexGrow: 0,
      flexShrink: 1,
      minHeight: 0,
    },
    footer: {
      flexShrink: 0,
      paddingTop: 14,
    },
    createButton: {
      flexShrink: 0,
      alignSelf: 'flex-end',
      minHeight: 42,
      paddingHorizontal: 20,
      borderRadius: theme.radius.full,
      backgroundColor: paper.navy,
      alignItems: 'center',
      justifyContent: 'center',
    },
    createButtonDisabled: {
      opacity: 0.55,
    },
    createLabel: {
      color: paper.onAccent,
      fontSize: 14,
      fontWeight: theme.font.weights.semibold,
    },
    checkbox: {
      width: 22,
      height: 22,
      borderRadius: theme.radius.full,
      borderWidth: 1.5,
      borderColor: paper.border,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: paper.surface,
    },
    checkboxChecked: {
      backgroundColor: paper.navy,
      borderColor: paper.navy,
    },
  });
