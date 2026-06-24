import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { Card, Screen, ScreenHeader } from '@/components/ui/Screen';
import { NotificationTimeField } from '@/components/ui/NotificationTimeField';
import { theme } from '@/constants/theme';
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
import { getScheduledNotificationCount, rescheduleAllNotifications } from '@/lib/notifications';
import { updatePendingCheckInSnoozes } from '@/lib/database/profiles';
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
    key: 'notify_life_events',
    title: 'Life events',
    subtitle: "Nudges to follow up on what's changed.",
  },
  {
    key: 'notify_check_ins',
    title: 'Check-ins',
    subtitle: "When it's been a while since you met.",
  },
];

export default function SettingsScreen() {
  const router = useRouter();
  const [rows, setRows] = useState<SettingRow[]>(
    NOTIFICATION_SETTINGS.map((row) => ({ ...row, enabled: true })),
  );
  const [scheduledCount, setScheduledCount] = useState<number | null>(null);
  const [checkInMonths, setCheckInMonths] = useState<CheckInIntervalMonths>(3);
  const [notificationTime, setNotificationTimeState] = useState<NotificationTime>({
    hour: 9,
    minute: 0,
  });

  useEffect(() => {
    async function loadSettings() {
      const db = await getDatabase();
      const [next, interval, time] = await Promise.all([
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
      ]);
      setRows(next);
      setCheckInMonths(interval as CheckInIntervalMonths);
      setNotificationTimeState(time);
    }

    loadSettings();
    getScheduledNotificationCount()
      .then(setScheduledCount)
      .catch(() => setScheduledCount(null));
  }, []);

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

  async function updateNotificationTime(hour: number, minute: number) {
    setNotificationTimeState({ hour, minute });
    await setNotificationTime(hour, minute);
    await rescheduleAllNotifications();
    const count = await getScheduledNotificationCount();
    setScheduledCount(count);
  }

  return (
    <Screen edges={['top']}>
      <ScreenHeader title="Settings" />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Card>
          <Text style={styles.cardTitle}>Notifications</Text>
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
            Everything you write stays on this device. No account, no cloud, no tracking. This is
            your notebook, nobody else's.
          </Text>
          <Text style={styles.privacyNote}>
            Feedback is sent to our team over the internet. Everything else stays on this device.
          </Text>
          <View style={styles.pillRow}>
            <View style={styles.pill}>
              <Text style={styles.pillText}>Device only</Text>
            </View>
            <View style={styles.pill}>
              <Text style={styles.pillText}>No sign-in</Text>
            </View>
          </View>
        </Card>

        <Text style={styles.footer}>Enzuna · v1.0.12</Text>
        {scheduledCount != null ? (
          <Text style={styles.scheduledCount}>
            {scheduledCount} reminder{scheduledCount === 1 ? '' : 's'} scheduled
          </Text>
        ) : null}
        <Text style={styles.devAction} onPress={() => resetOnboarding().then(() => router.replace('/onboarding/welcome'))}>
          Reset onboarding (dev)
        </Text>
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
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing[3],
    paddingVertical: theme.spacing[1],
  },
  linkRowPressed: {
    opacity: 0.85,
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
