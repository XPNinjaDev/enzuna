import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { theme, type PaperPalette, type PaperTextStyles } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/lib/theme-pack/useTheme';
import type { WhatsNewRelease } from '@/lib/whats-new/types';

export function UpdatePromptCard({
  release,
  onUpdateNow,
  onUpdateLater,
}: {
  release: WhatsNewRelease;
  onUpdateNow: () => void;
  onUpdateLater: () => void;
}) {
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.wrap}>
      <View style={styles.card}>
        <View style={styles.eyebrowRow}>
          <Ionicons name="sparkles-outline" size={12} color={paper.navy} />
          <Text style={styles.eyebrow}>Update available · v{release.version}</Text>
        </View>
        <Text style={styles.title}>{release.title}</Text>
        <Text style={styles.summary}>{release.summary}</Text>
        <View style={styles.actions}>
          <Pressable
            onPress={onUpdateNow}
            accessibilityRole="button"
            accessibilityLabel={`Update now to Enzuna ${release.version}`}
            style={({ pressed }) => [styles.primaryPill, pressed && styles.pressed]}>
            <Text style={styles.primaryPillText}>Update now</Text>
          </Pressable>
          <Pressable
            onPress={onUpdateLater}
            accessibilityRole="button"
            accessibilityLabel="Update later"
            style={({ pressed }) => [styles.secondaryPill, pressed && styles.pressed]}>
            <Text style={styles.secondaryPillText}>Update later</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const createStyles = (paper: PaperPalette, paperText: PaperTextStyles) =>
  StyleSheet.create({
    wrap: {
      paddingHorizontal: theme.spacing[5],
      marginBottom: theme.spacing[5],
    },
    card: {
      backgroundColor: paper.surface,
      borderWidth: 1,
      borderColor: paper.accentBorder,
      borderRadius: theme.radius.xl,
      paddingVertical: 14,
      paddingHorizontal: 16,
      gap: 4,
    },
    eyebrowRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    eyebrow: {
      ...paperText.eyebrow,
      color: paper.navy,
      letterSpacing: 0.9,
    },
    title: {
      fontFamily: theme.font.serifSemibold,
      fontSize: 17,
      lineHeight: 22,
      color: paper.text.primary,
      marginTop: 2,
    },
    summary: {
      fontSize: 13.5,
      lineHeight: 19,
      color: paper.text.secondary,
    },
    actions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing[2],
      marginTop: 8,
    },
    primaryPill: {
      backgroundColor: paper.navy,
      borderRadius: theme.radius.full,
      paddingHorizontal: 15,
      paddingVertical: 9,
    },
    primaryPillText: {
      fontSize: 13.5,
      fontWeight: theme.font.weights.semibold,
      color: paper.onAccent,
    },
    secondaryPill: {
      backgroundColor: paper.surface,
      borderWidth: 1,
      borderColor: paper.border,
      borderRadius: theme.radius.full,
      paddingHorizontal: 15,
      paddingVertical: 9,
    },
    secondaryPillText: {
      fontSize: 13.5,
      fontWeight: theme.font.weights.medium,
      color: paper.text.primary,
    },
    pressed: {
      opacity: 0.72,
    },
  });
