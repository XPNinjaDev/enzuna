import * as Contacts from 'expo-contacts';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { QuickActionButton } from '@/components/ui/Buttons';
import { Screen } from '@/components/ui/Screen';
import { theme } from '@/constants/theme';
import {
  trackContactsPermissionDenied,
  trackContactsPermissionGranted,
} from '@/lib/analytics/events';
import { useTrackOnboardingStep } from '@/hooks/useTrackOnboardingStep';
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

export default function ContactsOnboardingScreen() {
  const router = useRouter();
  useTrackOnboardingStep('contacts');

  async function handleAllow() {
    const { status } = await Contacts.requestPermissionsAsync();
    if (status === 'granted') {
      trackContactsPermissionGranted();
    } else {
      trackContactsPermissionDenied();
    }
    if (status !== 'granted') {
      Alert.alert(
        'Contacts access',
        'You can enable contacts later in Settings. You can still use the app without syncing.',
      );
    }
    router.push('/onboarding/intro');
  }

  return (
    <Screen>
      <View style={styles.topRow}>
        <ProgressDots step={1} />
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
          <Ionicons name="person-circle-outline" size={28} color={theme.colors.accent} />
        </View>
        <Text style={styles.eyebrow}>Contacts</Text>
        <Text style={styles.headline}>Stays on your phone.</Text>
        <Text style={styles.body}>
          We'll read your contacts so you can pick the people who matter most. Your contact notebook
          stays on this device.
        </Text>
      </View>

      <View style={styles.actions}>
        <Text style={styles.hint}>You can change this any time in Settings.</Text>
        <QuickActionButton label="Allow contacts" onPress={handleAllow} />
        <Pressable onPress={() => router.push('/onboarding/intro')}>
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
  },
  secondaryAction: {
    textAlign: 'center',
    color: theme.colors.text.tertiary,
    fontSize: theme.font.sizes.subhead,
  },
});
