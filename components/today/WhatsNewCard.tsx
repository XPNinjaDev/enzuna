import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { theme, type PaperPalette, type PaperTextStyles } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/lib/theme-pack/useTheme';
import type { WhatsNewRelease } from '@/lib/whats-new/types';

export function WhatsNewCard({
  release,
  onReadMore,
  onDismiss,
}: {
  release: WhatsNewRelease;
  onReadMore: () => void;
  onDismiss: () => void;
}) {
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.wrap}>
      <View style={styles.card}>
        <Pressable
          onPress={onReadMore}
          accessibilityRole="button"
          accessibilityLabel={`Read what is new in Enzuna ${release.version}`}
          style={({ pressed }) => [styles.main, pressed && styles.pressed]}>
          <View style={styles.headerRow}>
            <View style={styles.eyebrowRow}>
              <Ionicons name="sparkles-outline" size={12} color={paper.navy} />
              <Text style={styles.eyebrow}>New in Enzuna · v{release.version}</Text>
            </View>
          </View>
          <Text style={styles.title}>{release.title}</Text>
          <Text style={styles.summary} numberOfLines={2}>
            {release.summary}
          </Text>
          <View style={styles.linkRow}>
            <Text style={styles.linkText}>Read more</Text>
            <Ionicons name="chevron-forward" size={14} color={paper.navy} />
          </View>
        </Pressable>

        <Pressable
          onPress={onDismiss}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Dismiss update notice"
          style={({ pressed }) => [styles.dismissButton, pressed && styles.pressed]}>
          <Ionicons name="close" size={15} color={paper.text.tertiary} />
        </Pressable>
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
      flexDirection: 'row',
      alignItems: 'flex-start',
      backgroundColor: paper.surface,
      borderWidth: 1,
      borderColor: paper.accentBorder,
      borderRadius: theme.radius.xl,
      paddingVertical: 14,
      paddingLeft: 16,
      paddingRight: 10,
      gap: 8,
    },
    main: {
      flex: 1,
      gap: 4,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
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
    linkRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 2,
      marginTop: 4,
    },
    linkText: {
      fontSize: 13.5,
      fontWeight: theme.font.weights.semibold,
      color: paper.navy,
    },
    dismissButton: {
      width: 28,
      height: 28,
      borderRadius: theme.radius.full,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pressed: {
      opacity: 0.72,
    },
  });
