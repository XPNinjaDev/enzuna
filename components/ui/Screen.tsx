import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type TextProps, type ViewProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { theme, type PaperPalette, type PaperTextStyles } from '@/constants/theme';
import { useThemedStyles } from '@/lib/theme-pack/useTheme';

type ScreenProps = ViewProps & {
  children: ReactNode;
  edges?: ('top' | 'bottom' | 'left' | 'right')[];
};

export function Screen({ children, style, edges = ['top', 'bottom'], ...props }: ScreenProps) {
  const styles = useThemedStyles(createStyles);

  return (
    <SafeAreaView edges={edges} style={[styles.screen, style]} {...props}>
      {children}
    </SafeAreaView>
  );
}

export function ScreenHeader({
  title,
  subtitle,
  description,
  right,
  decoration,
  compact,
}: {
  title: string;
  subtitle?: string;
  description?: string;
  right?: ReactNode;
  decoration?: ReactNode;
  compact?: boolean;
}) {
  const styles = useThemedStyles(createStyles);

  return (
    <View style={[styles.header, compact && styles.headerCompact]}>
      {decoration ? <View style={styles.decorationSlot}>{decoration}</View> : null}
      {subtitle ? <Text style={styles.eyebrow}>{subtitle}</Text> : null}
      <View style={styles.titleRow}>
        <Text style={styles.title}>{title}</Text>
        {right ? <View style={styles.rightSlot}>{right}</View> : null}
      </View>
      {description ? <Text style={styles.description}>{description}</Text> : null}
    </View>
  );
}

export function Card({ children, style, ...props }: ViewProps) {
  const styles = useThemedStyles(createStyles);

  return (
    <View style={[styles.card, style]} {...props}>
      {children}
    </View>
  );
}

export function PlaceholderText({ children, style, ...props }: TextProps) {
  const styles = useThemedStyles(createStyles);

  return (
    <Text style={[styles.placeholder, style]} {...props}>
      {children}
    </Text>
  );
}

const createStyles = (paper: PaperPalette, paperText: PaperTextStyles) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: paper.background,
    },
    header: {
      paddingHorizontal: theme.spacing[6],
      paddingTop: theme.spacing[2],
      paddingBottom: theme.spacing[4],
    },
    headerCompact: {
      paddingBottom: theme.spacing[3],
    },
    decorationSlot: {
      marginBottom: theme.spacing[2],
    },
    eyebrow: {
      ...paperText.eyebrow,
      marginBottom: 4,
    },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'space-between',
      gap: theme.spacing[3],
    },
    title: {
      ...paperText.screenTitle,
      flexShrink: 1,
    },
    rightSlot: {
      flexShrink: 0,
    },
    description: {
      fontSize: 14,
      color: paper.text.secondary,
      marginTop: 6,
      lineHeight: 20,
    },
    card: {
      backgroundColor: paper.surface,
      borderRadius: theme.radius.xl,
      borderWidth: 1,
      borderColor: paper.border,
      padding: theme.spacing[4],
      marginHorizontal: theme.spacing[5],
      marginBottom: theme.spacing[3],
    },
    placeholder: {
      fontSize: 14.5,
      color: paper.text.secondary,
      lineHeight: 22,
    },
  });
