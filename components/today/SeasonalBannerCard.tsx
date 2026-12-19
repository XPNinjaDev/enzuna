import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { theme, type PaperPalette, type PaperTextStyles } from '@/constants/theme';
import type { ThemePackBanner } from '@/lib/theme-pack/types';
import { useTheme, useThemedStyles } from '@/lib/theme-pack/useTheme';

export function SeasonalBannerCard({
  banner,
  onDismiss,
}: {
  banner: ThemePackBanner;
  onDismiss: () => void;
}) {
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [banner.imageUrl]);

  const showImage = Boolean(banner.imageUrl && !imageFailed);

  return (
    <View style={styles.wrap}>
      <View style={styles.card}>
        {showImage ? (
          <Image
            source={{ uri: banner.imageUrl }}
            onError={() => setImageFailed(true)}
            style={styles.bannerImage}
            resizeMode="cover"
            accessibilityIgnoresInvertColors
          />
        ) : null}

        <View style={styles.bodyRow}>
          <View style={styles.main}>
            {banner.eyebrow ? (
              <View style={styles.eyebrowRow}>
                <Ionicons name="sparkles-outline" size={12} color={paper.navy} />
                <Text style={styles.eyebrow}>{banner.eyebrow}</Text>
              </View>
            ) : null}
            <Text style={styles.title}>{banner.title}</Text>
            {banner.body ? <Text style={styles.body}>{banner.body}</Text> : null}
          </View>

          <Pressable
            onPress={onDismiss}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Dismiss seasonal banner"
            style={({ pressed }) => [styles.dismissButton, pressed && styles.pressed]}>
            <Ionicons name="close" size={15} color={paper.text.tertiary} />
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
      marginBottom: theme.spacing[4],
    },
    card: {
      backgroundColor: paper.surfaceWarm,
      borderWidth: 1,
      borderColor: paper.accentBorder,
      borderRadius: theme.radius.xl,
      overflow: 'hidden',
    },
    bannerImage: {
      width: '100%',
      height: 96,
      backgroundColor: paper.accentSoft,
    },
    bodyRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      paddingVertical: 14,
      paddingLeft: 16,
      paddingRight: 10,
      gap: 6,
    },
    main: {
      flex: 1,
      minWidth: 0,
      gap: 4,
    },
    eyebrowRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      marginBottom: 2,
    },
    eyebrow: {
      ...paperText.eyebrow,
      color: paper.navy,
      fontSize: 10.5,
      letterSpacing: 0.9,
    },
    title: {
      fontFamily: theme.font.serifSemibold,
      fontSize: 17,
      lineHeight: 22,
      letterSpacing: -0.2,
      color: paper.text.primary,
    },
    body: {
      fontSize: 13.5,
      lineHeight: 19,
      color: paper.text.secondary,
    },
    dismissButton: {
      width: 30,
      height: 30,
      borderRadius: theme.radius.full,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },
    pressed: {
      opacity: 0.72,
    },
  });
