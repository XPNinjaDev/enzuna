import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { OnboardingSecondaryAction, OnboardingStep } from '@/components/onboarding/OnboardingStep';
import { QuickActionButton } from '@/components/ui/Buttons';
import { theme, type PaperPalette } from '@/constants/theme';
import { useTrackOnboardingStep } from '@/hooks/useTrackOnboardingStep';
import { runImportFlow } from '@/lib/backup/flow';
import { useTheme, useThemedStyles } from '@/lib/theme-pack/useTheme';

const ENZUNA_ICON = require('@/assets/images/icon.png');

function BrandMark() {
  const { decorations } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [remoteFailed, setRemoteFailed] = useState(false);

  const remoteUri = decorations.welcomeMarkImageUrl;

  useEffect(() => {
    setRemoteFailed(false);
  }, [remoteUri]);

  const useRemote = Boolean(remoteUri && !remoteFailed);

  return (
    <View style={styles.brandMarkShadow}>
      <Image
        source={useRemote ? { uri: remoteUri } : ENZUNA_ICON}
        onError={() => {
          if (useRemote) setRemoteFailed(true);
        }}
        style={styles.brandMark}
        resizeMode="cover"
        accessibilityLabel="Enzuna"
      />
    </View>
  );
}

export default function WelcomeOnboardingScreen() {
  const router = useRouter();
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [restoreBusy, setRestoreBusy] = useState(false);
  useTrackOnboardingStep('welcome');

  function goToContacts() {
    router.push('/onboarding/contacts');
  }

  async function handleRestoreFromBackup() {
    if (restoreBusy) return;
    setRestoreBusy(true);
    try {
      const restored = await runImportFlow();
      if (restored) goToContacts();
    } finally {
      setRestoreBusy(false);
    }
  }

  return (
    <OnboardingStep
      step={0}
      headerVisual={<BrandMark />}
      eyebrow="Welcome to Enzuna"
      headline="Remember what matters about the people you care about."
      body="A quiet, private notebook for the friends you don't see every day. Notes, life details, and gentle reminders, nothing more."
      onSkip={goToContacts}
      preview={
        <View style={styles.featureList}>
          <View style={[styles.featureRow, styles.featureRowDivider]}>
            <Ionicons
              name="lock-closed-outline"
              size={17}
              color={paper.navy}
              style={styles.featureIcon}
            />
            <Text style={styles.featureText}>
              <Text style={styles.featureLead}>Stays on your phone. </Text>
              No account, no cloud sync, no ads.
            </Text>
          </View>
          <View style={styles.featureRow}>
            <Ionicons
              name="time-outline"
              size={17}
              color={paper.navy}
              style={styles.featureIcon}
            />
            <Text style={styles.featureText}>
              <Text style={styles.featureLead}>Gentle nudges only. </Text>
              Birthdays, follow-ups, and check-ins at your pace.
            </Text>
          </View>
        </View>
      }
      actions={
        <>
          <QuickActionButton label="Continue" onPress={goToContacts} />
          <OnboardingSecondaryAction
            label="Restore from backup"
            variant="accent"
            onPress={() => {
              void handleRestoreFromBackup();
            }}
            disabled={restoreBusy}
          />
        </>
      }
    />
  );
}

const createStyles = (paper: PaperPalette) =>
  StyleSheet.create({
    brandMarkShadow: {
      width: 64,
      height: 64,
      borderRadius: theme.radius.xl,
      backgroundColor: paper.brandNavy,
      shadowColor: paper.brandNavy,
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.16,
      shadowRadius: 16,
      elevation: 4,
    },
    brandMark: {
      width: 64,
      height: 64,
      borderRadius: theme.radius.xl,
    },
    featureList: {
      marginTop: 4,
      borderTopWidth: 1,
      borderTopColor: paper.border,
    },
    featureRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 12,
      paddingVertical: 13,
    },
    featureRowDivider: {
      borderBottomWidth: 1,
      borderBottomColor: paper.hairline,
    },
    featureIcon: {
      marginTop: 2,
    },
    featureText: {
      flex: 1,
      fontSize: 13.5,
      lineHeight: 20,
      color: paper.text.secondary,
    },
    featureLead: {
      color: paper.text.primary,
      fontWeight: theme.font.weights.semibold,
    },
  });
