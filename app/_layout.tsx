import { useFonts } from 'expo-font';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, AppState, StyleSheet, View } from 'react-native';
import 'react-native-reanimated';

import { AnalyticsProvider } from '@/components/analytics/AnalyticsProvider';
import type { PaperPalette } from '@/constants/theme';
import { DatabaseProvider } from '@/contexts/DatabaseContext';
import { initSentry, Sentry } from '@/lib/analytics/sentry';
import {
  configureNotificationHandler,
  rescheduleAllNotifications,
} from '@/lib/notifications';
import { isExpoGo } from '@/lib/notifications/core';
import { clearCompletionDestination, pendingCompletionDestination } from '@/lib/onboarding';
import { isOnboardingComplete } from '@/lib/storage';
import { ThemeProvider, useTheme, useThemedStyles } from '@/lib/theme-pack/useTheme';
import { WhatsNewProvider } from '@/lib/whats-new/useWhatsNew';

export { ErrorBoundary } from 'expo-router';

type NotificationResponseHandlerComponent =
  typeof import('@/lib/notifications/notification-response-handler').NotificationResponseHandler;

let notificationResponseHandler: NotificationResponseHandlerComponent | null = null;

function NotificationResponseRedirect() {
  if (isExpoGo()) return null;
  if (!notificationResponseHandler) {
    notificationResponseHandler = (
      require('@/lib/notifications/notification-response-handler') as typeof import('@/lib/notifications/notification-response-handler')
    ).NotificationResponseHandler;
  }
  const Handler = notificationResponseHandler;
  return <Handler />;
}

initSentry();

SplashScreen.preventAutoHideAsync();

function RootLayoutContent() {
  const { paper, statusBar } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [fontsLoaded, fontError] = useFonts({
    SourceSerif4: require('@/assets/fonts/SourceSerif4-Regular.ttf'),
    'SourceSerif4-Semibold': require('@/assets/fonts/SourceSerif4-Semibold.ttf'),
  });
  const [bootstrapped, setBootstrapped] = useState(false);
  const router = useRouter();
  const segments = useSegments();

  const ready = bootstrapped && (fontsLoaded || Boolean(fontError));

  useEffect(() => {
    setBootstrapped(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    SplashScreen.hideAsync().catch(console.error);
  }, [ready]);

  useEffect(() => {
    configureNotificationHandler().catch(console.error);
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        rescheduleAllNotifications().catch(console.error);
      }
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!ready) return;

    async function syncOnboardingRoute() {
      const done = await isOnboardingComplete();
      const inOnboarding = segments[0] === 'onboarding';

      if (!done && !inOnboarding) {
        router.replace('/onboarding/welcome');
        return;
      }

      if (!inOnboarding) {
        clearCompletionDestination();
      } else if (done) {
        router.replace(pendingCompletionDestination() ?? '/(tabs)');
      }
    }

    syncOnboardingRoute().catch(console.error);
  }, [ready, router, segments]);

  const headerOptions = {
    headerShown: true,
    headerTintColor: paper.navy,
    headerStyle: { backgroundColor: paper.background },
    headerShadowVisible: false,
  };

  return (
    <AnalyticsProvider>
      <StatusBar style={statusBar} />
      {!ready ? (
        <View style={styles.loader}>
          <ActivityIndicator color={paper.navy} />
        </View>
      ) : (
        <DatabaseProvider>
          <WhatsNewProvider>
            <NotificationResponseRedirect />
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: paper.background },
              }}>
              <Stack.Screen name="onboarding" options={{ animation: 'none' }} />
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="list" options={{ headerShown: false }} />
              <Stack.Screen
                name="person/[id]"
                options={{
                  ...headerOptions,
                  headerTitle: '',
                  headerBackTitle: 'People',
                }}
              />
              <Stack.Screen
                name="person/recurrence"
                options={{
                  ...headerOptions,
                  headerTitle: 'Custom recurrence',
                  headerBackTitle: 'Back',
                }}
              />
              <Stack.Screen
                name="person/notes"
                options={{
                  ...headerOptions,
                  headerTitle: 'Notes',
                  headerBackTitle: 'Back',
                }}
              />
              <Stack.Screen
                name="whats-new"
                options={{
                  ...headerOptions,
                  headerTitle: "What's new",
                  headerBackTitle: 'Back',
                }}
              />
              <Stack.Screen
                name="feedback"
                options={{
                  ...headerOptions,
                  headerTitle: 'Send feedback',
                  headerBackTitle: 'Back',
                }}
              />
            </Stack>
          </WhatsNewProvider>
        </DatabaseProvider>
      )}
    </AnalyticsProvider>
  );
}

function RootLayout() {
  return (
    <ThemeProvider>
      <RootLayoutContent />
    </ThemeProvider>
  );
}

export default Sentry.wrap(RootLayout);

const createStyles = (paper: PaperPalette) =>
  StyleSheet.create({
    loader: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: paper.background,
    },
  });
