import Constants from 'expo-constants';

/** Expo Go cannot use push notifications on Android since SDK 53. */
export function isExpoGo(): boolean {
  return Constants.appOwnership === 'expo';
}

export async function hasNotificationPermission(): Promise<boolean> {
  if (isExpoGo()) {
    return false;
  }

  try {
    const Notifications = await import('expo-notifications');
    const { status } = await Notifications.getPermissionsAsync();
    return status === 'granted';
  } catch {
    return false;
  }
}
