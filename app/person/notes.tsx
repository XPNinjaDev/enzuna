import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import {
  NoteComposer,
  NoteHistoryList,
  usePersonNoteComposer,
} from '@/components/people/PersonNotes';
import { PlaceholderText, Screen } from '@/components/ui/Screen';
import { theme, type PaperPalette } from '@/constants/theme';
import { listNotes, type PersonNote } from '@/lib/database/notes';
import { useThemedStyles } from '@/lib/theme-pack/useTheme';

export default function PersonNotesScreen() {
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const params = useLocalSearchParams<{
    profileId?: string | string[];
    name?: string | string[];
  }>();
  const profileId = Array.isArray(params.profileId) ? params.profileId[0] : params.profileId;
  const personName = Array.isArray(params.name) ? params.name[0] : params.name;
  const [notes, setNotes] = useState<PersonNote[]>([]);
  const [ready, setReady] = useState(false);

  const load = useCallback(async () => {
    if (!profileId) {
      setReady(true);
      return;
    }
    const rows = await listNotes(profileId);
    setNotes(rows);
    setReady(true);
  }, [profileId]);

  useFocusEffect(
    useCallback(() => {
      load().catch(console.error);
    }, [load]),
  );

  const composer = usePersonNoteComposer(profileId ?? null, () => {
    load().catch(console.error);
  });

  useEffect(() => {
    if (!profileId) router.back();
  }, [profileId, router]);

  if (!profileId) return null;

  return (
    <Screen edges={['bottom']} style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        {ready && notes.length === 0 ? (
          <PlaceholderText style={styles.empty}>Anything worth remembering</PlaceholderText>
        ) : null}
        {notes.length > 0 ? (
          <NoteHistoryList notes={notes} onPressNote={composer.openEdit} />
        ) : null}
      </ScrollView>
      <NoteComposer
        visible={composer.open}
        editing={composer.editing}
        personName={personName}
        body={composer.body}
        notedOn={composer.notedOn}
        saving={composer.saving}
        onChangeBody={composer.setBody}
        onChangeNotedOn={composer.setNotedOn}
        onCancel={composer.close}
        onSave={composer.save}
        onDelete={composer.requestDelete}
      />
    </Screen>
  );
}

const createStyles = (paper: PaperPalette) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: paper.background,
    },
    content: {
      paddingBottom: theme.spacing[8],
      flexGrow: 1,
    },
    empty: {
      paddingHorizontal: theme.spacing[6],
      paddingTop: theme.spacing[4],
    },
  });
