import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { useFocusEffect, useRouter } from 'expo-router';
import { usePostHog } from 'posthog-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { QuickActionButton } from '@/components/ui/Buttons';
import { NotificationTimeField } from '@/components/ui/NotificationTimeField';
import { Screen, ScreenHeader } from '@/components/ui/Screen';
import { theme, type PaperPalette, type PaperTextStyles } from '@/constants/theme';
import {
  getAnalyticsSharingEnabled,
  setAnalyticsSharingEnabled,
  setAnalyticsSharingPreference,
} from '@/lib/analytics/consent';
import { identifyAfterOnboarding } from '@/lib/analytics/identify';
import { captureInstallSource } from '@/lib/analytics/install-source';
import { triggerTestCrash } from '@/lib/analytics/sentry';
import { isSentryEnabled } from '@/lib/analytics/sentry-config';
import { runExportFlow, runImportFlow } from '@/lib/backup/flow';
import { PRIVACY_POLICY_URL } from '@/lib/constants/links';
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
import { updatePendingCheckInSnoozes } from '@/lib/database/profiles';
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
import { resetOnboarding } from '@/lib/storage';
import { useTheme, useThemedStyles } from '@/lib/theme-pack/useTheme';
import { useWhatsNew } from '@/lib/whats-new/useWhatsNew';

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
  const { paper, seasonalThemesEnabled, setSeasonalThemesEnabled } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { hasUnread: hasUnreadWhatsNew, latestRelease } = useWhatsNew();
  const appVersion = Constants.expoConfig?.version ?? '1.6';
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
    const notificationsJustGranted =
      notificationsGrantedRef.current === false && notificationsGrantedNow;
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
    setRows((current) => current.map((row) => (row.key === key ? { ...row, enabled } : row)));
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
      <ScreenHeader subtitle="Preferences" title="Settings" compact />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        {contactsGranted === false ? (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Contacts</Text>
            <View style={styles.groupCard}>
              <View style={styles.calloutWrap}>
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
              </View>
            </View>
          </View>
        ) : null}

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Notifications</Text>
          <View style={styles.groupCard}>
            {notificationsGranted === false ? (
              <View style={[styles.calloutWrap, styles.rowBorder]}>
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
              </View>
            ) : null}

            <View style={[styles.settingRow, styles.rowBorder]}>
              <View style={styles.settingCopy}>
                <Text style={styles.settingTitle}>Reminder time</Text>
                <Text style={styles.settingSubtitle}>Delivered at this time on your phone.</Text>
              </View>
              <NotificationTimeField
                hour={notificationTime.hour}
                minute={notificationTime.minute}
                onChange={updateNotificationTime}
              />
            </View>

            {rows.map((row, index) => (
              <View
                key={row.key}
                style={[styles.settingRow, index < rows.length - 1 && styles.rowBorder]}>
                <View style={styles.settingCopy}>
                  <Text style={styles.settingTitle}>{row.title}</Text>
                  <Text style={styles.settingSubtitle}>{row.subtitle}</Text>
                </View>
                <Switch
                  value={row.enabled}
                  onValueChange={(value) => toggleSetting(row.key, value)}
                  trackColor={{ false: paper.switchTrackOff, true: paper.navy }}
                  thumbColor={paper.surface}
                />
              </View>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Check-in interval</Text>
          <View style={styles.groupCard}>
            <Text style={styles.cardIntro}>
              {formatCheckInInterval(checkInMonths)} without a meetup before a nudge appears.
            </Text>
            <View style={styles.intervalPills}>
              {CHECK_IN_INTERVAL_OPTIONS.map((months) => {
                const active = months === checkInMonths;
                return (
                  <Pressable
                    key={months}
                    onPress={() => updateCheckInInterval(months)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    style={({ pressed }) => [
                      styles.intervalPill,
                      active && styles.intervalPillActive,
                      pressed && styles.pressed,
                    ]}>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.intervalPillLabel,
                        active && styles.intervalPillLabelActive,
                      ]}>
                      {months} mo
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Appearance</Text>
          <View style={styles.groupCard}>
            <View style={styles.settingRow}>
              <View style={styles.settingCopy}>
                <Text style={styles.settingTitle}>Seasonal themes</Text>
                <Text style={styles.settingSubtitle}>
                  Allow occasional seasonal colors and art. Turn off to always keep the default
                  Editorial Paper look.
                </Text>
              </View>
              <Switch
                value={seasonalThemesEnabled}
                onValueChange={(value) => {
                  void setSeasonalThemesEnabled(value);
                }}
                accessibilityLabel="Seasonal themes"
                trackColor={{ false: paper.switchTrackOff, true: paper.navy }}
                thumbColor={paper.surface}
              />
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Your data</Text>
          <View style={styles.groupCard}>
            <View style={[styles.copyBlock, styles.rowBorder]}>
              <Text style={styles.backupCopy}>
                Save a backup file you control. It stays on this device until you choose where to
                send it.
              </Text>
            </View>
            <Pressable
              onPress={handleExportNotebook}
              disabled={backupBusy}
              style={({ pressed }) => [
                styles.linkRow,
                styles.rowBorder,
                pressed && styles.linkRowPressed,
                backupBusy && styles.linkRowDisabled,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Export notebook">
              <View style={styles.settingCopy}>
                <Text style={styles.settingTitle}>Export notebook</Text>
                <Text style={styles.settingSubtitle}>Save contacts and notes to a file.</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={paper.text.tertiary} />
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
                <Text style={styles.settingSubtitle}>
                  Replace this device&apos;s notebook with a backup.
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={paper.text.tertiary} />
            </Pressable>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Updates &amp; feedback</Text>
          <View style={styles.groupCard}>
            <Pressable
              onPress={() => router.push('/whats-new')}
              style={({ pressed }) => [
                styles.linkRow,
                styles.rowBorder,
                pressed && styles.linkRowPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="What's new">
              <View style={styles.settingCopy}>
                <View style={styles.titleWithBadge}>
                  <Text style={styles.settingTitle}>What&apos;s new</Text>
                  {hasUnreadWhatsNew ? <View style={styles.unreadDot} /> : null}
                </View>
                <Text style={styles.settingSubtitle}>
                  {latestRelease
                    ? `v${latestRelease.version} · ${latestRelease.title}`
                    : 'Recent updates and improvements.'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={paper.text.tertiary} />
            </Pressable>

            <Pressable
              onPress={() => router.push('/feedback')}
              style={({ pressed }) => [styles.linkRow, pressed && styles.linkRowPressed]}
              accessibilityRole="button"
              accessibilityLabel="Send feedback">
              <View style={styles.settingCopy}>
                <Text style={styles.settingTitle}>Send feedback</Text>
                <Text style={styles.settingSubtitle}>
                  Ideas, bugs, or anything that would make Enzuna gentler.
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={paper.text.tertiary} />
            </Pressable>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>About &amp; privacy</Text>
          <View style={styles.groupCard}>
            <View style={[styles.copyBlock, styles.rowBorder]}>
              <Text style={styles.privacyCopy}>
                Your notebook stays on this device. No account, no ads. Contact and relationship
                information is not uploaded by the core notebook features. If you export a backup,
                you choose where that file goes.
              </Text>
              <Text style={styles.privacyNote}>
                Enzuna collects anonymous usage statistics to improve the app (on by default; turn
                off below). Production builds automatically send crash reports to help fix defects.
                The app also fetches public release notes and seasonal theme files from enzuna.app;
                no notebook data is sent. Feedback, optional update-note emails, and online place
                search send data only when you choose to use those features.
              </Text>
            </View>

            <View style={[styles.settingRow, styles.rowBorder]}>
              <View style={styles.settingCopy}>
                <Text style={styles.settingTitle}>Share anonymous usage statistics</Text>
                <Text style={styles.settingSubtitle}>
                  Screen views, feature usage, and install source such as a store or link campaign.
                  No contact names, notes, or search queries.
                </Text>
              </View>
              <Switch
                value={analyticsSharingEnabled}
                onValueChange={toggleAnalyticsSharing}
                trackColor={{ false: paper.switchTrackOff, true: paper.navy }}
                thumbColor={paper.surface}
              />
            </View>

            <Pressable
              onPress={() => Linking.openURL(PRIVACY_POLICY_URL).catch(() => undefined)}
              style={({ pressed }) => [styles.linkRow, pressed && styles.linkRowPressed]}
              accessibilityRole="link"
              accessibilityLabel="Privacy policy">
              <View style={styles.settingCopy}>
                <Text style={styles.settingTitle}>Privacy policy</Text>
                <Text style={styles.settingSubtitle}>Full details at enzuna.app/privacy</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={paper.text.tertiary} />
            </Pressable>

            <View style={styles.pillStrip}>
              <View style={styles.pill}>
                <Text style={styles.pillText}>Device only</Text>
              </View>
              <View style={styles.pill}>
                <Text style={styles.pillText}>No sign-in</Text>
              </View>
            </View>
          </View>
        </View>

        <Text style={styles.footer}>Enzuna · v{appVersion}</Text>
        {scheduledCount != null ? (
          <Text style={styles.scheduledCount}>
            {scheduledCount} reminder{scheduledCount === 1 ? '' : 's'} scheduled
          </Text>
        ) : null}
        {__DEV__ ? (
          <View style={styles.devActions}>
            <Pressable
              onPress={() => resetOnboarding().then(() => router.replace('/onboarding/welcome'))}
              hitSlop={6}
              accessibilityRole="button">
              <Text style={styles.devAction}>Reset onboarding (dev)</Text>
            </Pressable>
            {isSentryEnabled() ? (
              <Pressable onPress={triggerTestCrash} hitSlop={6} accessibilityRole="button">
                <Text style={styles.devAction}>Send Sentry test crash</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const createStyles = (paper: PaperPalette, paperText: PaperTextStyles) =>
  StyleSheet.create({
    scrollContent: {
      paddingTop: theme.spacing[1],
      paddingBottom: theme.spacing[8],
    },
    section: {
      marginHorizontal: theme.spacing[5],
      marginBottom: theme.spacing[5],
    },
    sectionLabel: {
      ...paperText.eyebrow,
      paddingHorizontal: theme.spacing[1],
      marginBottom: 8,
    },
    groupCard: {
      backgroundColor: paper.surface,
      borderWidth: 1,
      borderColor: paper.border,
      borderRadius: theme.radius.xl,
      overflow: 'hidden',
    },
    rowBorder: {
      borderBottomWidth: 1,
      borderBottomColor: paper.hairline,
    },
    settingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 13,
      paddingHorizontal: theme.spacing[4],
      gap: theme.spacing[3],
    },
    linkRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 13,
      paddingHorizontal: theme.spacing[4],
      gap: theme.spacing[3],
    },
    linkRowPressed: {
      backgroundColor: paper.surfaceWarm,
    },
    linkRowDisabled: {
      opacity: 0.5,
    },
    settingCopy: {
      flex: 1,
      gap: 2,
    },
    titleWithBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
    },
    unreadDot: {
      width: 7,
      height: 7,
      borderRadius: theme.radius.full,
      backgroundColor: paper.logoDot,
    },
    settingTitle: {
      fontSize: 15,
      fontWeight: theme.font.weights.medium,
      color: paper.text.primary,
      lineHeight: 20,
    },
    settingSubtitle: {
      fontSize: 12.5,
      color: paper.text.secondary,
      lineHeight: 18,
    },
    calloutWrap: {
      padding: theme.spacing[3],
    },
    permissionCallout: {
      backgroundColor: paper.accentSoft,
      borderWidth: 1,
      borderColor: paper.accentBorder,
      borderRadius: theme.radius.lg,
      padding: theme.spacing[3],
      gap: theme.spacing[3],
    },
    permissionCalloutText: {
      fontSize: 14,
      color: paper.text.primary,
      lineHeight: 20,
    },
    cardIntro: {
      fontSize: 13,
      color: paper.text.secondary,
      lineHeight: 19,
      paddingHorizontal: theme.spacing[4],
      paddingTop: 13,
      paddingBottom: 2,
    },
    intervalPills: {
      flexDirection: 'row',
      gap: 6,
      paddingHorizontal: 14,
      paddingTop: 10,
      paddingBottom: 14,
    },
    intervalPill: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radius.full,
      borderWidth: 1,
      borderColor: paper.border,
      backgroundColor: paper.surfaceWarm,
      paddingVertical: 8,
      paddingHorizontal: 2,
    },
    intervalPillActive: {
      backgroundColor: paper.navy,
      borderColor: paper.navy,
    },
    intervalPillLabel: {
      fontSize: 12.5,
      fontWeight: theme.font.weights.medium,
      color: paper.text.secondary,
    },
    intervalPillLabelActive: {
      color: paper.onAccent,
      fontWeight: theme.font.weights.semibold,
    },
    copyBlock: {
      paddingHorizontal: theme.spacing[4],
      paddingVertical: 14,
      gap: theme.spacing[2],
    },
    backupCopy: {
      fontSize: 13,
      color: paper.text.secondary,
      lineHeight: 19,
    },
    privacyCopy: {
      fontSize: 14,
      color: paper.text.secondary,
      lineHeight: 21,
    },
    privacyNote: {
      fontSize: 12.5,
      color: paper.text.tertiary,
      lineHeight: 18,
    },
    pillStrip: {
      backgroundColor: paper.surfaceWarm,
      borderTopWidth: 1,
      borderTopColor: paper.hairline,
      paddingVertical: 11,
      paddingHorizontal: theme.spacing[4],
      flexDirection: 'row',
      gap: theme.spacing[2],
    },
    pill: {
      backgroundColor: paper.accentSoft,
      borderWidth: 1,
      borderColor: paper.accentBorder,
      borderRadius: theme.radius.full,
      paddingHorizontal: theme.spacing[3],
      paddingVertical: 5,
    },
    pillText: {
      fontSize: 12,
      fontWeight: theme.font.weights.medium,
      color: paper.navy,
    },
    footer: {
      textAlign: 'center',
      marginTop: theme.spacing[1],
      fontSize: 13,
      color: paper.text.tertiary,
    },
    scheduledCount: {
      textAlign: 'center',
      marginTop: theme.spacing[1],
      fontSize: 12,
      color: paper.text.tertiary,
    },
    devActions: {
      marginTop: theme.spacing[3],
      alignItems: 'center',
      gap: theme.spacing[2],
    },
    devAction: {
      textAlign: 'center',
      fontSize: 12,
      color: paper.text.tertiary,
      paddingVertical: 2,
    },
    pressed: {
      opacity: 0.72,
    },
  });
