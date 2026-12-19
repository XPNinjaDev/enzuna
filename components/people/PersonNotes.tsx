import { Ionicons } from '@expo/vector-icons';
import { useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { BottomSheet, useKeyboardListMaxHeight } from '@/components/ui/BottomSheet';
import { DatePickerField } from '@/components/ui/DateFields';
import { theme, type PaperPalette, type PaperTextStyles } from '@/constants/theme';
import { trackNoteAdded } from '@/lib/analytics/events';
import { createNote, deleteNote, updateNote, type PersonNote } from '@/lib/database/notes';
import { formatNoteDate, previewNotes, seeAllNotesLabel } from '@/lib/notes/format';
import { useTheme, useThemedStyles } from '@/lib/theme-pack/useTheme';
import { todayIsoDate } from '@/lib/utils/dates';

function latestSelectableNoteDay(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
}

export function PersonNoteList({
  notes,
  onPressNote,
  onSeeAll,
  showHeader = false,
}: {
  notes: PersonNote[];
  onPressNote: (note: PersonNote) => void;
  onSeeAll: () => void;
  showHeader?: boolean;
}) {
  const styles = useThemedStyles(createStyles);
  const preview = previewNotes(notes);
  const seeAll = seeAllNotesLabel(notes.length);

  return (
    <View>
      {showHeader ? (
        <View style={styles.journalHeader}>
          <Text style={styles.journalEyebrow}>Notes</Text>
          {notes.length > 0 ? (
            <Pressable onPress={onSeeAll} hitSlop={8} accessibilityRole="button">
              <Text style={styles.journalAllLink}>
                {seeAll ? `All ${notes.length} notes` : `${notes.length} ${notes.length === 1 ? 'note' : 'notes'}`}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {preview.length === 0 ? (
        <Text style={styles.empty}>Anything worth remembering</Text>
      ) : (
        <>
          {preview.map((note, index) => (
            <NoteRow
              key={note.id}
              note={note}
              onPress={() => onPressNote(note)}
              last={index === preview.length - 1 && (showHeader || !seeAll)}
              numberOfLines={3}
            />
          ))}
          {!showHeader && seeAll ? (
            <Pressable onPress={onSeeAll} style={styles.seeAll} accessibilityRole="button">
              <Text style={styles.seeAllLabel}>{seeAll}</Text>
            </Pressable>
          ) : null}
        </>
      )}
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
  const styles = useThemedStyles(createStyles);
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
  personName?: string;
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
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);
  const date = formatNoteDate(note.notedOn);
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.note, last && styles.noteLast, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`Edit note, ${date}. ${note.body}`}>
      <View style={styles.noteTop}>
        <Text style={styles.date}>{date}</Text>
        <Ionicons name="pencil-outline" size={14} color={paper.text.tertiary} />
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
  personName,
  body,
  notedOn,
  saving,
  onChangeBody,
  onChangeNotedOn,
  onCancel,
  onSave,
  onDelete,
}: ComposerProps) {
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);
  const paperMaxHeight = useKeyboardListMaxHeight(visible, 240, 210);
  const firstName = personName?.trim().split(/\s+/)[0];
  const sheetTitle = editing
    ? 'Edit note'
    : firstName
      ? `Note for ${firstName}`
      : 'Add note';

  return (
    <BottomSheet visible={visible} onClose={onCancel} sheetStyle={styles.composerSheet}>
      <View style={styles.composerTop}>
        <View>
          <Text style={styles.composerEyebrow}>Journal entry</Text>
          <Text style={styles.composerTitle}>{sheetTitle}</Text>
        </View>
        <Pressable onPress={onCancel} hitSlop={8} accessibilityRole="button">
          <Text style={styles.cancelLabel}>Cancel</Text>
        </Pressable>
      </View>

      <View style={styles.datePillWrap}>
        <DatePickerField
          value={notedOn}
          onChange={(iso) => {
            if (iso) onChangeNotedOn(iso);
          }}
          maximumDate={latestSelectableNoteDay()}
          placeholder="Pick a date"
          pill
        />
      </View>

      <TextInput
        value={body}
        onChangeText={onChangeBody}
        placeholder="What do you want to remember?"
        placeholderTextColor={paper.text.tertiary}
        style={[
          styles.composerPaper,
          { maxHeight: paperMaxHeight, minHeight: Math.min(140, paperMaxHeight) },
        ]}
        multiline
        autoFocus
      />

      <View style={styles.composerFooter}>
        {editing ? (
          <Pressable onPress={onDelete} hitSlop={8} accessibilityRole="button">
            <Text style={styles.deleteLabel}>Delete note</Text>
          </Pressable>
        ) : (
          <Text style={styles.privateCaption}>Stored privately on device</Text>
        )}
        <Pressable
          onPress={onSave}
          disabled={saving}
          style={({ pressed }) => [
            styles.saveButton,
            saving && styles.saveButtonDisabled,
            pressed && styles.pressed,
          ]}
          accessibilityRole="button">
          <Text style={styles.saveButtonLabel}>{saving ? 'Saving…' : 'Save note'}</Text>
        </Pressable>
      </View>
    </BottomSheet>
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

const createStyles = (paper: PaperPalette, paperText: PaperTextStyles) =>
  StyleSheet.create({
    journalHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 4,
    },
    journalEyebrow: {
      ...paperText.eyebrow,
    },
    journalAllLink: {
      fontSize: 12,
      fontWeight: theme.font.weights.medium,
      color: paper.navy,
    },
    empty: {
      fontSize: 14,
      lineHeight: 21,
      color: paper.text.tertiary,
      paddingTop: 6,
    },
    note: {
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: paper.hairline,
    },
    noteLast: {
      borderBottomWidth: 0,
      paddingBottom: 0,
    },
    noteTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing[2],
      marginBottom: 3,
    },
    date: {
      fontSize: 11,
      fontWeight: theme.font.weights.semibold,
      letterSpacing: 0.6,
      textTransform: 'uppercase',
      color: paper.text.tertiary,
    },
    body: {
      fontSize: 14.5,
      lineHeight: 21,
      color: paper.text.primary,
    },
    seeAll: {
      minHeight: 38,
      justifyContent: 'center',
      alignSelf: 'flex-start',
    },
    seeAllLabel: {
      fontSize: 13,
      fontWeight: theme.font.weights.medium,
      color: paper.navy,
    },
    historyCard: {
      backgroundColor: paper.surface,
      borderWidth: 1,
      borderColor: paper.border,
      borderRadius: theme.radius.xl,
      marginHorizontal: theme.spacing[5],
      marginTop: theme.spacing[3],
      paddingHorizontal: 18,
      paddingVertical: 12,
    },
    composerSheet: {
      backgroundColor: paper.composerSurface,
      paddingHorizontal: 22,
    },
    composerTop: {
      flexShrink: 0,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingBottom: 14,
      borderBottomWidth: 1,
      borderBottomColor: paper.border,
    },
    composerEyebrow: {
      ...paperText.eyebrow,
      marginBottom: 2,
    },
    composerTitle: {
      fontFamily: theme.font.serifSemibold,
      fontSize: 21,
      color: paper.text.primary,
    },
    cancelLabel: {
      fontSize: 13.5,
      fontWeight: theme.font.weights.medium,
      color: paper.text.tertiary,
    },
    datePillWrap: {
      flexShrink: 0,
      marginTop: 14,
      alignSelf: 'flex-start',
    },
    composerPaper: {
      flexShrink: 1,
      marginTop: 14,
      minHeight: 140,
      maxHeight: 240,
      fontSize: 16,
      lineHeight: 25,
      color: paper.text.primary,
      textAlignVertical: 'top',
      padding: 0,
    },
    composerFooter: {
      flexShrink: 0,
      marginTop: 16,
      paddingTop: 14,
      borderTopWidth: 1,
      borderTopColor: paper.border,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
    },
    privateCaption: {
      fontSize: 12,
      color: paper.text.tertiary,
    },
    deleteLabel: {
      color: paper.clay,
      fontSize: 13.5,
      fontWeight: theme.font.weights.medium,
    },
    saveButton: {
      backgroundColor: paper.navy,
      borderRadius: theme.radius.full,
      paddingHorizontal: 20,
      paddingVertical: 10,
    },
    saveButtonDisabled: {
      opacity: 0.55,
    },
    saveButtonLabel: {
      color: paper.onAccent,
      fontWeight: theme.font.weights.semibold,
      fontSize: 14,
    },
    pressed: {
      opacity: 0.72,
    },
  });
