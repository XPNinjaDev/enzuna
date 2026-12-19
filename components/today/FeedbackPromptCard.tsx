import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { theme, type PaperPalette, type PaperTextStyles } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/lib/theme-pack/useTheme';

export function FeedbackPromptCard({
  phase,
  onHelpful,
  onImprove,
  onShareThought,
  onDismiss,
}: {
  phase: 'ask' | 'thankyou';
  onHelpful: () => void;
  onImprove: () => void;
  onShareThought: () => void;
  onDismiss: () => void;
}) {
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.wrap}>
      <View style={styles.card}>
        <View style={styles.topRow}>
          <Text style={styles.eyebrow}>Quick check-in</Text>
          <Pressable
            onPress={onDismiss}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Dismiss check-in"
            style={({ pressed }) => [styles.dismissButton, pressed && styles.pressed]}>
            <Ionicons name="close" size={15} color={paper.text.tertiary} />
          </Pressable>
        </View>

        {phase === 'thankyou' ? (
          <View style={styles.thankYouWrap}>
            <Text style={styles.title}>Glad it has been helpful.</Text>
            <Text style={styles.subtitle}>
              If an idea ever comes to mind, you can always write directly from Settings.
            </Text>
            <Pressable
              onPress={onShareThought}
              accessibilityRole="button"
              accessibilityLabel="Share a thought"
              style={({ pressed }) => [styles.shareLink, pressed && styles.pressed]}>
              <Text style={styles.shareLinkText}>Share a thought</Text>
              <Ionicons name="chevron-forward" size={14} color={paper.navy} />
            </Pressable>
          </View>
        ) : (
          <>
            <Text style={styles.title}>How has Enzuna been feeling so far?</Text>
            <View style={styles.actions}>
              <Pressable
                onPress={onHelpful}
                accessibilityRole="button"
                accessibilityLabel="Really helpful"
                style={({ pressed }) => [styles.primaryPill, pressed && styles.pressed]}>
                <Text style={styles.primaryPillText}>Really helpful</Text>
              </Pressable>
              <Pressable
                onPress={onImprove}
                accessibilityRole="button"
                accessibilityLabel="Could be better"
                style={({ pressed }) => [styles.secondaryPill, pressed && styles.pressed]}>
                <Text style={styles.secondaryPillText}>Could be better</Text>
              </Pressable>
            </View>
          </>
        )}
      </View>
    </View>
  );
}

const createStyles = (paper: PaperPalette, paperText: PaperTextStyles) =>
  StyleSheet.create({
    wrap: {
      paddingHorizontal: theme.spacing[5],
      marginTop: theme.spacing[2],
      marginBottom: theme.spacing[4],
    },
    card: {
      backgroundColor: paper.surfaceWarm,
      borderWidth: 1,
      borderColor: paper.border,
      borderRadius: theme.radius.xl,
      paddingVertical: 14,
      paddingHorizontal: 16,
      gap: 8,
    },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    eyebrow: {
      ...paperText.eyebrow,
    },
    dismissButton: {
      width: 26,
      height: 26,
      borderRadius: theme.radius.full,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: -4,
    },
    title: {
      fontFamily: theme.font.serifSemibold,
      fontSize: 16.5,
      lineHeight: 22,
      color: paper.text.primary,
    },
    subtitle: {
      fontSize: 13.5,
      lineHeight: 19,
      color: paper.text.secondary,
    },
    thankYouWrap: {
      gap: 6,
    },
    actions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing[2],
      marginTop: 4,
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
    shareLink: {
      alignSelf: 'flex-start',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 2,
      marginTop: 2,
    },
    shareLinkText: {
      fontSize: 13.5,
      fontWeight: theme.font.weights.semibold,
      color: paper.navy,
    },
    pressed: {
      opacity: 0.72,
    },
  });
