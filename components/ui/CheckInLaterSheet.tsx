import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { theme } from '@/constants/theme';

type CheckInLaterSheetProps = {
  visible: boolean;
  displayName: string;
  firstName?: string | null;
  intervalMonths: number;
  onSnooze: () => void;
  onMute: () => void;
  onCancel: () => void;
};

function snoozeLabel(intervalMonths: number): string {
  return intervalMonths === 1
    ? 'Remind me in 1 month'
    : `Remind me in ${intervalMonths} months`;
}

export function CheckInLaterSheet({
  visible,
  displayName,
  firstName,
  intervalMonths,
  onSnooze,
  onMute,
  onCancel,
}: CheckInLaterSheetProps) {
  const shortName = firstName?.trim() || displayName.split(/\s+/)[0] || displayName;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={styles.backdrop} onPress={onCancel}>
        <Pressable style={styles.sheet} onPress={(event) => event.stopPropagation()}>
          <Text style={styles.title}>{displayName}</Text>
          <Text style={styles.subtitle}>What would you like to do?</Text>

          <Pressable
            onPress={onSnooze}
            style={styles.optionButton}
            accessibilityRole="button"
            accessibilityLabel={snoozeLabel(intervalMonths)}>
            <Text style={styles.optionLabel}>{snoozeLabel(intervalMonths)}</Text>
          </Pressable>

          <Pressable
            onPress={onMute}
            style={[styles.optionButton, styles.optionButtonMuted]}
            accessibilityRole="button"
            accessibilityLabel={`Don't remind me about ${shortName}`}>
            <Text style={[styles.optionLabel, styles.optionLabelMuted]}>
              {`Don't remind me about ${shortName}`}
            </Text>
          </Pressable>

          <Pressable
            onPress={onCancel}
            style={styles.cancelButton}
            accessibilityRole="button"
            accessibilityLabel="Cancel">
            <Text style={styles.cancelLabel}>Cancel</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: theme.radius['2xl'],
    borderTopRightRadius: theme.radius['2xl'],
    paddingTop: theme.spacing[5],
    paddingBottom: theme.spacing[6],
    paddingHorizontal: theme.spacing[4],
    gap: theme.spacing[3],
  },
  title: {
    fontSize: theme.font.sizes.section,
    fontWeight: theme.font.weights.semibold,
    color: theme.colors.text.primary,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: theme.font.sizes.subhead,
    color: theme.colors.text.secondary,
    textAlign: 'center',
    marginBottom: theme.spacing[1],
  },
  optionButton: {
    borderRadius: theme.radius.lg,
    backgroundColor: theme.colors.accentSoft,
    paddingVertical: theme.spacing[3],
    paddingHorizontal: theme.spacing[4],
    alignItems: 'center',
  },
  optionButtonMuted: {
    backgroundColor: theme.colors.dismissSoft,
  },
  optionLabel: {
    fontSize: theme.font.sizes.body,
    fontWeight: theme.font.weights.medium,
    color: theme.colors.accent,
  },
  optionLabelMuted: {
    color: theme.colors.dismiss,
  },
  cancelButton: {
    paddingVertical: theme.spacing[3],
    alignItems: 'center',
  },
  cancelLabel: {
    fontSize: theme.font.sizes.body,
    fontWeight: theme.font.weights.medium,
    color: theme.colors.text.secondary,
  },
});
