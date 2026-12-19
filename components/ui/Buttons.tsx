import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { theme, type PaperPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/lib/theme-pack/useTheme';

type QuickActionButtonProps = {
  label: string;
  variant?: 'primary' | 'ghost' | 'logged';
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  size?: 'md' | 'compact';
  onPress?: () => void;
  disabled?: boolean;
  /** Use in horizontal button rows (e.g. profile header actions). */
  flex?: boolean;
};

export function QuickActionButton({
  label,
  variant = 'primary',
  icon,
  size = 'md',
  onPress,
  disabled,
  flex = false,
}: QuickActionButtonProps) {
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);
  const isPrimary = variant === 'primary';
  const isLogged = variant === 'logged';
  const isCompact = size === 'compact';

  const contentColor = isPrimary
    ? paper.onAccent
    : isLogged
      ? paper.sage
      : paper.text.primary;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.base,
        isCompact && styles.compact,
        flex && styles.flex,
        isPrimary ? styles.primary : isLogged ? styles.logged : styles.ghost,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}>
      {icon ? <Ionicons name={icon} size={isCompact ? 14 : 16} color={contentColor} /> : null}
      <Text
        style={[
          styles.label,
          isCompact && styles.compactLabel,
          { color: contentColor },
        ]}
        numberOfLines={1}>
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
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);
  const colors = paper.badge[kind];

  return (
    <View style={[styles.badge, { backgroundColor: colors.bg }]}>
      <Text style={[styles.badgeLabel, { color: colors.fg }]}>
        {label ?? BADGE_LABELS[kind]}
      </Text>
    </View>
  );
}

const createStyles = (paper: PaperPalette) =>
  StyleSheet.create({
    base: {
      alignSelf: 'stretch',
      minHeight: 48,
      borderRadius: theme.radius.full,
      paddingVertical: 12,
      paddingHorizontal: theme.spacing[4],
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
    },
    compact: {
      minHeight: 40,
      height: 40,
      paddingVertical: 0,
      paddingHorizontal: 10,
    },
    flex: {
      flex: 1,
    },
    primary: {
      backgroundColor: paper.navy,
      borderWidth: 1,
      borderColor: paper.navy,
    },
    ghost: {
      backgroundColor: paper.surface,
      borderWidth: 1,
      borderColor: paper.border,
    },
    logged: {
      backgroundColor: paper.sageSoft,
      borderWidth: 1,
      borderColor: paper.sageBorder,
    },
    pressed: {
      opacity: 0.85,
      transform: [{ scale: theme.motion.pressScale }],
    },
    disabled: {
      opacity: 0.5,
    },
    label: {
      fontSize: 15,
      fontWeight: theme.font.weights.semibold,
    },
    compactLabel: {
      fontSize: 13,
      fontWeight: theme.font.weights.medium,
    },
    badge: {
      borderRadius: theme.radius.full,
      paddingHorizontal: 9,
      paddingVertical: 3,
      flexShrink: 0,
    },
    badgeLabel: {
      fontSize: 11,
      fontWeight: theme.font.weights.medium,
    },
  });
