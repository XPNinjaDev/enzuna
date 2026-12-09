import { hasNotificationPermission, isExpoGo } from '@/lib/notifications/core';
import { rescheduleAllNotifications } from '@/lib/notifications/scheduler';

export async function requestNotificationPermission(): Promise<boolean> {
  if (isExpoGo()) {
    return false;
  }

  try {
    const Notifications = await import('expo-notifications');
    const { status } = await Notifications.requestPermissionsAsync();
    const granted = status === 'granted';
    if (granted) {
      rescheduleNotificationsInBackground();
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

export { isExpoGo, hasNotificationPermission } from '@/lib/notifications/core';
export { rescheduleAllNotifications, getScheduledNotificationCount } from '@/lib/notifications/scheduler';
export type { NotificationPayload } from '@/lib/notifications/scheduler';

let rescheduleChain: Promise<void> = Promise.resolve();

export function rescheduleNotificationsInBackground(): void {
  rescheduleChain = rescheduleChain
    .catch(() => undefined)
    .then(() => rescheduleAllNotifications())
    .catch(console.error);
}
