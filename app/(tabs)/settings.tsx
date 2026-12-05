import { useFocusEffect, useRouter } from 'expo-router';
import { usePostHog } from 'posthog-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { QuickActionButton } from '@/components/ui/Buttons';

import { Card, Screen, ScreenHeader } from '@/components/ui/Screen';
import { NotificationTimeField } from '@/components/ui/NotificationTimeField';
import { theme } from '@/constants/theme';
import {
  getAnalyticsSharingEnabled,
  setAnalyticsSharingEnabled,
  setAnalyticsSharingPreference,
} from '@/lib/analytics/consent';
import { identifyAfterOnboarding } from '@/lib/analytics/identify';
import { captureInstallSource } from '@/lib/analytics/install-source';
import { isSentryEnabled } from '@/lib/analytics/sentry-config';
import { triggerTestCrash } from '@/lib/analytics/sentry';
import { runExportFlow, runImportFlow } from '@/lib/backup/flow';
import {
  CHECK_IN_INTERVAL_OPTIONS,
  formatCheckInInterval,
  getCheckInIntervalMonths,
  getDatabase,
  getNotificationTime,
  setCheckInIntervalMonths,
  setNotificationTime,
  type CheckInIntervalMonths,
  type NotificationTime,
} from '@/lib/database';
import {
  getScheduledNotificationCount,
  isExpoGo,
  rescheduleAllNotifications,
} from '@/lib/notifications';
import {
  contactsPermissionStep,
  notificationPermissionStep,
  permissionActionLabel,
  recoverContactsPermission,
  recoverNotificationPermission,
  type PermissionRecovery,
} from '@/lib/permissions/recover';
import { updatePendingCheckInSnoozes } from '@/lib/database/profiles';
import { PRIVACY_POLICY_URL } from '@/lib/constants/links';
import { resetOnboarding } from '@/lib/storage';

type SettingRow = {
  key: string;
  title: string;
  subtitle: string;
  enabled: boolean;
};

const NOTIFICATION_SETTINGS: Omit<SettingRow, 'enabled'>[] = [
  {
    key: 'notify_birthdays',
    title: 'Birthdays',
    subtitle: 'A small note, day-of.',
  },
  {
    key: 'notify_anniversaries',
    title: 'Anniversaries',
    subtitle: 'The day you first met, each year.',
  },
  {
    key: 'notify_check_ins',
    title: 'Check-ins',
    subtitle: "When it's been a while since you met.",
  },
];

