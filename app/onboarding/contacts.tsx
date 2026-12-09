import { Ionicons } from '@expo/vector-icons';
import * as Contacts from 'expo-contacts';
import { useRouter } from 'expo-router';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { OnboardingSecondaryAction, OnboardingStep } from '@/components/onboarding/OnboardingStep';
import { Avatar } from '@/components/ui/Avatar';
import { QuickActionButton } from '@/components/ui/Buttons';
import { theme } from '@/constants/theme';
import { useTrackOnboardingStep } from '@/hooks/useTrackOnboardingStep';
import {
  trackContactsPermissionDenied,
  trackContactsPermissionGranted,
} from '@/lib/analytics/events';

function ContactsPreviewCard() {
  return (
    <View style={styles.card} accessible={false} importantForAccessibility="no-hide-descendants">
      <View style={[styles.row, styles.rowDivider]}>
        <Avatar name="Maya Lin" size="sm" />
        <View style={styles.rowText}>
          <Text style={styles.rowName}>Maya Lin</Text>
          <Text style={styles.rowMeta}>Birthday · Oct 14</Text>
        </View>
        <View style={styles.pillSand}>
          <Text style={styles.pillSandText}>Birthday</Text>
        </View>
      </View>

      <View style={styles.row}>
        <Avatar name="Alex Rivera" size="sm" />
        <View style={styles.rowText}>
          <Text style={styles.rowName}>Alex Rivera</Text>
          <Text style={styles.rowMeta}>Last in touch 3 weeks ago</Text>
        </View>
      </View>

      <View style={styles.strip}>
        <Ionicons name="lock-closed-outline" size={13} color={theme.paper.navy} />
        <Text style={styles.stripText}>Read-only · Stays on this device · Never uploaded</Text>
      </View>
    </View>
  );
}

export default function ContactsOnboardingScreen() {
  const router = useRouter();
  useTrackOnboardingStep('contacts');

  function goToNotifications() {
    router.push('/onboarding/notifications');
  }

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
    goToNotifications();
  }

  return (
    <OnboardingStep
      step={1}
      eyebrow="Contacts"
      headline="Stays on your phone."
      body="We'll read your contacts so you can pick the people who matter most. Your contact notebook stays on this device."
      hint="You can change this any time in Settings."
      onSkip={goToNotifications}
      preview={<ContactsPreviewCard />}
      actions={
        <>
          <QuickActionButton
            label="Allow contacts"
            onPress={() => {
              void handleAllow();
            }}
          />
          <OnboardingSecondaryAction label="Not now" onPress={goToNotifications} />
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
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 13,
    paddingHorizontal: 15,
  },
  rowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: theme.paper.hairline,
  },
  rowText: {
    flex: 1,
    minWidth: 0,
  },
  rowName: {
    fontFamily: theme.font.serifSemibold,
    fontSize: 16,
    lineHeight: 20,
    color: theme.paper.text.primary,
  },
  rowMeta: {
    fontSize: 12.5,
    lineHeight: 17,
    color: theme.paper.text.secondary,
    marginTop: 2,
  },
  pillSand: {
    backgroundColor: theme.paper.sand,
    paddingVertical: 3,
    paddingHorizontal: 9,
    borderRadius: theme.radius.full,
  },
  pillSandText: {
    fontSize: 11,
    fontWeight: theme.font.weights.semibold,
    color: theme.paper.sandFg,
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
