import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { DatePickerField } from '@/components/ui/DateFields';
import { theme } from '@/constants/theme';
import { createNote, deleteNote, updateNote, type PersonNote } from '@/lib/database/notes';
import { trackNoteAdded } from '@/lib/analytics/events';
import { formatNoteDate, previewNotes, seeAllNotesLabel } from '@/lib/notes/format';
import { todayIsoDate } from '@/lib/utils/dates';

function latestSelectableNoteDay(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
}

export function PersonNoteList({
  notes,
  onPressNote,
  onSeeAll,
}: {
  notes: PersonNote[];
  onPressNote: (note: PersonNote) => void;
  onSeeAll: () => void;
}) {
  const preview = previewNotes(notes);
  const seeAll = seeAllNotesLabel(notes.length);

  if (preview.length === 0) {
    return <Text style={styles.empty}>Anything worth remembering</Text>;
  }

  return (
    <View>
      {preview.map((note, index) => (
        <NoteRow
          key={note.id}
          note={note}
          onPress={() => onPressNote(note)}
          last={index === preview.length - 1 && !seeAll}
          numberOfLines={3}
        />
      ))}
      {seeAll ? (
        <Pressable onPress={onSeeAll} style={styles.seeAll} accessibilityRole="button">
          <Text style={styles.seeAllLabel}>{seeAll}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function NoteHistoryList({
  notes,
  onPressNote,
}: {
  notes: PersonNote[];
  onPressNote: (note: PersonNote) => void;
}) {
  return (
    <View style={styles.historyCard}>
      {notes.map((note, index) => (
        <NoteRow
          key={note.id}
          note={note}
          onPress={() => onPressNote(note)}
          last={index === notes.length - 1}
        />
      ))}
    </View>
  );
}

type ComposerProps = {
  visible: boolean;
  editing: boolean;
  body: string;
  notedOn: string;
  saving: boolean;
  onChangeBody: (value: string) => void;
  onChangeNotedOn: (value: string) => void;
  onCancel: () => void;
  onSave: () => void;
  onDelete: () => void;
};

function NoteRow({
  note,
  onPress,
  last,
  numberOfLines,
}: {
  note: PersonNote;
  onPress: () => void;
  last: boolean;
  numberOfLines?: number;
}) {
  const date = formatNoteDate(note.notedOn);
  return (
    <Pressable
      onPress={onPress}
      style={[styles.note, last && styles.noteLast]}
      accessibilityRole="button"
      accessibilityLabel={`Edit note, ${date}. ${note.body}`}>
      <View style={styles.noteTop}>
        <Text style={styles.date}>{date}</Text>
        <Ionicons name="pencil-outline" size={16} color={theme.colors.text.secondary} />
      </View>
      <Text style={styles.body} numberOfLines={numberOfLines}>
        {note.body}
      </Text>
    </Pressable>
  );
}

export function NoteComposer({
  visible,
  editing,
  body,
  notedOn,
  saving,
  onChangeBody,
  onChangeNotedOn,
  onCancel,
  onSave,
  onDelete,
}: ComposerProps) {
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    if (!visible) {
      setKeyboardHeight(0);
      return;
    }
    const metrics = Keyboard.metrics();
    if (Keyboard.isVisible() && metrics) {
      setKeyboardHeight(metrics.height);
    }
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

  const aboveKeyboard = keyboardHeight > 0;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View
        style={[
          styles.modalBackdrop,
          aboveKeyboard && {
            justifyContent: 'flex-end',
            paddingBottom: keyboardHeight + theme.spacing[3],
          },
        ]}>
        <View style={styles.modalCard}>
          <Text style={styles.modalTitle}>{editing ? 'Edit note' : 'Add note'}</Text>
          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Date</Text>
            <DatePickerField
              value={notedOn}
              onChange={(iso) => {
                if (iso) onChangeNotedOn(iso);
              }}
              maximumDate={latestSelectableNoteDay()}
              placeholder="Pick a date"
            />
          </View>
          <TextInput
            value={body}
            onChangeText={onChangeBody}
            placeholder="What do you want to remember?"
            placeholderTextColor={theme.colors.text.tertiary}
            style={styles.modalInput}
            multiline
            autoFocus
          />
          <View style={[styles.modalActions, editing && styles.modalActionsSplit]}>
            {editing ? (
              <Pressable onPress={onDelete} style={styles.deleteButton} accessibilityRole="button">
                <Text style={styles.deleteLabel}>Delete note</Text>
              </Pressable>
            ) : null}
            <View style={styles.modalActionEnd}>
              <Pressable onPress={onCancel} style={styles.modalButtonGhost}>
                <Text style={styles.modalGhostLabel}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={onSave}
                disabled={saving}
                style={styles.modalButtonPrimary}
                accessibilityRole="button">
                <Text style={styles.modalPrimaryLabel}>{saving ? 'Saving…' : 'Save'}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

export function usePersonNoteComposer(profileId: string | null, onSaved: () => void) {
  const onSavedRef = useRef(onSaved);
  onSavedRef.current = onSaved;
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [body, setBody] = useState('');
  const [notedOn, setNotedOn] = useState(todayIsoDate());
  const [saving, setSaving] = useState(false);

  function openAdd() {
    setEditingId(null);
    setBody('');
    setNotedOn(todayIsoDate());
    setOpen(true);
  }

  function openEdit(note: PersonNote) {
    setEditingId(note.id);
    setBody(note.body);
    setNotedOn(note.notedOn);
    setOpen(true);
  }

  function close() {
    if (saving) return;
    setOpen(false);
  }

  async function save() {
    if (!profileId || !body.trim()) {
      setOpen(false);
      return;
    }
    setSaving(true);
    try {
      if (editingId) {
        await updateNote(editingId, body, notedOn);
      } else {
        await createNote(profileId, body, notedOn);
        trackNoteAdded();
      }
      setBody('');
      setOpen(false);
      onSavedRef.current();
    } catch (error) {
      console.error(error);
    } finally {
      setSaving(false);
    }
  }

  function requestDelete() {
    if (!editingId) return;
    const id = editingId;
    Alert.alert('Delete this note?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          void deleteNote(id)
            .then(() => {
              setOpen(false);
              onSavedRef.current();
            })
            .catch(console.error);
        },
      },
    ]);
  }

  return {
    open,
    editing: editingId != null,
    body,
    notedOn,
    saving,
    setBody,
    setNotedOn,
    openAdd,
    openEdit,
    close,
    save: () => {
      void save();
    },
    requestDelete,
  };
}

const styles = StyleSheet.create({
  empty: {
    fontSize: theme.font.sizes.body,
    lineHeight: 22,
    color: theme.colors.text.tertiary,
  },
  note: {
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#D0D0CB',
  },
  noteLast: {
    borderBottomWidth: 0,
  },
  noteTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing[2],
  },
  date: {
    fontSize: theme.font.sizes.meta,
    color: theme.colors.text.secondary,
  },
  body: {
    marginTop: 2,
    fontSize: theme.font.sizes.body,
    lineHeight: 22,
    color: theme.colors.text.primary,
  },
  seeAll: {
    minHeight: 44,
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  seeAllLabel: {
    fontSize: theme.font.sizes.subhead,
    fontWeight: theme.font.weights.medium,
    color: theme.colors.accent,
  },
  historyCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius['2xl'],
    marginHorizontal: theme.spacing[4],
    marginTop: theme.spacing[2],
    paddingHorizontal: theme.spacing[4],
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
  field: {
    gap: theme.spacing[1],
  },
  fieldLabel: {
    fontSize: theme.font.sizes.caption,
    fontWeight: theme.font.weights.medium,
    color: theme.colors.text.tertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  modalInput: {
    minHeight: 88,
    maxHeight: 140,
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
    alignItems: 'center',
    minHeight: 44,
  },
  modalActionsSplit: {
    justifyContent: 'space-between',
  },
  modalActionEnd: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing[2],
  },
  deleteButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingRight: theme.spacing[2],
  },
  deleteLabel: {
    color: theme.colors.destructive,
    fontSize: theme.font.sizes.body,
    fontWeight: theme.font.weights.medium,
  },
  modalButtonGhost: {
    paddingHorizontal: theme.spacing[4],
    paddingVertical: 10,
  },
  modalGhostLabel: {
    color: theme.colors.text.secondary,
    fontWeight: theme.font.weights.medium,
    fontSize: theme.font.sizes.body,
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
    fontSize: theme.font.sizes.body,
  },
});
