import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet } from 'react-native';

import { theme, type PaperPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/lib/theme-pack/useTheme';

type FollowUpDoneToggleProps = {
  completed: boolean;
  onToggle: () => void;
  accessibilityLabel?: string;
  size?: 'sm' | 'md';
};

export function FollowUpDoneToggle({
  completed,
  onToggle,
  accessibilityLabel,
  size = 'md',
}: FollowUpDoneToggleProps) {
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);
  const dimension = size === 'sm' ? 18 : 22;
  const iconSize = size === 'sm' ? 11 : 13;

  return (
    <Pressable
      onPress={onToggle}
      hitSlop={10}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: completed }}
      accessibilityLabel={
        accessibilityLabel ?? (completed ? 'Undo follow-up' : 'Mark follow-up as done')
      }
      style={({ pressed }) => [
        styles.ring,
        { width: dimension, height: dimension, borderRadius: dimension / 2 },
        completed ? styles.ringDone : styles.ringOpen,
        pressed && styles.pressed,
      ]}>
      {completed ? (
        <Ionicons name="checkmark" size={iconSize} color={paper.sage} />
      ) : null}
    </Pressable>
  );
}

type FollowUpLaterButtonProps = {
  onPress: () => void;
  accessibilityLabel?: string;
};

export function FollowUpLaterButton({ onPress, accessibilityLabel }: FollowUpLaterButtonProps) {
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? 'Later'}
      style={({ pressed }) => [styles.laterIconButton, pressed && styles.pressed]}>
      <Ionicons name="time-outline" size={18} color={paper.text.tertiary} />
    </Pressable>
  );
}

const createStyles = (paper: PaperPalette) =>
  StyleSheet.create({
    ring: {
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },
    ringOpen: {
      borderWidth: 1.75,
      borderColor: paper.navy,
      backgroundColor: 'transparent',
    },
    ringDone: {
      borderWidth: 1.5,
      borderColor: paper.sage,
      backgroundColor: paper.sageSoft,
    },
    laterIconButton: {
      width: 32,
      height: 32,
      borderRadius: theme.radius.full,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },
    pressed: {
      opacity: 0.65,
    },
  });
