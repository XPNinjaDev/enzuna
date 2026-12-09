import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { OnboardingSecondaryAction, OnboardingStep } from '@/components/onboarding/OnboardingStep';
import { QuickActionButton } from '@/components/ui/Buttons';
import { theme } from '@/constants/theme';
import { useTrackOnboardingStep } from '@/hooks/useTrackOnboardingStep';
import { trackWalkthroughChoice } from '@/lib/analytics/events';
import { hasMeaningfulRelationshipDetails } from '@/lib/database/today';
import { completeOnboarding } from '@/lib/onboarding';
import { startWalkthrough } from '@/lib/storage';
import { WALKTHROUGH_COPY } from '@/lib/walkthrough/copy';

const RHYTHM_ROWS = [
  {
    key: 'birthdays',
    dotColor: theme.paper.reminder,
    title: 'Birthdays',
    subtitle: 'Show on the day, never early clutter.',
  },
  {
    key: 'followups',
    dotColor: theme.paper.navy,
    title: 'Follow-ups',
    subtitle: 'Appear on the exact date you choose.',
  },
  {
    key: 'checkins',
    dotColor: theme.paper.sage,
    title: 'Check-ins',
    subtitle: 'After 3 months apart, changeable anytime.',
  },
] as const;

function QuietTodayPreviewCard() {
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardHeaderLabel}>Today · Quiet until needed</Text>
      </View>

      {RHYTHM_ROWS.map((row, index) => (
        <View
          key={row.key}
          style={[styles.rhythmRow, index < RHYTHM_ROWS.length - 1 && styles.rhythmRowDivider]}>
          <View style={[styles.dot, { backgroundColor: row.dotColor }]} />
          <View style={styles.rhythmText}>
            <Text style={styles.rhythmTitle}>{row.title}</Text>
            <Text style={styles.rhythmSub}>{row.subtitle}</Text>
          </View>
        </View>
      ))}

      <View style={styles.strip}>
        <Ionicons name="people-outline" size={14} color={theme.paper.navy} />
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

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.paper.surface,
    borderWidth: 1,
    borderColor: theme.paper.border,
    borderRadius: theme.radius.xl,
    overflow: 'hidden',
    shadowColor: theme.paper.text.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 10,
    elevation: 1,
  },
  cardHeader: {
    backgroundColor: theme.paper.surfaceWarm,
    borderBottomWidth: 1,
    borderBottomColor: theme.paper.hairline,
    paddingVertical: 10,
    paddingHorizontal: 15,
  },
  cardHeaderLabel: {
    fontSize: 10.5,
    fontWeight: theme.font.weights.semibold,
    letterSpacing: 0.95,
    textTransform: 'uppercase',
    color: theme.paper.text.tertiary,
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
    borderBottomColor: theme.paper.hairline,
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
    color: theme.paper.text.primary,
  },
  rhythmSub: {
    fontSize: 12.5,
    lineHeight: 17,
    color: theme.paper.text.secondary,
    marginTop: 1,
  },
  strip: {
    backgroundColor: theme.paper.surfaceWarm,
    borderTopWidth: 1,
    borderTopColor: theme.paper.hairline,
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
    color: theme.paper.text.secondary,
  },
});
