import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { CheckBox } from '@/components/people/CreateListSheet';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { theme } from '@/constants/theme';
import {
  getContactListSummaries,
  membershipChangeCount,
  replaceContactListMemberships,
  type ContactListSummary,
} from '@/lib/database/contact-lists';
import { trackListMembersAdded, trackListMembersRemoved } from '@/lib/analytics/events';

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
  const [lists, setLists] = useState<ContactListSummary[]>([]);
  const [selected, setSelected] = useState<Set<string>>(() => new Set(selectedListIds));
  const [saving, setSaving] = useState(false);

  const selectedKey = selectedListIds.join('\u0000');

  useEffect(() => {
    if (!visible) return;
    setSelected(new Set(selectedKey ? selectedKey.split('\u0000') : []));
    getContactListSummaries()
      .then(setLists)
      .catch(console.error);
  }, [visible, selectedKey]);

  const changes = useMemo(
    () => membershipChangeCount(selectedListIds, [...selected]),
    [selected, selectedListIds],
  );
  const firstName = displayName.trim().split(/\s+/)[0] || displayName;

  function toggle(listId: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(listId)) next.delete(listId);
      else next.add(listId);
      return next;
    });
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

  return (
    <BottomSheet visible={visible} onClose={onClose} sheetStyle={styles.sheet}>
      <Text style={styles.title}>Lists for {firstName}</Text>
      <Text style={styles.subtitle}>Choose where {firstName} appears</Text>
      <ScrollView style={styles.scroll}>
        {lists.length === 0 ? (
          <Text style={styles.empty}>Create a list from People first.</Text>
        ) : (
          lists.map((list) => {
            const checked = selected.has(list.id);
            return (
              <Pressable
                key={list.id}
                onPress={() => toggle(list.id)}
                style={styles.row}
                accessibilityRole="checkbox"
                accessibilityState={{ checked }}
                accessibilityLabel={list.name}>
                <Text style={styles.name}>{list.name}</Text>
                <CheckBox checked={checked} />
              </Pressable>
            );
          })
        )}
      </ScrollView>
      <Pressable
        onPress={() => {
          void save();
        }}
        disabled={changes === 0 || saving}
        style={[styles.save, (changes === 0 || saving) && styles.saveDisabled]}
        accessibilityRole="button"
        accessibilityLabel="Save changes">
        <Text style={styles.saveLabel}>Save changes</Text>
      </Pressable>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sheet: {
    maxHeight: '75%',
    paddingTop: theme.spacing[5],
    paddingHorizontal: theme.spacing[4],
  },
  title: {
    fontSize: theme.font.sizes.section,
    fontWeight: theme.font.weights.semibold,
    color: theme.colors.text.primary,
  },
  subtitle: {
    marginTop: 4,
    marginBottom: theme.spacing[2],
    fontSize: theme.font.sizes.meta,
    color: theme.colors.text.secondary,
  },
  scroll: {
    maxHeight: 320,
  },
  row: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.colors.border,
  },
  name: {
    flex: 1,
    fontSize: theme.font.sizes.body,
    color: theme.colors.text.primary,
  },
  empty: {
    paddingVertical: theme.spacing[4],
    color: theme.colors.text.secondary,
    fontSize: theme.font.sizes.body,
  },
  save: {
    alignSelf: 'flex-end',
    marginTop: theme.spacing[3],
    minHeight: 40,
    paddingHorizontal: theme.spacing[4],
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveDisabled: {
    opacity: 0.45,
  },
  saveLabel: {
    color: theme.colors.onAccent,
    fontWeight: theme.font.weights.semibold,
  },
});
