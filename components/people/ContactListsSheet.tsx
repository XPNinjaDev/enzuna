import { useEffect, useMemo, useState } from 'react';
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { CheckBox } from '@/components/people/CreateListSheet';
import { BottomSheet, useKeyboardListMaxHeight } from '@/components/ui/BottomSheet';
import { theme, type PaperPalette, type PaperTextStyles } from '@/constants/theme';
import {
  trackListCreated,
  trackListMembersAdded,
  trackListMembersRemoved,
} from '@/lib/analytics/events';
import {
  createContactList,
  getContactListSummaries,
  listNameErrorMessage,
  membershipChangeCount,
  replaceContactListMemberships,
  type ContactListSummary,
  type ListNameError,
} from '@/lib/database/contact-lists';
import { useTheme, useThemedStyles } from '@/lib/theme-pack/useTheme';

const STARTER_LIST_IDEAS = ['Close friends', 'Family', 'Work', 'Travel'] as const;

type ContactListsSheetProps = {
  visible: boolean;
  contactId: string;
  displayName: string;
  selectedListIds: string[];
  onClose: () => void;
  onSaved: () => void;
};

export function ContactListsSheet({
  visible,
  contactId,
  displayName,
  selectedListIds,
  onClose,
  onSaved,
}: ContactListsSheetProps) {
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [lists, setLists] = useState<ContactListSummary[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(() => new Set(selectedListIds));
  const [saving, setSaving] = useState(false);
  const [newName, setNewName] = useState('');
  const [nameError, setNameError] = useState<ListNameError | null>(null);
  const [addingNew, setAddingNew] = useState(false);
  const [creating, setCreating] = useState(false);

  const selectedKey = selectedListIds.join('\u0000');

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    setLoaded(false);
    setSelected(new Set(selectedKey ? selectedKey.split('\u0000') : []));
    setNewName('');
    setNameError(null);
    setAddingNew(false);
    setCreating(false);
    setSaving(false);
    getContactListSummaries()
      .then((rows) => {
        if (cancelled) return;
        setLists(rows);
        setLoaded(true);
      })
      .catch((error) => {
        console.error(error);
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [visible, selectedKey]);

  const changes = useMemo(
    () => membershipChangeCount(selectedListIds, [...selected]),
    [selected, selectedListIds],
  );
  const firstName = displayName.trim().split(/\s+/)[0] || displayName;
  const isEmpty = loaded && lists.length === 0;

  function toggle(listId: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(listId)) next.delete(listId);
      else next.add(listId);
      return next;
    });
  }

  async function createFirstList() {
    if (creating) return;
    setCreating(true);
    setNameError(null);
    try {
      const result = await createContactList(newName, [contactId]);
      if (!result.ok || !result.id) {
        setNameError(result.ok ? 'empty' : result.error);
        return;
      }
      Keyboard.dismiss();
      trackListCreated(1);
      trackListMembersAdded(1);
      onSaved();
    } catch (error) {
      console.error(error);
      setNameError('empty');
    } finally {
      setCreating(false);
    }
  }

  async function addInlineList() {
    if (creating) return;
    setCreating(true);
    setNameError(null);
    try {
      const result = await createContactList(newName, []);
      if (!result.ok || !result.id) {
        setNameError(result.ok ? 'empty' : result.error);
        return;
      }
      const createdId = result.id;
      trackListCreated(0);
      const updatedLists = await getContactListSummaries();
      setLists(updatedLists);
      setSelected((current) => {
        const next = new Set(current);
        next.add(createdId);
        return next;
      });
      setNewName('');
      setAddingNew(false);
      Keyboard.dismiss();
    } catch (error) {
      console.error(error);
      setNameError('empty');
    } finally {
      setCreating(false);
    }
  }

  async function save() {
    if (saving || changes === 0) return;
    setSaving(true);
    try {
      const before = new Set(selectedListIds);
      let added = 0;
      let removed = 0;
      for (const listId of selected) {
        if (!before.has(listId)) added += 1;
      }
      for (const listId of before) {
        if (!selected.has(listId)) removed += 1;
      }
      await replaceContactListMemberships(contactId, [...selected]);
      if (added > 0) trackListMembersAdded(added);
      if (removed > 0) trackListMembersRemoved(removed);
      onSaved();
    } catch (error) {
      console.error(error);
    } finally {
      setSaving(false);
    }
  }

  const trimmedNewName = newName.trim();
  const scrollMaxHeight = useKeyboardListMaxHeight(visible, 300, addingNew ? 250 : 160);

  return (
    <BottomSheet visible={visible} onClose={onClose} sheetStyle={styles.sheet}>
      {isEmpty ? (
        <>
          <Text style={styles.title}>Add {firstName} to a list</Text>
          <Text style={styles.subtitle}>
            Create your first list to group people by closeness, city, or context.
          </Text>
          <TextInput
            value={newName}
            onChangeText={(text) => {
              setNewName(text);
              setNameError(null);
            }}
            placeholder="List name (e.g. Close friends)"
            placeholderTextColor={paper.text.tertiary}
            style={styles.nameInput}
            autoFocus
            autoCorrect={false}
            returnKeyType="done"
            onSubmitEditing={() => {
              void createFirstList();
            }}
            accessibilityLabel="List name"
          />
          {nameError ? <Text style={styles.error}>{listNameErrorMessage(nameError)}</Text> : null}
          <Text style={styles.ideasLabel}>Quick ideas</Text>
          <View style={styles.ideasRow}>
            {STARTER_LIST_IDEAS.map((idea) => {
              const active = trimmedNewName.toLowerCase() === idea.toLowerCase();
              return (
                <Pressable
                  key={idea}
                  onPress={() => {
                    setNewName(idea);
                    setNameError(null);
                  }}
                  style={[styles.ideaChip, active && styles.ideaChipActive]}
                  accessibilityRole="button"
                  accessibilityLabel={`Use ${idea}`}>
                  <Text style={[styles.ideaChipLabel, active && styles.ideaChipLabelActive]}>
                    + {idea}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Pressable
            onPress={() => {
              void createFirstList();
            }}
            disabled={!trimmedNewName || creating}
            style={[styles.save, (!trimmedNewName || creating) && styles.saveDisabled]}
            accessibilityRole="button"
            accessibilityLabel={`Create and add ${firstName}`}>
            <Text style={styles.saveLabel}>
              {creating ? 'Creating…' : `Create & add ${firstName}`}
            </Text>
          </Pressable>
        </>
      ) : (
        <>
          <Text style={styles.title}>Lists for {firstName}</Text>
          <Text style={styles.subtitle}>Choose where {firstName} appears</Text>
          {loaded ? (
            <View style={styles.card}>
              <ScrollView
                style={[styles.scroll, { maxHeight: scrollMaxHeight }]}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag">
                {lists.map((list, index) => {
                  const checked = selected.has(list.id);
                  return (
                    <Pressable
                      key={list.id}
                      onPress={() => toggle(list.id)}
                      style={[styles.row, index === lists.length - 1 && styles.rowLast]}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked }}
                      accessibilityLabel={list.name}>
                      <Text style={styles.name}>{list.name}</Text>
                      <CheckBox checked={checked} />
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}
          {addingNew ? (
            <View style={styles.inlineAddBlock}>
              <View style={styles.inlineAddRow}>
                <TextInput
                  value={newName}
                  onChangeText={(text) => {
                    setNewName(text);
                    setNameError(null);
                  }}
                  placeholder="New list name"
                  placeholderTextColor={paper.text.tertiary}
                  style={styles.inlineAddInput}
                  autoFocus
                  autoCorrect={false}
                  returnKeyType="done"
                  onSubmitEditing={() => {
                    void addInlineList();
                  }}
                  accessibilityLabel="New list name"
                />
                <Pressable
                  onPress={() => {
                    void addInlineList();
                  }}
                  disabled={!trimmedNewName || creating}
                  style={[
                    styles.inlineAddButton,
                    (!trimmedNewName || creating) && styles.saveDisabled,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Add new list">
                  <Text style={styles.inlineAddButtonLabel}>
                    {creating ? 'Adding…' : 'Add'}
                  </Text>
                </Pressable>
              </View>
              {nameError ? (
                <Text style={styles.error}>{listNameErrorMessage(nameError)}</Text>
              ) : null}
            </View>
          ) : null}
          <View style={styles.footerRow}>
            {loaded ? (
              <Pressable
                onPress={() => {
                  if (addingNew) {
                    setAddingNew(false);
                    setNewName('');
                    setNameError(null);
                    Keyboard.dismiss();
                  } else {
                    setAddingNew(true);
                    setNewName('');
                    setNameError(null);
                  }
                }}
                hitSlop={8}
                style={({ pressed }) => [
                  styles.newListTrigger,
                  addingNew && styles.newListTriggerCancel,
                  pressed && styles.pressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel={addingNew ? 'Cancel new list' : 'Create a new list'}>
                <Text
                  style={[
                    styles.newListTriggerLabel,
                    addingNew && styles.newListTriggerCancelLabel,
                  ]}>
                  {addingNew ? 'Cancel' : '+ New list'}
                </Text>
              </Pressable>
            ) : (
              <View />
            )}
            <Pressable
              onPress={() => {
                void save();
              }}
              disabled={changes === 0 || saving}
              style={[
                styles.save,
                styles.footerSave,
                (changes === 0 || saving) && styles.saveDisabled,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Save changes">
              <Text style={styles.saveLabel}>Save changes</Text>
            </Pressable>
          </View>
        </>
      )}
    </BottomSheet>
  );
}

const createStyles = (paper: PaperPalette, paperText: PaperTextStyles) =>
  StyleSheet.create({
    sheet: {
      maxHeight: '80%',
      paddingHorizontal: 22,
    },
    title: {
      flexShrink: 0,
      fontFamily: theme.font.serifSemibold,
      fontSize: 21,
      color: paper.text.primary,
    },
    subtitle: {
      flexShrink: 0,
      marginTop: 4,
      marginBottom: 14,
      fontSize: 13,
      color: paper.text.secondary,
      lineHeight: 19,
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
    ideasLabel: {
      flexShrink: 0,
      ...paperText.eyebrow,
      marginTop: 14,
      marginBottom: 8,
    },
    ideasRow: {
      flexShrink: 1,
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    ideaChip: {
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: paper.dashedBorder,
      borderRadius: theme.radius.full,
      paddingHorizontal: 12,
      paddingVertical: 7,
      backgroundColor: paper.surface,
    },
    ideaChipActive: {
      borderStyle: 'solid',
      borderColor: paper.accentBorder,
      backgroundColor: paper.accentSoft,
    },
    ideaChipLabel: {
      fontSize: 13,
      fontWeight: theme.font.weights.medium,
      color: paper.navy,
    },
    ideaChipLabelActive: {
      color: paper.navy,
    },
    card: {
      flexShrink: 1,
      minHeight: 0,
      backgroundColor: paper.surface,
      borderWidth: 1,
      borderColor: paper.border,
      borderRadius: 16,
      overflow: 'hidden',
    },
    scroll: {
      flexGrow: 0,
      flexShrink: 1,
      maxHeight: 300,
      minHeight: 0,
    },
    row: {
      minHeight: 50,
      paddingHorizontal: 16,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      borderBottomWidth: 1,
      borderBottomColor: paper.hairline,
    },
    rowLast: {
      borderBottomWidth: 0,
    },
    name: {
      flex: 1,
      fontSize: 15,
      color: paper.text.primary,
    },
    inlineAddBlock: {
      flexShrink: 0,
      marginTop: 12,
    },
    inlineAddRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    inlineAddInput: {
      flex: 1,
      minWidth: 0,
      borderWidth: 1,
      borderColor: paper.border,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
      fontSize: 14.5,
      color: paper.text.primary,
      backgroundColor: paper.surface,
    },
    inlineAddButton: {
      minHeight: 40,
      paddingHorizontal: 16,
      borderRadius: theme.radius.full,
      backgroundColor: paper.accentSoft,
      borderWidth: 1,
      borderColor: paper.accentBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    inlineAddButtonLabel: {
      fontSize: 13.5,
      fontWeight: theme.font.weights.semibold,
      color: paper.navy,
    },
    footerRow: {
      flexShrink: 0,
      marginTop: 14,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
    },
    newListTrigger: {
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: paper.dashedBorder,
      borderRadius: theme.radius.full,
      paddingHorizontal: 13,
      paddingVertical: 8,
    },
    newListTriggerCancel: {
      borderWidth: 0,
      paddingHorizontal: 4,
    },
    newListTriggerLabel: {
      fontSize: 13.5,
      fontWeight: theme.font.weights.medium,
      color: paper.navy,
    },
    newListTriggerCancelLabel: {
      color: paper.text.tertiary,
    },
    save: {
      flexShrink: 0,
      alignSelf: 'flex-end',
      marginTop: 14,
      minHeight: 42,
      paddingHorizontal: 20,
      borderRadius: theme.radius.full,
      backgroundColor: paper.navy,
      alignItems: 'center',
      justifyContent: 'center',
    },
    footerSave: {
      marginTop: 0,
    },
    saveDisabled: {
      opacity: 0.45,
    },
    saveLabel: {
      color: paper.onAccent,
      fontSize: 14,
      fontWeight: theme.font.weights.semibold,
    },
    pressed: {
      opacity: 0.7,
    },
  });
