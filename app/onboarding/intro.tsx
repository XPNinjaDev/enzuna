import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { QuickActionButton } from '@/components/ui/Buttons';
import { Screen } from '@/components/ui/Screen';
import { theme } from '@/constants/theme';
import { useTrackOnboardingStep } from '@/hooks/useTrackOnboardingStep';
import { trackWalkthroughChoice } from '@/lib/analytics/events';
import { hasMeaningfulRelationshipDetails } from '@/lib/database/today';
import { stageOnboardingDestination } from '@/lib/onboarding';
import { startWalkthrough } from '@/lib/storage';
import { WALKTHROUGH_COPY } from '@/lib/walkthrough/copy';

function ProgressDots() {
  return (
    <View style={styles.dots}>
      {[0, 1, 2, 3].map((index) => (
        <View
          key={index}
          style={[styles.dot, index === 2 ? styles.dotActive : styles.dotInactive]}
        />
      ))}
    </View>
  );
}

export default function IntroOnboardingScreen() {
  const router = useRouter();
  useTrackOnboardingStep('intro');

  async function handleChoice(choice: 'people' | 'home') {
    trackWalkthroughChoice(choice);
    const hasDetails = await hasMeaningfulRelationshipDetails();
    if (choice === 'people' || !hasDetails) {
      await startWalkthrough();
    }
    await stageOnboardingDestination(choice === 'people' ? '/(tabs)/people' : '/(tabs)');
    router.push('/onboarding/notifications');
  }

  return (
    <Screen>
      <View style={styles.topRow}>
        <ProgressDots />
        <Pressable
          onPress={() => {
            void stageOnboardingDestination('/(tabs)').then(() =>
              router.push('/onboarding/notifications'),
            );
          }}>
          <Text style={styles.skip}>Skip</Text>
        </Pressable>
      </View>

      <View style={styles.content}>
        <View style={styles.iconTile}>
          <Ionicons name="calendar-outline" size={28} color={theme.colors.accent} />
        </View>
        <Text style={styles.eyebrow}>One quiet place</Text>
        <Text style={styles.headline}>{WALKTHROUGH_COPY.introHeadline}</Text>
        <Text style={styles.body}>{WALKTHROUGH_COPY.introBody}</Text>
        <View style={styles.callout}>
          <Text style={styles.calloutText}>Your contacts are already in People.</Text>
        </View>
      </View>

      <View style={styles.actions}>
        <QuickActionButton label="Pick one person" onPress={() => handleChoice('people')} />
        <Pressable onPress={() => handleChoice('home')}>
          <Text style={styles.secondaryAction}>I'll look around</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing[5],
    paddingTop: theme.spacing[2],
  },
  dots: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing[2],
  },
  dot: {
    height: 6,
    borderRadius: theme.radius.full,
  },
  dotActive: {
    width: 24,
    backgroundColor: theme.colors.accent,
  },
  dotInactive: {
    width: 6,
    backgroundColor: theme.colors.border,
  },
  skip: {
    color: theme.colors.text.tertiary,
    fontSize: theme.font.sizes.subhead,
  },
  content: {
    flex: 1,
    paddingHorizontal: theme.spacing[5],
    paddingTop: theme.spacing[8],
    gap: theme.spacing[3],
  },
  iconTile: {
    width: 72,
    height: 72,
    borderRadius: theme.radius.xl,
    backgroundColor: theme.colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing[2],
  },
  eyebrow: {
    fontSize: theme.font.sizes.caption,
    fontWeight: theme.font.weights.medium,
    color: theme.colors.text.tertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  headline: {
    fontSize: theme.font.sizes.display,
    fontWeight: theme.font.weights.semibold,
    color: theme.colors.text.primary,
    lineHeight: 34,
  },
  body: {
    fontSize: theme.font.sizes.body,
    color: theme.colors.text.secondary,
    lineHeight: 24,
  },
  callout: {
    marginTop: theme.spacing[1],
    padding: theme.spacing[3],
    borderRadius: theme.radius.lg,
    backgroundColor: theme.colors.accentSoft,
  },
  calloutText: {
    fontSize: theme.font.sizes.subhead,
    color: theme.colors.text.secondary,
  },
  actions: {
    paddingHorizontal: theme.spacing[5],
    paddingBottom: theme.spacing[6],
    gap: theme.spacing[3],
  },
  secondaryAction: {
    textAlign: 'center',
    color: theme.colors.text.tertiary,
    fontSize: theme.font.sizes.subhead,
  },
});
