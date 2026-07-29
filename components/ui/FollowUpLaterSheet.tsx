import { Pressable, StyleSheet, Text } from 'react-native';

import { BottomSheet } from '@/components/ui/BottomSheet';
import { theme } from '@/constants/theme';

type FollowUpLaterSheetProps = {
  visible: boolean;
  displayName: string;
  followUpLabel: string;
  onSnoozeTomorrow: () => void;
  onHideForToday: () => void;
  onCancel: () => void;
};

export function FollowUpLaterSheet({
  visible,
  displayName,
  followUpLabel,
  onSnoozeTomorrow,
  onHideForToday,
  onCancel,
}: FollowUpLaterSheetProps) {
  return (
    <BottomSheet visible={visible} onClose={onCancel} sheetStyle={styles.sheet}>
      <Text style={styles.title}>{displayName}</Text>
      <Text style={styles.followUpText}>{followUpLabel}</Text>
      <Text style={styles.subtitle}>What would you like to do?</Text>

      <Pressable
        onPress={onSnoozeTomorrow}
        style={({ pressed }) => [styles.sheetButton, styles.snoozeButton, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel="Remind me tomorrow">
        <Text style={styles.snoozeLabel}>Remind me tomorrow</Text>
      </Pressable>

      <Pressable
        onPress={onHideForToday}
        style={({ pressed }) => [styles.sheetButton, styles.hideButton, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel="Hide for today">
        <Text style={styles.hideLabel}>Hide for today</Text>
      </Pressable>

      <Pressable
        onPress={onCancel}
        style={({ pressed }) => [styles.sheetButton, styles.cancelButton, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel="Cancel">
        <Text style={styles.cancelLabel}>Cancel</Text>
      </Pressable>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sheet: {
    paddingTop: theme.spacing[5],
    paddingHorizontal: theme.spacing[4],
    gap: theme.spacing[2],
  },
  title: {
    fontSize: theme.font.sizes.section,
    fontWeight: theme.font.weights.semibold,
    color: theme.colors.text.primary,
    textAlign: 'center',
  },
  followUpText: {
    fontSize: theme.font.sizes.subhead,
    fontWeight: theme.font.weights.medium,
    color: theme.colors.text.secondary,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: theme.font.sizes.subhead,
    color: theme.colors.text.secondary,
    textAlign: 'center',
    marginBottom: theme.spacing[1],
  },
  sheetButton: {
    minHeight: 32,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: theme.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  snoozeButton: {
    backgroundColor: theme.colors.accentSoft,
  },
  hideButton: {
    backgroundColor: theme.colors.dismissSoft,
  },
  cancelButton: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  snoozeLabel: {
    fontSize: theme.font.sizes.meta,
    fontWeight: theme.font.weights.semibold,
    color: theme.colors.accent,
  },
  hideLabel: {
    fontSize: theme.font.sizes.meta,
    fontWeight: theme.font.weights.semibold,
    color: theme.colors.dismiss,
  },
  cancelLabel: {
    fontSize: theme.font.sizes.meta,
    fontWeight: theme.font.weights.semibold,
    color: theme.colors.text.secondary,
  },
  pressed: {
    opacity: 0.7,
  },
});
