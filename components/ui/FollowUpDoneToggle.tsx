import { Pressable, StyleSheet, Text } from 'react-native';

import { theme } from '@/constants/theme';

/** Uniform width for Mark done, Later, and Undo row pills. */
export const FOLLOW_UP_PILL_WIDTH = 104;

export const followUpPillBase = {
  width: FOLLOW_UP_PILL_WIDTH,
  minHeight: 32,
  paddingHorizontal: 10,
  paddingVertical: 6,
  borderRadius: theme.radius.md,
  alignItems: 'center' as const,
  justifyContent: 'center' as const,
};

type FollowUpDoneToggleProps = {
  completed: boolean;
  onToggle: () => void;
  accessibilityLabel?: string;
};

export function FollowUpDoneToggle({
  completed,
  onToggle,
  accessibilityLabel,
}: FollowUpDoneToggleProps) {
  return (
    <Pressable
      onPress={onToggle}
      hitSlop={8}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: completed }}
      accessibilityLabel={
        accessibilityLabel ?? (completed ? 'Undo follow-up' : 'Mark follow-up as done')
      }
      style={({ pressed }) => [
        followUpPillBase,
        completed ? styles.laterPill : styles.markDonePill,
        pressed && styles.pressed,
      ]}>
      <Text style={[styles.label, completed ? styles.laterLabel : styles.markDoneLabel]}>
        {completed ? 'Undo' : 'Mark done'}
      </Text>
    </Pressable>
  );
}

type FollowUpLaterButtonProps = {
  onPress: () => void;
  accessibilityLabel?: string;
};

export function FollowUpLaterButton({ onPress, accessibilityLabel }: FollowUpLaterButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? 'Later'}
      style={({ pressed }) => [followUpPillBase, styles.laterPill, pressed && styles.pressed]}>
      <Text style={styles.laterLabel}>Later</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  markDonePill: {
    backgroundColor: theme.colors.accent,
  },
  laterPill: {
    backgroundColor: theme.colors.dismissSoft,
  },
  label: {
    fontSize: theme.font.sizes.meta,
    fontWeight: theme.font.weights.semibold,
  },
  markDoneLabel: {
    color: theme.colors.onAccent,
  },
  laterLabel: {
    fontSize: theme.font.sizes.meta,
    fontWeight: theme.font.weights.semibold,
    color: theme.colors.dismiss,
  },
  pressed: {
    opacity: 0.7,
  },
});
