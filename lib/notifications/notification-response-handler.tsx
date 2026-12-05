import * as Notifications from 'expo-notifications';
import { useRootNavigationState, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';

/**
 * A reminder tap opens Today.
 *
 * The contact page is not the destination. If the app was sitting on a
 * contact, this returns to the Home tab once navigation is ready.
 */
export function NotificationResponseHandler() {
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

    const frame = requestAnimationFrame(() => {
      if (handledResponseId.current === responseId) return;
      handledResponseId.current = responseId;
      routerRef.current.navigate('/');
      Notifications.clearLastNotificationResponseAsync().catch((error) => {
        console.warn('Could not clear notification response:', error);
      });
    });

    return () => cancelAnimationFrame(frame);
  }, [lastResponse, navigationState?.key]);

  return null;
}
