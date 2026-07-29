import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { theme } from '@/constants/theme';

/** Uniform width for Mark done, Later, and Done row pills. */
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
        accessibilityLabel ??
        (completed ? 'Mark follow-up as not done' : 'Mark follow-up as done')
      }
      style={({ pressed }) => [
        followUpPillBase,
        completed ? styles.donePill : styles.markDonePill,
        pressed && styles.pressed,
      ]}>
      <View style={styles.labelRow}>
        <Ionicons
          name={completed ? 'checkmark-circle' : 'ellipse-outline'}
          size={14}
          color={completed ? theme.colors.badge.done.fg : theme.colors.onAccent}
        />
        <Text style={[styles.label, completed ? styles.doneLabel : styles.markDoneLabel]}>
          {completed ? 'Done' : 'Mark done'}
        </Text>
      </View>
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
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  markDonePill: {
    backgroundColor: theme.colors.accent,
  },
  donePill: {
    backgroundColor: theme.colors.badge.done.bg,
    borderWidth: 1,
    borderColor: theme.colors.badge.done.fg,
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
  doneLabel: {
    color: theme.colors.badge.done.fg,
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
