import * as Notifications from 'expo-notifications';
import { useRootNavigationState, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

import { trackReturnNotificationOpened, type ReturnNotificationKind } from '@/lib/analytics/events';
import { startReturnGuide } from '@/lib/notifications/return-guide';
import type { ReturnNotificationPayload } from '@/lib/notifications/scheduler';

function isReturnPayload(data: unknown): data is ReturnNotificationPayload {
  if (!data || typeof data !== 'object') return false;
  const record = data as Record<string, unknown>;
  return record.type === 'return' && typeof record.kind === 'string';
}

/**
 * Reminder taps open Today or the return destination.
 */
export function NotificationResponseHandler() {
  if (Platform.OS === 'web') return null;
  return <NativeNotificationResponseHandler />;
}

function NativeNotificationResponseHandler() {
  const router = useRouter();
  const routerRef = useRef(router);
  routerRef.current = router;
  const navigationState = useRootNavigationState();
  const lastResponse = Notifications.useLastNotificationResponse();
  const handledResponseId = useRef<string | null>(null);

  useEffect(() => {
    if (!navigationState?.key || !lastResponse) return;
    if (lastResponse.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;

    const responseId = lastResponse.notification.request.identifier;
    if (handledResponseId.current === responseId) return;

    const data = lastResponse.notification.request.content.data;

    const frame = requestAnimationFrame(() => {
      if (handledResponseId.current === responseId) return;
      handledResponseId.current = responseId;

      if (isReturnPayload(data)) {
        trackReturnNotificationOpened(data.kind as ReturnNotificationKind);
        if (data.destination === 'person' && data.contactId) {
          startReturnGuide('person', data.contactId);
          routerRef.current.navigate({
            pathname: '/person/[id]',
            params: { id: data.contactId },
          });
        } else {
          startReturnGuide('people');
          routerRef.current.navigate('/(tabs)/people');
        }
      } else {
        routerRef.current.navigate('/');
      }

      Notifications.clearLastNotificationResponseAsync().catch((error) => {
        console.warn('Could not clear notification response:', error);
      });
    });

    return () => cancelAnimationFrame(frame);
  }, [lastResponse, navigationState?.key]);

  return null;
}