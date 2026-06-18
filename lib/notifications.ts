import type { NotificationResponse } from 'expo-notifications';
import type { Router } from 'expo-router';

import { hasNotificationPermission, isExpoGo } from '@/lib/notifications/core';
import { rescheduleAllNotifications, type NotificationPayload } from '@/lib/notifications/scheduler';

export async function requestNotificationPermission(): Promise<boolean> {
  if (isExpoGo()) {
    return false;
  }

  try {
    const Notifications = await import('expo-notifications');
    const { status } = await Notifications.requestPermissionsAsync();
    const granted = status === 'granted';
    if (granted) {
      await rescheduleAllNotifications();
    }
    return granted;
  } catch (error) {
    console.warn('Notification permission unavailable:', error);
    return false;
  }
}

export async function configureNotificationHandler(): Promise<void> {
  if (isExpoGo()) return;

  try {
    const Notifications = await import('expo-notifications');
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: false,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
  } catch (error) {
    console.warn('Could not configure notification handler:', error);
  }
}

function openProfileFromNotification(router: Router, response: NotificationResponse) {
  const data = response.notification.request.content.data as Partial<NotificationPayload>;
  if (data?.contactId) {
    router.push({ pathname: '/person/[id]', params: { id: data.contactId } });
  }
}

export async function handleColdStartNotification(router: Router): Promise<void> {
  if (isExpoGo()) return;

  try {
    const Notifications = await import('expo-notifications');
    const response = await Notifications.getLastNotificationResponseAsync();
    if (response) {
      openProfileFromNotification(router, response);
    }
  } catch (error) {
    console.warn('Could not handle cold-start notification:', error);
  }
}

export function subscribeToNotificationResponses(router: Router): () => void {
  if (isExpoGo()) {
    return () => {};
  }

  let subscription: { remove: () => void } | null = null;

  import('expo-notifications')
    .then((Notifications) => {
      subscription = Notifications.addNotificationResponseReceivedListener((response) => {
        openProfileFromNotification(router, response);
      });
    })
    .catch((error) => {
      console.warn('Could not subscribe to notification responses:', error);
    });

  return () => subscription?.remove();
}

export { isExpoGo, hasNotificationPermission } from '@/lib/notifications/core';
export { rescheduleAllNotifications, getScheduledNotificationCount } from '@/lib/notifications/scheduler';
export type { NotificationPayload } from '@/lib/notifications/scheduler';

export function rescheduleNotificationsInBackground(): void {
  rescheduleAllNotifications().catch(console.error);
}
