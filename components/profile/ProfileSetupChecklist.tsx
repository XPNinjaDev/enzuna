import { Ionicons } from '@expo/vector-icons';
import { forwardRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { QuickActionButton } from '@/components/ui/Buttons';
import { theme, type PaperPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/lib/theme-pack/useTheme';
import { WALKTHROUGH_COPY } from '@/lib/walkthrough/copy';

type ChecklistTaskProps = {
  title: string;
  caption: string;
  completed: boolean;
  optional?: boolean;
  onPress: () => void;
};

function ChecklistTask({
  title,
  caption,
  completed,
  optional = false,
  onPress,
}: ChecklistTaskProps) {
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      onPress={completed ? undefined : onPress}
      disabled={completed}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: completed, disabled: completed }}
      accessibilityLabel={`${title}. ${completed ? caption : optional ? 'Optional' : caption}`}
      style={({ pressed }) => [
        styles.task,
        completed && styles.taskCompleted,
        pressed && !completed && styles.taskPressed,
      ]}>
      <View style={[styles.check, completed && styles.checkCompleted]}>
        {completed ? (
          <Ionicons name="checkmark" size={15} color={paper.sage} />
        ) : null}
      </View>
      <View style={styles.taskCopy}>
        <Text style={[styles.taskTitle, completed && styles.taskTitleCompleted]}>{title}</Text>
        <Text style={styles.taskCaption}>{caption}</Text>
      </View>
      {completed ? null : (
        <View style={styles.taskEnd}>
          {optional ? <Text style={styles.optional}>Optional</Text> : null}
          <Ionicons name="chevron-forward" size={18} color={paper.navy} />
        </View>
      )}
    </Pressable>
  );
}

type ProfileSetupChecklistProps = {
  name: string;
  phase: 'tasks' | 'success';
  noteCompleted: boolean;
  lastMetCompleted: boolean;
  followUpCompleted: boolean;
  onNote: () => void;
  onLastMet: () => void;
  onFollowUp: () => void;
  onSkip: () => void;
  onDone: () => void;
  onGoHome: () => void;
};

export const ProfileSetupChecklist = forwardRef<View, ProfileSetupChecklistProps>(
  function ProfileSetupChecklist(
    {
      name,
      phase,
      noteCompleted,
      lastMetCompleted,
      followUpCompleted,
      onNote,
      onLastMet,
      onFollowUp,
      onSkip,
      onDone,
      onGoHome,
    },
    ref,
  ) {
    const { paper } = useTheme();
    const styles = useThemedStyles(createStyles);
    const requiredComplete = noteCompleted && lastMetCompleted;

    return (
      <View ref={ref} style={styles.card}>
        {phase === 'success' ? (
          <View style={styles.success}>
            <View style={styles.successIcon}>
              <Ionicons name="checkmark" size={22} color={paper.sage} />
            </View>
            <Text style={styles.successTitle}>{WALKTHROUGH_COPY.successTitle}</Text>
            <Text style={styles.successBody}>{WALKTHROUGH_COPY.successBody}</Text>
            <QuickActionButton label="Go to Home" onPress={onGoHome} />
          </View>
        ) : (
          <>
            <View style={styles.header}>
              <View style={styles.headerCopy}>
                <Text style={styles.title}>Start with {name}</Text>
                <Text style={styles.subtitle}>{WALKTHROUGH_COPY.checklistSubtitle}</Text>
              </View>
              <Pressable
                onPress={onSkip}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Skip first person walkthrough">
                <Text style={styles.skip}>Skip</Text>
              </Pressable>
            </View>

            <View style={styles.tasks}>
              <ChecklistTask
                title={WALKTHROUGH_COPY.noteTask}
                caption={noteCompleted ? 'Note saved' : 'Opens Add note'}
                completed={noteCompleted}
                onPress={onNote}
              />
              <ChecklistTask
                title={WALKTHROUGH_COPY.lastMetTask}
                caption={lastMetCompleted ? 'Last met saved' : 'Opens Last met'}
                completed={lastMetCompleted}
                onPress={onLastMet}
              />
              <ChecklistTask
                title={WALKTHROUGH_COPY.followUpTask}
                caption={
                  followUpCompleted ? 'Follow-up saved' : 'Choose a date for it to return'
                }
                completed={followUpCompleted}
                optional
                onPress={onFollowUp}
              />
            </View>

            {requiredComplete ? (
              <View style={styles.done}>
                <QuickActionButton label="Done" onPress={onDone} />
              </View>
            ) : null}
          </>
        )}
      </View>
    );
  },
);

const createStyles = (paper: PaperPalette) =>
  StyleSheet.create({
    card: {
      marginHorizontal: theme.spacing[5],
      marginBottom: theme.spacing[3],
      padding: 18,
      borderWidth: 1,
      borderColor: paper.border,
      borderRadius: theme.radius.xl,
      backgroundColor: paper.surface,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: theme.spacing[3],
    },
    headerCopy: {
      flex: 1,
      gap: 2,
    },
    title: {
      fontFamily: theme.font.serifSemibold,
      fontSize: 19,
      color: paper.text.primary,
    },
    subtitle: {
      fontSize: 13,
      color: paper.text.secondary,
    },
    skip: {
      fontSize: 13.5,
      color: paper.text.tertiary,
    },
    tasks: {
      marginTop: theme.spacing[2],
    },
    task: {
      minHeight: 68,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[3],
      paddingHorizontal: theme.spacing[2],
      borderBottomWidth: 1,
      borderBottomColor: paper.hairline,
      borderRadius: theme.radius.md,
    },
    taskCompleted: {
      backgroundColor: paper.surfaceWarm,
    },
    taskPressed: {
      opacity: 0.72,
    },
    check: {
      width: 24,
      height: 24,
      borderRadius: theme.radius.full,
      borderWidth: 1.5,
      borderColor: paper.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    checkCompleted: {
      backgroundColor: paper.sageSoft,
      borderColor: paper.sageBorder,
    },
    taskCopy: {
      flex: 1,
      gap: 2,
    },
    taskTitle: {
      fontSize: 15,
      fontWeight: theme.font.weights.semibold,
      color: paper.text.primary,
      lineHeight: 21,
    },
    taskTitleCompleted: {
      fontWeight: theme.font.weights.medium,
      color: paper.text.tertiary,
    },
    taskCaption: {
      fontSize: 13,
      color: paper.text.tertiary,
      lineHeight: 19,
    },
    taskEnd: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[1],
    },
    optional: {
      fontSize: 12,
      color: paper.text.tertiary,
    },
    done: {
      marginTop: theme.spacing[4],
    },
    success: {
      gap: theme.spacing[3],
    },
    successIcon: {
      width: 40,
      height: 40,
      borderRadius: theme.radius.full,
      backgroundColor: paper.sageSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    successTitle: {
      fontFamily: theme.font.serifSemibold,
      fontSize: 22,
      color: paper.text.primary,
    },
    successBody: {
      fontSize: 14.5,
      color: paper.text.secondary,
      lineHeight: 22,
    },
  });
