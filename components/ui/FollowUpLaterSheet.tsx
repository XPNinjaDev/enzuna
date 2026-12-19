import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BottomSheet } from '@/components/ui/BottomSheet';
import { theme, type PaperPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/lib/theme-pack/useTheme';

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
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);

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
            <Ionicons name="time-outline" size={17} color={paper.navy} />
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
            <Ionicons name="trash-outline" size={17} color={paper.clay} />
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

const createStyles = (paper: PaperPalette) =>
  StyleSheet.create({
    sheet: {
      paddingHorizontal: 22,
    },
    header: {
      alignItems: 'center',
    },
    title: {
      fontFamily: theme.font.serifSemibold,
      fontSize: 21,
      color: paper.text.primary,
      textAlign: 'center',
    },
    subtitle: {
      fontSize: 13.5,
      color: paper.text.secondary,
      textAlign: 'center',
      marginTop: 3,
    },
    card: {
      backgroundColor: paper.surface,
      borderWidth: 1,
      borderColor: paper.border,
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
      backgroundColor: paper.hairline,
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
      backgroundColor: paper.accentSoft,
    },
    iconClay: {
      backgroundColor: paper.claySoft,
    },
    actionText: {
      flex: 1,
    },
    actionTitle: {
      fontSize: 15,
      fontWeight: theme.font.weights.medium,
      color: paper.text.primary,
    },
    actionTitleClay: {
      color: paper.clay,
    },
    actionSub: {
      fontSize: 12.5,
      color: paper.text.secondary,
      marginTop: 1,
    },
    cancelButton: {
      marginTop: 12,
      height: 46,
      borderRadius: theme.radius.full,
      backgroundColor: paper.surface,
      borderWidth: 1,
      borderColor: paper.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cancelLabel: {
      fontSize: 14.5,
      fontWeight: theme.font.weights.medium,
      color: paper.text.secondary,
    },
    pressed: {
      opacity: 0.72,
    },
  });
