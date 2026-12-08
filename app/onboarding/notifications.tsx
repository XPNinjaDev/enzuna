import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { QuickActionButton } from '@/components/ui/Buttons';
import { Screen } from '@/components/ui/Screen';
import { theme } from '@/constants/theme';
import { useTrackOnboardingStep } from '@/hooks/useTrackOnboardingStep';
import { completeOnboarding } from '@/lib/onboarding';
import { isExpoGo, requestNotificationPermission } from '@/lib/notifications';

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

export default function NotificationsOnboardingScreen() {
  const inExpoGo = isExpoGo();
  useTrackOnboardingStep('notifications');

  async function finishOnboarding() {
    await completeOnboarding();
  }

  async function handleAllow() {
    await requestNotificationPermission();
    await finishOnboarding();
  }

  return (
    <Screen>
      <View style={styles.topRow}>
        <ProgressDots step={3} />
        <Pressable
          onPress={() => {
            void finishOnboarding();
          }}>
          <Text style={styles.skip}>Skip</Text>
        </Pressable>
      </View>

      <View style={styles.content}>
        <View style={styles.iconTile}>
          <Ionicons name="notifications-outline" size={28} color={theme.colors.accent} />
        </View>
        <Text style={styles.eyebrow}>Notifications</Text>
        <Text style={styles.headline}>Reminders only when something is due.</Text>
        <Text style={styles.body}>
          A birthday on the day, a follow-up on the morning you choose, or a check-in after a while.
        </Text>
      </View>

      <View style={styles.actions}>
        <Text style={styles.hint}>
          {inExpoGo
            ? 'In Expo Go, use the Home tab for reminders. Push notifications need a dev build.'
            : "You're in control. Skip this if you'd rather check on your own."}
        </Text>
        <QuickActionButton
          label={inExpoGo ? 'Continue' : 'Allow notifications'}
          onPress={handleAllow}
        />
        <Pressable
          onPress={() => {
            void finishOnboarding();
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
  hint: {
    textAlign: 'center',
    color: theme.colors.text.tertiary,
    fontSize: theme.font.sizes.meta,
    lineHeight: 18,
  },
  secondaryAction: {
    textAlign: 'center',
    color: theme.colors.text.tertiary,
    fontSize: theme.font.sizes.subhead,
  },
});
