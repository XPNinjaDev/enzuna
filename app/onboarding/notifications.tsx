import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { OnboardingSecondaryAction, OnboardingStep } from '@/components/onboarding/OnboardingStep';
import { QuickActionButton } from '@/components/ui/Buttons';
import { theme, type PaperPalette } from '@/constants/theme';
import { useTrackOnboardingStep } from '@/hooks/useTrackOnboardingStep';
import { isExpoGo, requestNotificationPermission } from '@/lib/notifications';
import { useThemedStyles } from '@/lib/theme-pack/useTheme';

function NotificationsPreviewStack() {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.stack} accessible={false} importantForAccessibility="no-hide-descendants">
      <View style={[styles.card, styles.cardSand]}>
        <View style={styles.cardHeader}>
          <Text style={[styles.tag, styles.tagSand]}>Birthday</Text>
          <Text style={styles.time}>9:00 AM</Text>
        </View>
        <Text style={styles.cardTitle}>Maya Lin&apos;s birthday today</Text>
        <Text style={styles.cardBody}>A small note. Reach out when you have a moment.</Text>
      </View>

      <View style={[styles.card, styles.cardPaper]}>
        <View style={styles.cardHeader}>
          <Text style={[styles.tag, styles.tagNavy]}>Follow-up</Text>
          <Text style={styles.time}>9:00 AM</Text>
        </View>
        <Text style={styles.cardTitle}>Check in with Alex</Text>
        <Text style={styles.cardBody}>Ask how the move to Lisbon went.</Text>
      </View>
    </View>
  );
}

export default function NotificationsOnboardingScreen() {
  const router = useRouter();
  const inExpoGo = isExpoGo();
  useTrackOnboardingStep('notifications');

  function goToIntro() {
    router.push('/onboarding/intro');
  }

  async function handleAllow() {
    await requestNotificationPermission();
    goToIntro();
  }

  return (
    <OnboardingStep
      step={2}
      eyebrow="Notifications"
      headline="Reminders only when something is due."
      body="A birthday on the day, a follow-up on the morning you choose, or a check-in after a while."
      hint={
        inExpoGo
          ? 'In Expo Go, use the Home tab for reminders. Push notifications need a dev build.'
          : "You're in control. Skip this if you'd rather check on your own."
      }
      onSkip={goToIntro}
      preview={<NotificationsPreviewStack />}
      actions={
        <>
          <QuickActionButton
            label={inExpoGo ? 'Continue' : 'Allow notifications'}
            onPress={() => {
              void handleAllow();
            }}
          />
          <OnboardingSecondaryAction label="Not now" onPress={goToIntro} />
        </>
      }
    />
  );
}

const createStyles = (paper: PaperPalette) =>
  StyleSheet.create({
    stack: {
      gap: 11,
    },
    card: {
      borderRadius: 16,
      borderWidth: 1,
      paddingVertical: 13,
      paddingHorizontal: 15,
      gap: 5,
    },
    cardSand: {
      backgroundColor: paper.sand,
      borderColor: paper.sandBorder,
    },
    cardPaper: {
      backgroundColor: paper.surface,
      borderColor: paper.border,
      shadowColor: paper.text.primary,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.03,
      shadowRadius: 10,
      elevation: 1,
    },
    cardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    tag: {
      fontSize: 10.5,
      fontWeight: theme.font.weights.semibold,
      letterSpacing: 0.9,
      textTransform: 'uppercase',
    },
    tagSand: {
      color: paper.sandFg,
    },
    tagNavy: {
      color: paper.navy,
    },
    time: {
      fontSize: 11.5,
      color: paper.text.tertiary,
    },
    cardTitle: {
      fontFamily: theme.font.serifSemibold,
      fontSize: 16,
      lineHeight: 20,
      color: paper.text.primary,
    },
    cardBody: {
      fontSize: 13,
      lineHeight: 18,
      color: paper.text.secondary,
    },
  });
