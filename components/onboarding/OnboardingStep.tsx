import { Ionicons } from '@expo/vector-icons';
import { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/ui/Screen';
import { theme, type PaperPalette, type PaperTextStyles } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/lib/theme-pack/useTheme';

const TOTAL_STEPS = 4;

type ProgressDotsProps = {
  step: number;
  total?: number;
};

export function ProgressDots({ step, total = TOTAL_STEPS }: ProgressDotsProps) {
  const styles = useThemedStyles(createStyles);
  return (
    <View
      style={styles.bars}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 1, max: total, now: step + 1 }}>
      {Array.from({ length: total }, (_, index) => (
        <View
          key={index}
          style={[styles.bar, index === step ? styles.barActive : styles.barInactive]}
        />
      ))}
    </View>
  );
}

type OnboardingSecondaryActionProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: 'muted' | 'accent';
};

export function OnboardingSecondaryAction({
  label,
  onPress,
  disabled,
  variant = 'muted',
}: OnboardingSecondaryActionProps) {
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.secondaryButton,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}>
      <Text
        style={[
          styles.secondaryLabel,
          variant === 'accent' && styles.secondaryLabelAccent,
        ]}>
        {label}
      </Text>
    </Pressable>
  );
}

type OnboardingStepProps = {
  step: number;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  headerVisual?: ReactNode;
  eyebrow: string;
  headline: string;
  body?: string;
  onSkip: () => void;
  hint?: string;
  preview?: ReactNode;
  children?: ReactNode;
  actions: ReactNode;
};

export function OnboardingStep({
  step,
  icon,
  headerVisual,
  eyebrow,
  headline,
  body,
  onSkip,
  hint,
  preview,
  children,
  actions,
}: OnboardingStepProps) {
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);
  const visual = headerVisual ? (
    <View style={styles.headerVisualWrap}>{headerVisual}</View>
  ) : icon ? (
    <View style={styles.iconTile}>
      <Ionicons name={icon} size={26} color={paper.navy} />
    </View>
  ) : null;

  return (
    <Screen>
      <View style={styles.topRow}>
        <ProgressDots step={step} />
        <Pressable
          onPress={onSkip}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Skip"
          style={({ pressed }) => [pressed && styles.pressed]}>
          <Text style={styles.skip}>Skip</Text>
        </Pressable>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          visual ? styles.contentWithVisual : null,
        ]}
        bounces={false}
        showsVerticalScrollIndicator={false}>
        {visual}
        <Text style={styles.eyebrow}>{eyebrow}</Text>
        <Text style={styles.headline}>{headline}</Text>
        {body ? <Text style={styles.body}>{body}</Text> : null}
        {preview ? (
          <View style={[styles.previewWrap, !body && styles.previewWrapTight]}>
            {preview}
          </View>
        ) : null}
        {children}
      </ScrollView>

      <View style={styles.actions}>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
        {actions}
      </View>
    </Screen>
  );
}

const createStyles = (paper: PaperPalette, paperText: PaperTextStyles) =>
  StyleSheet.create({
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: theme.spacing[6],
      paddingTop: theme.spacing[3],
    },
    bars: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    bar: {
      height: 3.5,
      borderRadius: theme.radius.full,
    },
    barActive: {
      width: 30,
      backgroundColor: paper.navy,
    },
    barInactive: {
      width: 14,
      backgroundColor: paper.switchTrackOff,
    },
    skip: {
      color: paper.text.tertiary,
      fontSize: 14,
      fontWeight: theme.font.weights.medium,
    },
    scroll: {
      flex: 1,
    },
    content: {
      flexGrow: 1,
      paddingHorizontal: theme.spacing[6],
      paddingTop: 32,
      paddingBottom: theme.spacing[4],
    },
    contentWithVisual: {
      paddingTop: 26,
    },
    headerVisualWrap: {
      marginBottom: 24,
    },
    iconTile: {
      width: 64,
      height: 64,
      borderRadius: theme.radius.xl,
      backgroundColor: paper.accentSoft,
      borderWidth: 1,
      borderColor: paper.accentBorder,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 24,
    },
    eyebrow: {
      ...paperText.eyebrow,
      marginBottom: 8,
    },
    headline: {
      fontFamily: theme.font.serifSemibold,
      fontSize: 29,
      lineHeight: 35,
      letterSpacing: -0.5,
      color: paper.text.primary,
    },
    body: {
      fontSize: 15,
      lineHeight: 23,
      color: paper.text.secondary,
      marginTop: 12,
    },
    previewWrap: {
      marginTop: 24,
    },
    previewWrapTight: {
      marginTop: 22,
    },
    actions: {
      paddingHorizontal: theme.spacing[6],
      paddingTop: theme.spacing[2],
      paddingBottom: theme.spacing[6],
      gap: 10,
    },
    hint: {
      textAlign: 'center',
      color: paper.text.tertiary,
      fontSize: 12.5,
      lineHeight: 18,
      marginBottom: 2,
    },
    secondaryButton: {
      minHeight: 34,
      alignItems: 'center',
      justifyContent: 'center',
    },
    secondaryLabel: {
      textAlign: 'center',
      color: paper.text.secondary,
      fontSize: 14.5,
      fontWeight: theme.font.weights.medium,
    },
    secondaryLabelAccent: {
      color: paper.navy,
    },
    pressed: {
      opacity: 0.65,
    },
    disabled: {
      opacity: 0.45,
    },
  });
