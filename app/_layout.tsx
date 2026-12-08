import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { ActivityIndicator, AppState, StyleSheet, View } from 'react-native';
import 'react-native-reanimated';

import { initSentry, Sentry } from '@/lib/analytics/sentry';
import { AnalyticsProvider } from '@/components/analytics/AnalyticsProvider';
import { DatabaseProvider } from '@/contexts/DatabaseContext';
import { theme } from '@/constants/theme';
import { isExpoGo } from '@/lib/notifications/core';
import {
  configureNotificationHandler,
  rescheduleAllNotifications,
} from '@/lib/notifications';
import { clearCompletionDestination, pendingCompletionDestination } from '@/lib/onboarding';
import { isOnboardingComplete } from '@/lib/storage';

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

function RootLayout() {
  const [bootstrapped, setBootstrapped] = useState(false);
  const router = useRouter();
  const segments = useSegments();

  useEffect(() => {
    async function bootstrap() {
      setBootstrapped(true);
      await SplashScreen.hideAsync();
    }

    bootstrap().catch(console.error);
  }, []);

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
    if (!bootstrapped) return;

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
  }, [bootstrapped, router, segments]);

  return (
    <AnalyticsProvider>
      {!bootstrapped ? (
        <View style={styles.loader}>
          <ActivityIndicator color={theme.colors.accent} />
        </View>
      ) : (
        <DatabaseProvider>
          <NotificationResponseRedirect />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.colors.background } }}>
            <Stack.Screen name="onboarding" />
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="list" options={{ headerShown: false }} />
            <Stack.Screen
              name="person/[id]"
              options={{
                headerShown: true,
                headerTitle: '',
                headerBackTitle: 'People',
                headerTintColor: theme.colors.accent,
                headerStyle: { backgroundColor: theme.colors.background },
                headerShadowVisible: false,
              }}
            />
            <Stack.Screen
              name="person/recurrence"
              options={{
                headerShown: true,
                headerTitle: 'Custom recurrence',
                headerBackTitle: 'Back',
                headerTintColor: theme.colors.accent,
                headerStyle: { backgroundColor: theme.colors.background },
                headerShadowVisible: false,
              }}
            />
            <Stack.Screen
              name="person/notes"
              options={{
                headerShown: true,
                headerTitle: 'Notes',
                headerBackTitle: 'Back',
                headerTintColor: theme.colors.accent,
                headerStyle: { backgroundColor: theme.colors.background },
                headerShadowVisible: false,
              }}
            />
            <Stack.Screen
              name="feedback"
              options={{
                headerShown: true,
                headerTitle: 'Send feedback',
                headerBackTitle: 'Settings',
                headerTintColor: theme.colors.accent,
                headerStyle: { backgroundColor: theme.colors.background },
                headerShadowVisible: false,
              }}
            />
          </Stack>
        </DatabaseProvider>
      )}
    </AnalyticsProvider>
  );
}

export default Sentry.wrap(RootLayout);

const styles = StyleSheet.create({
  loader: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.background,
  },
});
