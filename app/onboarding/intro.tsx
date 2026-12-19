import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { OnboardingSecondaryAction, OnboardingStep } from '@/components/onboarding/OnboardingStep';
import { QuickActionButton } from '@/components/ui/Buttons';
import { theme, type PaperPalette } from '@/constants/theme';
import { useTrackOnboardingStep } from '@/hooks/useTrackOnboardingStep';
import { trackWalkthroughChoice } from '@/lib/analytics/events';
import { hasMeaningfulRelationshipDetails } from '@/lib/database/today';
import { completeOnboarding } from '@/lib/onboarding';
import { startWalkthrough } from '@/lib/storage';
import { useTheme, useThemedStyles } from '@/lib/theme-pack/useTheme';
import { WALKTHROUGH_COPY } from '@/lib/walkthrough/copy';

const RHYTHM_ROWS = [
  {
    key: 'birthdays',
    dotColorKey: 'reminder',
    title: 'Birthdays',
    subtitle: 'Show on the day, never early clutter.',
  },
  {
    key: 'followups',
    dotColorKey: 'navy',
    title: 'Follow-ups',
    subtitle: 'Appear on the exact date you choose.',
  },
  {
    key: 'checkins',
    dotColorKey: 'sage',
    title: 'Check-ins',
    subtitle: 'After 3 months apart, changeable anytime.',
  },
] as const;

function QuietTodayPreviewCard() {
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardHeaderLabel}>Today · Quiet until needed</Text>
      </View>

      {RHYTHM_ROWS.map((row, index) => (
        <View
          key={row.key}
          style={[styles.rhythmRow, index < RHYTHM_ROWS.length - 1 && styles.rhythmRowDivider]}>
          <View style={[styles.dot, { backgroundColor: paper[row.dotColorKey] }]} />
          <View style={styles.rhythmText}>
            <Text style={styles.rhythmTitle}>{row.title}</Text>
            <Text style={styles.rhythmSub}>{row.subtitle}</Text>
          </View>
        </View>
      ))}

      <View style={styles.strip}>
        <Ionicons name="people-outline" size={14} color={paper.navy} />
        <Text style={styles.stripText}>Your contacts are already in People.</Text>
      </View>
    </View>
  );
}

export default function IntroOnboardingScreen() {
  useTrackOnboardingStep('intro');

  async function handleChoice(choice: 'people' | 'home') {
    trackWalkthroughChoice(choice);
    const hasDetails = await hasMeaningfulRelationshipDetails();
    if (choice === 'people' || !hasDetails) {
      await startWalkthrough();
    }
    await completeOnboarding(choice === 'people' ? '/(tabs)/people' : '/(tabs)');
  }

  return (
    <OnboardingStep
      step={3}
      eyebrow="One quiet place"
      headline={WALKTHROUGH_COPY.introHeadline}
      onSkip={() => {
        void completeOnboarding('/(tabs)');
      }}
      preview={<QuietTodayPreviewCard />}
      actions={
        <>
          <QuickActionButton
            label="Pick one person"
            onPress={() => {
              void handleChoice('people');
            }}
          />
          <OnboardingSecondaryAction
            label="I'll look around"
            onPress={() => {
              void handleChoice('home');
            }}
          />
        </>
      }
    />
  );
}

const createStyles = (paper: PaperPalette) =>
  StyleSheet.create({
    card: {
      backgroundColor: paper.surface,
      borderWidth: 1,
      borderColor: paper.border,
      borderRadius: theme.radius.xl,
      overflow: 'hidden',
      shadowColor: paper.text.primary,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.03,
      shadowRadius: 10,
      elevation: 1,
    },
    cardHeader: {
      backgroundColor: paper.surfaceWarm,
      borderBottomWidth: 1,
      borderBottomColor: paper.hairline,
      paddingVertical: 10,
      paddingHorizontal: 15,
    },
    cardHeaderLabel: {
      fontSize: 10.5,
      fontWeight: theme.font.weights.semibold,
      letterSpacing: 0.95,
      textTransform: 'uppercase',
      color: paper.text.tertiary,
    },
    rhythmRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 11,
      paddingVertical: 12,
      paddingHorizontal: 15,
    },
    rhythmRowDivider: {
      borderBottomWidth: 1,
      borderBottomColor: paper.hairline,
    },
    dot: {
      width: 8,
      height: 8,
      borderRadius: theme.radius.full,
      marginTop: 6,
      flexShrink: 0,
    },
    rhythmText: {
      flex: 1,
    },
    rhythmTitle: {
      fontSize: 14,
      fontWeight: theme.font.weights.semibold,
      lineHeight: 18,
      color: paper.text.primary,
    },
    rhythmSub: {
      fontSize: 12.5,
      lineHeight: 17,
      color: paper.text.secondary,
      marginTop: 1,
    },
    strip: {
      backgroundColor: paper.surfaceWarm,
      borderTopWidth: 1,
      borderTopColor: paper.hairline,
      paddingVertical: 10,
      paddingHorizontal: 15,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    stripText: {
      flex: 1,
      fontSize: 12,
      lineHeight: 16,
      color: paper.text.secondary,
    },
  });
