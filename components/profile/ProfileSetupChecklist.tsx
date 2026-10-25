import { Ionicons } from '@expo/vector-icons';
import { forwardRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { QuickActionButton } from '@/components/ui/Buttons';
import { theme } from '@/constants/theme';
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
          <Ionicons name="checkmark" size={16} color={theme.colors.text.secondary} />
        ) : null}
      </View>
      <View style={styles.taskCopy}>
        <Text style={[styles.taskTitle, completed && styles.taskTitleCompleted]}>{title}</Text>
        <Text style={styles.taskCaption}>{caption}</Text>
      </View>
      {completed ? null : (
        <View style={styles.taskEnd}>
          {optional ? <Text style={styles.optional}>Optional</Text> : null}
          <Ionicons name="chevron-forward" size={20} color={theme.colors.accent} />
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
    const requiredComplete = noteCompleted && lastMetCompleted;

    return (
      <View ref={ref} style={styles.card}>
        {phase === 'success' ? (
          <View style={styles.success}>
            <View style={styles.successIcon}>
              <Ionicons name="checkmark" size={22} color={theme.colors.text.secondary} />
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

const styles = StyleSheet.create({
  card: {
    marginHorizontal: theme.spacing[4],
    marginBottom: theme.spacing[3],
    padding: theme.spacing[4],
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius['2xl'],
    backgroundColor: theme.colors.surface,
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
    fontSize: theme.font.sizes.section,
    fontWeight: theme.font.weights.semibold,
    color: theme.colors.text.primary,
  },
  subtitle: {
    fontSize: theme.font.sizes.meta,
    color: theme.colors.text.secondary,
  },
  skip: {
    fontSize: theme.font.sizes.subhead,
    color: theme.colors.text.tertiary,
  },
  tasks: {
    marginTop: theme.spacing[2],
  },
  task: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing[3],
    paddingHorizontal: theme.spacing[2],
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    borderRadius: theme.radius.md,
  },
  taskCompleted: {
    backgroundColor: theme.colors.background,
  },
  taskPressed: {
    opacity: 0.72,
  },
  check: {
    width: 28,
    height: 28,
    borderRadius: theme.radius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCompleted: {
    backgroundColor: theme.colors.border,
    borderColor: theme.colors.border,
  },
  taskCopy: {
    flex: 1,
    gap: 2,
  },
  taskTitle: {
    fontSize: theme.font.sizes.body,
    fontWeight: theme.font.weights.semibold,
    color: theme.colors.text.primary,
    lineHeight: 22,
  },
  taskTitleCompleted: {
    fontWeight: theme.font.weights.medium,
    color: theme.colors.text.tertiary,
  },
  taskCaption: {
    fontSize: theme.font.sizes.subhead,
    color: theme.colors.text.tertiary,
    lineHeight: 20,
  },
  taskEnd: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing[1],
  },
  optional: {
    fontSize: theme.font.sizes.caption,
    color: theme.colors.text.tertiary,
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
    backgroundColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successTitle: {
    fontSize: theme.font.sizes.title,
    fontWeight: theme.font.weights.semibold,
    color: theme.colors.text.primary,
  },
  successBody: {
    fontSize: theme.font.sizes.body,
    color: theme.colors.text.secondary,
    lineHeight: 24,
  },
});
