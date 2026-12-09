import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BottomSheet } from '@/components/ui/BottomSheet';
import { theme } from '@/constants/theme';

type FollowUpLaterSheetProps = {
  visible: boolean;
  displayName: string;
  followUpLabel: string;
  onSnoozeTomorrow: () => void;
  onDeleteFollowUp: () => void;
  onCancel: () => void;
};

export function FollowUpLaterSheet({
  visible,
  displayName,
  followUpLabel,
  onSnoozeTomorrow,
  onDeleteFollowUp,
  onCancel,
}: FollowUpLaterSheetProps) {
  return (
    <BottomSheet visible={visible} onClose={onCancel} sheetStyle={styles.sheet}>
      <View style={styles.header}>
        <Text style={styles.title}>{displayName}</Text>
        {followUpLabel ? <Text style={styles.subtitle}>{followUpLabel}</Text> : null}
      </View>

      <View style={styles.card}>
        <Pressable
          onPress={onSnoozeTomorrow}
          style={({ pressed }) => [styles.actionRow, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Remind me tomorrow">
          <View style={[styles.iconCircle, styles.iconNavy]}>
            <Ionicons name="time-outline" size={17} color={theme.paper.navy} />
          </View>
          <View style={styles.actionText}>
            <Text style={styles.actionTitle}>Remind me tomorrow</Text>
            <Text style={styles.actionSub}>Move this follow-up to tomorrow</Text>
          </View>
        </Pressable>

        <View style={styles.divider} />

        <Pressable
          onPress={onDeleteFollowUp}
          style={({ pressed }) => [styles.actionRow, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Delete follow-up">
          <View style={[styles.iconCircle, styles.iconClay]}>
            <Ionicons name="trash-outline" size={17} color={theme.paper.clay} />
          </View>
          <View style={styles.actionText}>
            <Text style={[styles.actionTitle, styles.actionTitleClay]}>Delete follow-up</Text>
            <Text style={styles.actionSub}>Remove from Today and their profile</Text>
          </View>
        </Pressable>
      </View>

      <Pressable
        onPress={onCancel}
        style={({ pressed }) => [styles.cancelButton, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel="Cancel">
        <Text style={styles.cancelLabel}>Cancel</Text>
      </Pressable>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sheet: {
    paddingHorizontal: 22,
  },
  header: {
    alignItems: 'center',
  },
  title: {
    fontFamily: theme.font.serifSemibold,
    fontSize: 21,
    color: theme.paper.text.primary,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 13.5,
    color: theme.paper.text.secondary,
    textAlign: 'center',
    marginTop: 3,
  },
  card: {
    backgroundColor: theme.paper.surface,
    borderWidth: 1,
    borderColor: theme.paper.border,
    borderRadius: 16,
    overflow: 'hidden',
    marginTop: 16,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    paddingVertical: 15,
    paddingHorizontal: 16,
  },
  divider: {
    height: 1,
    backgroundColor: theme.paper.hairline,
  },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: theme.radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  iconNavy: {
    backgroundColor: theme.paper.accentSoft,
  },
  iconClay: {
    backgroundColor: theme.paper.claySoft,
  },
  actionText: {
    flex: 1,
  },
  actionTitle: {
    fontSize: 15,
    fontWeight: theme.font.weights.medium,
    color: theme.paper.text.primary,
  },
  actionTitleClay: {
    color: theme.paper.clay,
  },
  actionSub: {
    fontSize: 12.5,
    color: theme.paper.text.secondary,
    marginTop: 1,
  },
  cancelButton: {
    marginTop: 12,
    height: 46,
    borderRadius: theme.radius.full,
    backgroundColor: theme.paper.surface,
    borderWidth: 1,
    borderColor: theme.paper.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelLabel: {
    fontSize: 14.5,
    fontWeight: theme.font.weights.medium,
    color: theme.paper.text.secondary,
  },
  pressed: {
    opacity: 0.72,
  },
});
