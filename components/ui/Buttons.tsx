import { Pressable, StyleSheet, Text, View } from 'react-native';

import { theme } from '@/constants/theme';

type QuickActionButtonProps = {
  label: string;
  variant?: 'primary' | 'ghost';
  onPress?: () => void;
  disabled?: boolean;
  /** Use in horizontal button rows (e.g. profile header actions). */
  flex?: boolean;
};

export function QuickActionButton({
  label,
  variant = 'primary',
  onPress,
  disabled,
  flex = false,
}: QuickActionButtonProps) {
  const isPrimary = variant === 'primary';

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.base,
        flex && styles.flex,
        isPrimary ? styles.primary : styles.ghost,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}>
      <Text style={[styles.label, isPrimary ? styles.primaryLabel : styles.ghostLabel]}>
        {label}
      </Text>
    </Pressable>
  );
}

type ReminderBadgeProps = {
  kind: 'birthday' | 'checkin' | 'followup' | 'done';
  label?: string;
};

const BADGE_LABELS = {
  birthday: 'Birthday',
  checkin: 'Check in',
  followup: 'Follow-up',
  done: 'Done',
} as const;

export function ReminderBadge({ kind, label }: ReminderBadgeProps) {
  const colors = theme.colors.badge[kind];

  return (
    <View style={[styles.badge, { backgroundColor: colors.bg }]}>
      <Text style={[styles.badgeLabel, { color: colors.fg }]}>
        {label ?? BADGE_LABELS[kind]}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    alignSelf: 'stretch',
    minHeight: 48,
    borderRadius: theme.radius.full,
    paddingVertical: 12,
    paddingHorizontal: theme.spacing[4],
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: {
    flex: 1,
  },
  primary: {
    backgroundColor: theme.colors.accent,
  },
  ghost: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: theme.motion.pressScale }],
  },
  disabled: {
    opacity: 0.5,
  },
  label: {
    fontSize: theme.font.sizes.body,
    fontWeight: '600',
  },
  primaryLabel: {
    color: theme.colors.onAccent,
  },
  ghostLabel: {
    color: theme.colors.text.primary,
  },
  badge: {
    borderRadius: theme.radius.full,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgeLabel: {
    fontSize: theme.font.sizes.caption,
    fontWeight: theme.font.weights.medium,
  },
});
