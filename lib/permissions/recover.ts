export type PermissionSnapshot = {
  status: string;
  canAskAgain?: boolean;
};

export type PermissionRecovery = 'ready' | 'ask' | 'settings';

/**
 * Granted needs nothing. A first ask, including after Not now, can still
 * show the system prompt. A denial that cannot be asked again opens settings.
 */
export function permissionRecovery(permission: PermissionSnapshot): PermissionRecovery {
  if (permission.status === 'granted') return 'ready';
  if (permission.canAskAgain !== false) return 'ask';
  return 'settings';
}

/** Names the permission. Settings is named only after Android will not show the prompt again. */
export function permissionActionLabel(
  step: PermissionRecovery,
  permission: 'contacts' | 'notifications',
): string {
  const name = permission === 'contacts' ? 'contacts' : 'notifications';
  if (step === 'settings') return `Allow ${name} in Settings`;
  return `Allow ${name}`;
}

export type PermissionRecoveryOutcome = 'granted' | 'denied' | 'settings';

export async function recoverPermission(
  getPermission: () => Promise<PermissionSnapshot>,
  requestPermission: () => Promise<PermissionSnapshot>,
): Promise<PermissionRecoveryOutcome> {
  const current = await getPermission();
  const step = permissionRecovery(current);
  if (step === 'ready') return 'granted';
  if (step === 'ask') {
    const requested = await requestPermission();
    return requested.status === 'granted' ? 'granted' : 'denied';
  }

  const Linking = await import('expo-linking');
  await Linking.openSettings();
  return 'settings';
}

export async function contactsPermissionStep(): Promise<PermissionRecovery> {
  try {
    const Contacts = await import('expo-contacts');
    return permissionRecovery(await Contacts.getPermissionsAsync());
  } catch {
    return 'settings';
  }
}

export async function notificationPermissionStep(): Promise<PermissionRecovery> {
  try {
    const Notifications = await import('expo-notifications');
    return permissionRecovery(await Notifications.getPermissionsAsync());
  } catch {
    return 'settings';
  }
}

export async function hasContactsPermission(): Promise<boolean> {
  try {
    const Contacts = await import('expo-contacts');
    const permission = await Contacts.getPermissionsAsync();
    return permission.status === 'granted';
  } catch {
    return false;
  }
}

export async function recoverContactsPermission(): Promise<PermissionRecoveryOutcome> {
  const Contacts = await import('expo-contacts');
  return recoverPermission(
    () => Contacts.getPermissionsAsync(),
    () => Contacts.requestPermissionsAsync(),
  );
}

export async function recoverNotificationPermission(): Promise<PermissionRecoveryOutcome> {
  const Notifications = await import('expo-notifications');
  return recoverPermission(
    () => Notifications.getPermissionsAsync(),
    () => Notifications.requestPermissionsAsync(),
  );
}