export default function SettingsScreen() {
  const router = useRouter();
  const posthog = usePostHog();
  const [rows, setRows] = useState<SettingRow[]>(
    NOTIFICATION_SETTINGS.map((row) => ({ ...row, enabled: true })),
  );
  const [analyticsSharingEnabled, setAnalyticsSharingEnabledState] = useState(true);
  const [scheduledCount, setScheduledCount] = useState<number | null>(null);
  const [checkInMonths, setCheckInMonths] = useState<CheckInIntervalMonths>(3);
  const [notificationTime, setNotificationTimeState] = useState<NotificationTime>({
    hour: 9,
    minute: 0,
  });
  const [backupBusy, setBackupBusy] = useState(false);
  const [contactsGranted, setContactsGranted] = useState<boolean | null>(null);
  const [notificationsGranted, setNotificationsGranted] = useState<boolean | null>(null);
  const [contactsStep, setContactsStep] = useState<PermissionRecovery>('ask');
  const [notificationsStep, setNotificationsStep] = useState<PermissionRecovery>('ask');
  const notificationsGrantedRef = useRef<boolean | null>(null);
  const awaitingSettingsReturn = useRef(false);
  const leftAppForSettings = useRef(false);

  const loadSettings = useCallback(async () => {
    const db = await getDatabase();
    const [next, interval, time, analyticsEnabled] = await Promise.all([
      Promise.all(
        NOTIFICATION_SETTINGS.map(async (row) => {
          const result = await db.getFirstAsync<{ value: string }>(
            'SELECT value FROM app_settings WHERE key = ?',
            row.key,
          );
          return { ...row, enabled: result?.value !== '0' };
        }),
      ),
      getCheckInIntervalMonths(),
      getNotificationTime(),
      getAnalyticsSharingEnabled(),
    ]);
    setRows(next);
    setCheckInMonths(interval as CheckInIntervalMonths);
    setNotificationTimeState(time);
    setAnalyticsSharingEnabledState(analyticsEnabled);
  }, []);

  const refreshAccess = useCallback(async () => {
    const [contacts, notifications] = await Promise.all([
      contactsPermissionStep(),
      isExpoGo() ? Promise.resolve<PermissionRecovery>('ready') : notificationPermissionStep(),
    ]);
    const contactsGrantedNow = contacts === 'ready';
    const notificationsGrantedNow = notifications === 'ready';
    const notificationsJustGranted = notificationsGrantedRef.current === false && notificationsGrantedNow;
    notificationsGrantedRef.current = notificationsGrantedNow;
    setContactsStep(contacts);
    setNotificationsStep(notifications);
    setContactsGranted(contactsGrantedNow);
    setNotificationsGranted(notificationsGrantedNow);
    if (!notificationsJustGranted) return;
    await rescheduleAllNotifications();
    const count = await getScheduledNotificationCount();
    setScheduledCount(count);
  }, []);

  useEffect(() => {
    loadSettings();
    getScheduledNotificationCount()
      .then(setScheduledCount)
      .catch(() => setScheduledCount(null));
  }, [loadSettings]);

  useFocusEffect(
    useCallback(() => {
      refreshAccess().catch(console.error);
    }, [refreshAccess]),
  );

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (!awaitingSettingsReturn.current) return;
      if (nextState === 'background' || nextState === 'inactive') {
        leftAppForSettings.current = true;
        return;
      }
      if (nextState !== 'active' || !leftAppForSettings.current) return;
      awaitingSettingsReturn.current = false;
      leftAppForSettings.current = false;
      refreshAccess().catch(console.error);
    });
    return () => subscription.remove();
  }, [refreshAccess]);

  async function enableContacts() {
    awaitingSettingsReturn.current = true;
    const outcome = await recoverContactsPermission();
    if (outcome !== 'settings') {
      awaitingSettingsReturn.current = false;
    }
    if (outcome === 'granted') {
      setContactsGranted(true);
      return;
    }
    await refreshAccess();
  }

  async function enableNotifications() {
    awaitingSettingsReturn.current = true;
    const outcome = await recoverNotificationPermission();
    if (outcome !== 'settings') {
      awaitingSettingsReturn.current = false;
    }
    if (outcome !== 'granted') {
      await refreshAccess();
      return;
    }
    notificationsGrantedRef.current = true;
    setNotificationsGranted(true);
    await rescheduleAllNotifications();
    const count = await getScheduledNotificationCount();
    setScheduledCount(count);
  }

  async function toggleSetting(key: string, enabled: boolean) {
    const db = await getDatabase();
    await db.runAsync('UPDATE app_settings SET value = ? WHERE key = ?', enabled ? '1' : '0', key);
    setRows((current) =>
      current.map((row) => (row.key === key ? { ...row, enabled } : row)),
    );
    await rescheduleAllNotifications();
    const count = await getScheduledNotificationCount();
    setScheduledCount(count);
  }

  async function updateCheckInInterval(months: CheckInIntervalMonths) {
    setCheckInMonths(months);
    await setCheckInIntervalMonths(months);
    await updatePendingCheckInSnoozes(months);
    await rescheduleAllNotifications();
    const count = await getScheduledNotificationCount();
    setScheduledCount(count);
  }

  async function toggleAnalyticsSharing(enabled: boolean) {
    setAnalyticsSharingEnabledState(enabled);
    if (posthog) {
      await setAnalyticsSharingPreference(posthog, enabled);
      if (enabled) await captureInstallSource(posthog);
      await identifyAfterOnboarding(posthog);
      return;
    }
    await setAnalyticsSharingEnabled(enabled);
  }

  async function updateNotificationTime(hour: number, minute: number) {
    setNotificationTimeState({ hour, minute });
    await setNotificationTime(hour, minute);
    await rescheduleAllNotifications();
    const count = await getScheduledNotificationCount();
    setScheduledCount(count);
  }

  async function handleExportNotebook() {
    if (backupBusy) return;
    setBackupBusy(true);
    try {
      await runExportFlow();
    } finally {
      setBackupBusy(false);
    }
  }

  async function handleImportNotebook() {
    if (backupBusy) return;
    setBackupBusy(true);
    try {
      const restored = await runImportFlow();
      if (!restored) return;
      await loadSettings();
      const count = await getScheduledNotificationCount();
      setScheduledCount(count);
    } finally {
      setBackupBusy(false);
    }
  }

  return (
    <Screen edges={['top']}>
      <ScreenHeader title="Settings" />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {contactsGranted === false ? (
          <Card>
            <Text style={styles.cardTitle}>Contacts</Text>
            <View style={styles.permissionCallout}>
              <Text style={styles.permissionCalloutText}>
                Enzuna needs your permission to read contacts on this phone.
              </Text>
              <QuickActionButton
                label={permissionActionLabel(contactsStep, 'contacts')}
                onPress={() => {
                  void enableContacts();
                }}
              />
            </View>
          </Card>
        ) : null}

        <Card>
          <Text style={styles.cardTitle}>Notifications</Text>
          {notificationsGranted === false ? (
            <View style={styles.permissionCallout}>
              <Text style={styles.permissionCalloutText}>
                Enzuna needs your permission to send notifications.
              </Text>
              <QuickActionButton
                label={permissionActionLabel(notificationsStep, 'notifications')}
                onPress={() => {
                  void enableNotifications();
                }}
              />
            </View>
          ) : null}
          <View style={styles.timeSetting}>
            <View style={styles.settingCopy}>
              <Text style={styles.settingTitle}>Reminder time</Text>
              <Text style={styles.timeSubtitle}>Delivered at this time on your phone.</Text>
            </View>
            <NotificationTimeField
              hour={notificationTime.hour}
              minute={notificationTime.minute}
              onChange={updateNotificationTime}
              style={styles.timeField}
            />
          </View>
          {rows.map((row, index) => (
            <View
              key={row.key}
              style={[styles.settingRow, index < rows.length - 1 && styles.settingRowBorder]}>
              <View style={styles.settingCopy}>
                <Text style={styles.settingTitle}>{row.title}</Text>
                <Text style={styles.settingSubtitle}>{row.subtitle}</Text>
              </View>
              <Switch
                value={row.enabled}
                onValueChange={(value) => toggleSetting(row.key, value)}
                trackColor={{ false: theme.colors.border, true: theme.colors.accent }}
                thumbColor={theme.colors.surface}
              />
            </View>
          ))}
        </Card>

        <Card>
          <Text style={styles.cardTitle}>Check-in interval</Text>
          <Text style={styles.settingSubtitle}>
            {formatCheckInInterval(checkInMonths)} without a meetup before a nudge appears.
          </Text>
          <View style={styles.intervalPills}>
            {CHECK_IN_INTERVAL_OPTIONS.map((months) => {
              const active = months === checkInMonths;
              return (
                <Pressable
                  key={months}
                  onPress={() => updateCheckInInterval(months)}
                  style={[styles.intervalPill, active && styles.intervalPillActive]}>
                  <Text style={[styles.intervalPillLabel, active && styles.intervalPillLabelActive]}>
                    {months} mo
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Card>

        <Card>
          <Text style={styles.cardTitle}>Your data</Text>
          <Text style={styles.backupCopy}>
            Save a backup file you control. It stays on this device until you choose where to send
            it.
          </Text>
          <Pressable
            onPress={handleExportNotebook}
            disabled={backupBusy}
            style={({ pressed }) => [
              styles.linkRow,
              styles.linkRowBorder,
              pressed && styles.linkRowPressed,
              backupBusy && styles.linkRowDisabled,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Export notebook">
            <View style={styles.settingCopy}>
              <Text style={styles.settingTitle}>Export notebook</Text>
              <Text style={styles.linkSubtitle}>Save contacts and notes to a file.</Text>
            </View>
            <Text style={styles.linkChevron}>›</Text>
          </Pressable>
          <Pressable
            onPress={handleImportNotebook}
            disabled={backupBusy}
            style={({ pressed }) => [
              styles.linkRow,
              pressed && styles.linkRowPressed,
              backupBusy && styles.linkRowDisabled,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Import notebook">
            <View style={styles.settingCopy}>
              <Text style={styles.settingTitle}>Import notebook</Text>
              <Text style={styles.linkSubtitle}>Replace this device's notebook with a backup.</Text>
            </View>
            <Text style={styles.linkChevron}>›</Text>
          </Pressable>
        </Card>

        <Card>
          <Text style={styles.cardTitle}>Feedback</Text>
          <Pressable
            onPress={() => router.push('/feedback')}
            style={({ pressed }) => [styles.linkRow, pressed && styles.linkRowPressed]}
            accessibilityRole="button"
            accessibilityLabel="Send feedback">
            <View style={styles.settingCopy}>
              <Text style={styles.settingTitle}>Send feedback</Text>
              <Text style={styles.linkSubtitle}>
                Ideas, bugs, or anything that would make Enzuna gentler.
              </Text>
            </View>
            <Text style={styles.linkChevron}>›</Text>
          </Pressable>
        </Card>

        <Card>
          <Text style={styles.cardTitle}>About & privacy</Text>
          <Text style={styles.privacyCopy}>
            Your notebook stays on this device. No account, no ads. Contact and relationship
            information is not uploaded by the core notebook features. If you export a backup, you
            choose where that file goes.
          </Text>
          <Text style={styles.privacyNote}>
            Enzuna collects anonymous usage statistics to improve the app (on by default; turn off
            below). Production builds automatically send crash reports to help fix defects. Feedback
            and online place search send data only when you use those features.
          </Text>
          <View style={[styles.settingRow, styles.analyticsRow]}>
            <View style={styles.settingCopy}>
              <Text style={styles.settingTitle}>Share anonymous usage statistics</Text>
              <Text style={styles.analyticsSubtitle}>
                Screen views, feature usage, and install source such as a store or link
                campaign. No contact names, notes, or search queries.
              </Text>
            </View>
            <Switch
              value={analyticsSharingEnabled}
              onValueChange={toggleAnalyticsSharing}
              trackColor={{ false: theme.colors.border, true: theme.colors.accent }}
              thumbColor={theme.colors.surface}
            />
          </View>
          <Pressable
            onPress={() => Linking.openURL(PRIVACY_POLICY_URL).catch(() => undefined)}
            style={({ pressed }) => [styles.linkRow, pressed && styles.linkRowPressed]}
            accessibilityRole="link"
            accessibilityLabel="Privacy policy">
            <View style={styles.settingCopy}>
              <Text style={styles.settingTitle}>Privacy policy</Text>
              <Text style={styles.linkSubtitle}>Full details at enzuna.app/privacy</Text>
            </View>
            <Text style={styles.linkChevron}>›</Text>
          </Pressable>
          <View style={styles.pillRow}>
            <View style={styles.pill}>
              <Text style={styles.pillText}>Device only</Text>
            </View>
            <View style={styles.pill}>
              <Text style={styles.pillText}>No sign-in</Text>
            </View>
          </View>
        </Card>

        <Text style={styles.footer}>Enzuna · v1.5</Text>
        {scheduledCount != null ? (
          <Text style={styles.scheduledCount}>
            {scheduledCount} reminder{scheduledCount === 1 ? '' : 's'} scheduled
          </Text>
        ) : null}
        {__DEV__ ? (
          <>
            <Text
              style={styles.devAction}
              onPress={() => resetOnboarding().then(() => router.replace('/onboarding/welcome'))}>
              Reset onboarding (dev)
            </Text>
            {isSentryEnabled() ? (
              <Text style={styles.devAction} onPress={triggerTestCrash}>
                Send Sentry test crash
              </Text>
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: theme.spacing[8],
  },
  cardTitle: {
    fontSize: theme.font.sizes.section,
    fontWeight: theme.font.weights.semibold,
    color: theme.colors.text.primary,
    marginBottom: theme.spacing[2],
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: theme.spacing[3],
    gap: theme.spacing[3],
  },
  settingRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  settingCopy: {
    flex: 1,
    gap: 2,
  },
  settingTitle: {
    fontSize: theme.font.sizes.body,
    fontWeight: theme.font.weights.medium,
    color: theme.colors.text.primary,
  },
  settingSubtitle: {
    fontSize: theme.font.sizes.meta,
    color: theme.colors.text.secondary,
    marginBottom: theme.spacing[3],
  },
  backupCopy: {
    fontSize: theme.font.sizes.meta,
    color: theme.colors.text.secondary,
    lineHeight: 20,
    marginBottom: theme.spacing[3],
  },
  permissionCallout: {
    backgroundColor: theme.colors.accentSoft,
    borderRadius: theme.radius.lg,
    padding: theme.spacing[3],
    gap: theme.spacing[3],
    marginBottom: theme.spacing[4],
  },
  permissionCalloutText: {
    fontSize: theme.font.sizes.subhead,
    color: theme.colors.text.primary,
    lineHeight: 20,
  },
  timeSetting: {
    paddingBottom: theme.spacing[3],
    marginBottom: theme.spacing[1],
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    gap: theme.spacing[2],
  },
  timeSubtitle: {
    fontSize: theme.font.sizes.meta,
    color: theme.colors.text.secondary,
  },
  timeField: {
    marginTop: theme.spacing[1],
  },
  intervalPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing[2],
  },
  intervalPill: {
    borderRadius: theme.radius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.background,
    paddingHorizontal: theme.spacing[3],
    paddingVertical: 8,
  },
  intervalPillActive: {
    backgroundColor: theme.colors.accentSoft,
    borderColor: theme.colors.accentSoft,
  },
  intervalPillLabel: {
    fontSize: theme.font.sizes.caption,
    fontWeight: theme.font.weights.medium,
    color: theme.colors.text.secondary,
  },
  intervalPillLabelActive: {
    color: theme.colors.accent,
  },
  privacyCopy: {
    fontSize: theme.font.sizes.body,
    color: theme.colors.text.secondary,
    lineHeight: 22,
    marginBottom: theme.spacing[3],
  },
  privacyNote: {
    fontSize: theme.font.sizes.meta,
    color: theme.colors.text.tertiary,
    lineHeight: 20,
    marginBottom: theme.spacing[3],
  },
  analyticsRow: {
    marginBottom: theme.spacing[3],
    paddingBottom: theme.spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  analyticsSubtitle: {
    fontSize: theme.font.sizes.meta,
    color: theme.colors.text.secondary,
    lineHeight: 20,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing[3],
    paddingVertical: theme.spacing[1],
  },
  linkRowBorder: {
    paddingBottom: theme.spacing[3],
    marginBottom: theme.spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  linkRowPressed: {
    opacity: 0.85,
  },
  linkRowDisabled: {
    opacity: 0.5,
  },
  linkSubtitle: {
    fontSize: theme.font.sizes.meta,
    color: theme.colors.text.secondary,
    marginTop: 2,
  },
  linkChevron: {
    fontSize: 22,
    color: theme.colors.text.tertiary,
    lineHeight: 24,
  },
  pillRow: {
    flexDirection: 'row',
    gap: theme.spacing[2],
  },
  pill: {
    backgroundColor: theme.colors.accentSoft,
    borderRadius: theme.radius.full,
    paddingHorizontal: theme.spacing[3],
    paddingVertical: 6,
  },
  pillText: {
    fontSize: theme.font.sizes.caption,
    fontWeight: theme.font.weights.medium,
    color: theme.colors.accent,
  },
  footer: {
    textAlign: 'center',
    marginTop: theme.spacing[4],
    fontSize: theme.font.sizes.meta,
    color: theme.colors.text.tertiary,
  },
  scheduledCount: {
    textAlign: 'center',
    marginTop: theme.spacing[1],
    fontSize: theme.font.sizes.caption,
    color: theme.colors.text.tertiary,
  },
  devAction: {
    textAlign: 'center',
    marginTop: theme.spacing[2],
    fontSize: theme.font.sizes.caption,
    color: theme.colors.text.tertiary,
  },
});
