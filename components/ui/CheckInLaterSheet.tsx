import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/ui/Avatar';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { theme, type PaperPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/lib/theme-pack/useTheme';

type CheckInLaterSheetProps = {
  visible: boolean;
  displayName: string;
  firstName?: string | null;
  middleName?: string | null;
  lastName?: string | null;
  subtitle?: string;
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

function snoozeSubLabel(intervalMonths: number): string {
  const target = new Date();
  target.setMonth(target.getMonth() + intervalMonths);
  const month = target.toLocaleDateString(undefined, { month: 'long' });
  return `Snooze until ${month}`;
}

export function CheckInLaterSheet({
  visible,
  displayName,
  firstName,
  middleName,
  lastName,
  subtitle,
  intervalMonths,
  onSnooze,
  onMute,
  onCancel,
}: CheckInLaterSheetProps) {
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);
  const shortName = firstName?.trim() || displayName.split(/\s+/)[0] || displayName;

  return (
    <BottomSheet visible={visible} onClose={onCancel} sheetStyle={styles.sheet}>
      <View style={styles.header}>
        {displayName ? (
          <View style={styles.avatarWrap}>
            <Avatar
              name={displayName}
              firstName={firstName}
              middleName={middleName}
              lastName={lastName}
              size="md"
            />
          </View>
        ) : null}
        <Text style={styles.title}>{displayName}</Text>
        <Text style={styles.subtitle}>
          {subtitle ? `${subtitle} · No rush.` : 'No rush. Hide for a while or pause nudges.'}
        </Text>
      </View>

      <View style={styles.card}>
        <Pressable
          onPress={onSnooze}
          style={({ pressed }) => [styles.actionRow, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={snoozeLabel(intervalMonths)}>
          <View style={[styles.iconCircle, styles.iconNavy]}>
            <Ionicons name="time-outline" size={17} color={paper.navy} />
          </View>
          <View style={styles.actionText}>
            <Text style={styles.actionTitle}>{snoozeLabel(intervalMonths)}</Text>
            <Text style={styles.actionSub}>{snoozeSubLabel(intervalMonths)}</Text>
          </View>
        </Pressable>

        <View style={styles.divider} />

        <Pressable
          onPress={onMute}
          style={({ pressed }) => [styles.actionRow, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={`Don't remind me about ${shortName}`}>
          <View style={[styles.iconCircle, styles.iconClay]}>
            <Ionicons name="notifications-off-outline" size={17} color={paper.clay} />
          </View>
          <View style={styles.actionText}>
            <Text style={[styles.actionTitle, styles.actionTitleClay]}>
              {`Don't remind me about ${shortName}`}
            </Text>
            <Text style={styles.actionSub}>You can turn nudges back on anytime</Text>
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
    avatarWrap: {
      marginBottom: 10,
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
