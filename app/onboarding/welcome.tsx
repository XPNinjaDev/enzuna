import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { QuickActionButton } from '@/components/ui/Buttons';
import { Screen } from '@/components/ui/Screen';
import { theme } from '@/constants/theme';
import { useTrackOnboardingStep } from '@/hooks/useTrackOnboardingStep';
import { runImportFlow } from '@/lib/backup/flow';
import { stageOnboardingDestination } from '@/lib/onboarding';

function ProgressDots({ step }: { step: number }) {
  return (
    <View style={styles.dots}>
      {[0, 1, 2, 3].map((index) => (
        <View
          key={index}
          style={[styles.dot, index === step ? styles.dotActive : styles.dotInactive]}
        />
      ))}
    </View>
  );
}

export default function WelcomeOnboardingScreen() {
  const router = useRouter();
  const [restoreBusy, setRestoreBusy] = useState(false);
  useTrackOnboardingStep('welcome');

  async function handleRestoreFromBackup() {
    if (restoreBusy) return;
    setRestoreBusy(true);
    try {
      const restored = await runImportFlow();
      if (restored) {
        router.push('/onboarding/contacts');
      }
    } finally {
      setRestoreBusy(false);
    }
  }

  return (
    <Screen>
      <View style={styles.topRow}>
        <ProgressDots step={0} />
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
          <Ionicons name="book-outline" size={28} color={theme.colors.accent} />
        </View>
        <Text style={styles.eyebrow}>Welcome</Text>
        <Text style={styles.headline}>Remember what matters about people you care about.</Text>
        <Text style={styles.body}>
          A quiet, private notebook for the friends you don't see often. Notes, life details, and
          gentle reminders, nothing more.
        </Text>
      </View>

      <View style={styles.actions}>
        <QuickActionButton label="Continue" onPress={() => router.push('/onboarding/contacts')} />
        <Pressable onPress={handleRestoreFromBackup} disabled={restoreBusy}>
          <Text style={[styles.secondaryAction, restoreBusy && styles.secondaryActionDisabled]}>
            Restore from backup
          </Text>
        </Pressable>
        <Pressable
          onPress={() => {
            void stageOnboardingDestination('/(tabs)').then(() =>
              router.push('/onboarding/notifications'),
            );
          }}>
          <Text style={styles.secondaryAction}>Not now</Text>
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
  secondaryActionDisabled: {
    opacity: 0.5,
  },
});
