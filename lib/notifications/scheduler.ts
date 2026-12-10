import { Platform } from 'react-native';

import { getDatabase, getCheckInIntervalMonths, getNotificationTime } from '@/lib/database';
import {
  atPreferredTime,
  nextCheckInDate,
  parseStoredDate,
} from '@/lib/utils/dates';
import { buildReturnSchedulingPlan } from '@/lib/notifications/return-context';
import { returnNotificationCopy } from '@/lib/notifications/return-copy';
import { returnKindToIdentifier, type ReturnKind } from '@/lib/notifications/return-schedule';
import { relatedBirthdayNotificationCopy } from '@/lib/notifications/related-birthday-copy';
import { dailyNudgeTimes } from '@/lib/notifications/daily-nudges';
import { hasNotificationPermission, isExpoGo } from '@/lib/notifications/core';
import type { RelatedPersonRelationship } from '@/lib/database/types';

export type ReturnNotificationPayload = {
  type: 'return';
  kind: ReturnKind;
  destination: 'people' | 'person';
  contactId?: string;
};

export type NotificationPayload =
  | {
      type: 'birthday' | 'anniversary' | 'checkin' | 'followup';
      contactId: string;
    }
  | {
      type: 'today_nudge';
    }
  | ReturnNotificationPayload;

const ID_PREFIX = 'crm:';
const REMINDER_CHANNEL = 'reminders';

type NotificationPrefs = {
  birthdays: boolean;
  anniversaries: boolean;
  checkIns: boolean;
};

async function getNotificationPrefs(): Promise<NotificationPrefs> {
  const db = await getDatabase();
  const keys = ['notify_birthdays', 'notify_anniversaries', 'notify_check_ins'] as const;
  const rows = await Promise.all(
    keys.map((key) =>
      db.getFirstAsync<{ value: string }>('SELECT value FROM app_settings WHERE key = ?', key),
    ),
  );
  return {
    birthdays: rows[0]?.value !== '0',
    anniversaries: rows[1]?.value !== '0',
    checkIns: rows[2]?.value !== '0',
  };
}

async function getNotificationsModule() {
  return import('expo-notifications');
}

async function ensureAndroidChannel() {
  if (Platform.OS !== 'android') return;
  const Notifications = await getNotificationsModule();
  await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL, {
    name: 'Reminders',
    importance: Notifications.AndroidImportance.DEFAULT,
    vibrationPattern: [0, 250],
  });
}

async function cancelManagedNotifications() {
  const Notifications = await getNotificationsModule();
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((item) => item.identifier.startsWith(ID_PREFIX))
      .map((item) => Notifications.cancelScheduledNotificationAsync(item.identifier)),
  );
}

function scheduleDateTrigger(date: Date): boolean {
  return date.getTime() > Date.now() + 60_000;
}

async function todayStillHasReminders(): Promise<boolean> {
  const { getTodayFeed } = await import('@/lib/database/today');
  const feed = await getTodayFeed();
  return (
    feed.birthdays.length > 0 ||
    feed.anniversaries.length > 0 ||
    feed.followUps.length > 0 ||
    feed.checkIns.length > 0
  );
}

export async function rescheduleAllNotifications(): Promise<void> {
  if (isExpoGo()) return;
  if (!(await hasNotificationPermission())) return;

  const Notifications = await getNotificationsModule();
  await ensureAndroidChannel();
  await cancelManagedNotifications();

  const db = await getDatabase();
  const prefs = await getNotificationPrefs();
  const checkInMonths = await getCheckInIntervalMonths();
  const { hour, minute } = await getNotificationTime();

  if (prefs.birthdays) {
    const birthdays = await db.getAllAsync<{
      contact_id: string;
      display_name: string;
      birthday_day: number;
      birthday_month: number;
    }>(
      `SELECT c.id as contact_id, c.display_name,
              c.birthday_day, c.birthday_month
       FROM contacts c
       WHERE c.birthday_day IS NOT NULL
         AND c.birthday_month IS NOT NULL`,
    );

    for (const row of birthdays) {
      await Notifications.scheduleNotificationAsync({
        identifier: `${ID_PREFIX}birthday:${row.contact_id}`,
        content: {
          title: `${row.display_name}'s birthday today`,
          body: 'A small note. Reach out when you have a moment.',
          data: {
            type: 'birthday',
            contactId: row.contact_id,
          } satisfies NotificationPayload,
          ...(Platform.OS === 'android' ? { channelId: REMINDER_CHANNEL } : {}),
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.YEARLY,
          month: row.birthday_month - 1,
          day: row.birthday_day,
          hour,
          minute,
          channelId: REMINDER_CHANNEL,
        },
      });
    }

    const relatedBirthdays = await db.getAllAsync<{
      id: string;
      relationship: RelatedPersonRelationship;
      name: string;
      birthday_day: number;
      birthday_month: number;
      owner_contact_id: string;
      owner_display_name: string;
      owner_first_name: string | null;
    }>(
      `SELECT r.id, r.relationship, r.name, r.birthday_day, r.birthday_month,
              p.contact_id AS owner_contact_id,
              c.display_name AS owner_display_name,
              c.first_name AS owner_first_name
       FROM related_people r
       JOIN person_profiles p ON p.id = r.profile_id
       JOIN contacts c ON c.id = p.contact_id
       WHERE r.linked_contact_id IS NULL
         AND r.birthday_day IS NOT NULL
         AND r.birthday_month IS NOT NULL`,
    );

    for (const row of relatedBirthdays) {
      const copy = relatedBirthdayNotificationCopy({
        relatedName: row.name,
        relationship: row.relationship,
        ownerDisplayName: row.owner_display_name,
        ownerFirstName: row.owner_first_name,
      });

      await Notifications.scheduleNotificationAsync({
        identifier: `${ID_PREFIX}related-birthday:${row.id}`,
        content: {
          title: copy.title,
          body: copy.body,
          data: {
            type: 'birthday',
            contactId: row.owner_contact_id,
          } satisfies NotificationPayload,
          ...(Platform.OS === 'android' ? { channelId: REMINDER_CHANNEL } : {}),
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.YEARLY,
          month: row.birthday_month - 1,
          day: row.birthday_day,
          hour,
          minute,
          channelId: REMINDER_CHANNEL,
        },
      });
    }
  }

  if (prefs.anniversaries) {
    const currentYear = new Date().getFullYear();
    const anniversaries = await db.getAllAsync<{
      contact_id: string;
      display_name: string;
      first_met_date: string;
    }>(
      `SELECT p.contact_id, c.display_name, p.first_met_date
       FROM person_profiles p
       JOIN contacts c ON c.id = p.contact_id
       WHERE p.first_met_date IS NOT NULL
         AND CAST(strftime('%Y', p.first_met_date) AS INTEGER) < ?`,
      currentYear,
    );

    for (const row of anniversaries) {
      const metDate = parseStoredDate(row.first_met_date);
      if (!metDate) continue;

      await Notifications.scheduleNotificationAsync({
        identifier: `${ID_PREFIX}anniversary:${row.contact_id}`,
        content: {
          title: `Anniversary with ${row.display_name} today`,
          body: 'You first met on this day. A nice moment to reconnect.',
          data: {
            type: 'anniversary',
            contactId: row.contact_id,
          } satisfies NotificationPayload,
          ...(Platform.OS === 'android' ? { channelId: REMINDER_CHANNEL } : {}),
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.YEARLY,
          month: metDate.getMonth(),
          day: metDate.getDate(),
          hour,
          minute,
          channelId: REMINDER_CHANNEL,
        },
      });
    }
  }

  if (prefs.checkIns) {
    const profiles = await db.getAllAsync<{
      profile_id: string;
      contact_id: string;
      display_name: string;
      last_met_date: string | null;
      last_contacted_date: string | null;
      check_in_snoozed_until: string | null;
      check_in_muted: number;
      created_at: string;
    }>(
      `SELECT p.id as profile_id, p.contact_id, c.display_name, p.last_met_date,
              p.last_contacted_date, p.check_in_snoozed_until, p.check_in_muted, p.created_at
       FROM person_profiles p
       JOIN contacts c ON c.id = p.contact_id`,
    );

    for (const row of profiles) {
      if (row.check_in_muted === 1) continue;

      const triggerDate = nextCheckInDate(
        row.last_met_date,
        row.created_at,
        checkInMonths,
        hour,
        minute,
        {
          lastContactedDate: row.last_contacted_date,
          snoozedUntil: row.check_in_snoozed_until,
        },
      );
      if (!scheduleDateTrigger(triggerDate)) continue;

      await Notifications.scheduleNotificationAsync({
        identifier: `${ID_PREFIX}checkin:${row.profile_id}`,
        content: {
          title: `Maybe reach out to ${row.display_name}`,
          body: "It's been a while since you last met.",
          data: {
            type: 'checkin',
            contactId: row.contact_id,
          } satisfies NotificationPayload,
          ...(Platform.OS === 'android' ? { channelId: REMINDER_CHANNEL } : {}),
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: triggerDate,
          channelId: REMINDER_CHANNEL,
        },
      });
    }
  }

  const followUps = await db.getAllAsync<{
    id: string;
    description: string;
    due_date: string | null;
    contact_id: string;
    display_name: string;
  }>(
    `SELECT f.id, f.description, f.due_date, p.contact_id, c.display_name
     FROM follow_ups f
     JOIN person_profiles p ON p.id = f.profile_id
     JOIN contacts c ON c.id = p.contact_id
     WHERE f.reminder_scheduled = 1 AND f.completed = 0 AND f.due_date IS NOT NULL`,
  );

  for (const row of followUps) {
    const dueDate = parseStoredDate(row.due_date ?? '');
    if (!dueDate) continue;
    const triggerDate = atPreferredTime(dueDate, hour, minute);
    if (!scheduleDateTrigger(triggerDate)) continue;

    await Notifications.scheduleNotificationAsync({
      identifier: `${ID_PREFIX}followup:${row.id}`,
      content: {
        title: `Follow-up with ${row.display_name}`,
        body: row.description.trim() || 'Something you wanted to remember.',
        data: {
          type: 'followup',
          contactId: row.contact_id,
        } satisfies NotificationPayload,
        ...(Platform.OS === 'android' ? { channelId: REMINDER_CHANNEL } : {}),
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: triggerDate,
        channelId: REMINDER_CHANNEL,
      },
    });
  }

  if (await todayStillHasReminders()) {
    const nudgeTimes = dailyNudgeTimes(new Date(), hour, minute);
    for (const [index, nudgeDate] of nudgeTimes.entries()) {
      if (!scheduleDateTrigger(nudgeDate)) continue;

      await Notifications.scheduleNotificationAsync({
        identifier: `${ID_PREFIX}today-nudge:${index + 1}`,
        content: {
          title: 'A few reminders are still open',
          body: 'Worth a look before the day ends.',
          data: { type: 'today_nudge' } satisfies NotificationPayload,
          ...(Platform.OS === 'android' ? { channelId: REMINDER_CHANNEL } : {}),
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: nudgeDate,
          channelId: REMINDER_CHANNEL,
        },
      });
    }
  }

  const returnPlan = await buildReturnSchedulingPlan();
  if (returnPlan) {
    for (const item of returnPlan.items) {
      const copy = returnNotificationCopy(item.kind, item.contactName);
      const data: ReturnNotificationPayload = {
        type: 'return',
        kind: item.kind,
        destination: item.destination,
        ...(item.contactId ? { contactId: item.contactId } : {}),
      };

      await Notifications.scheduleNotificationAsync({
        identifier: returnKindToIdentifier(item.kind),
        content: {
          title: copy.title,
          body: copy.body,
          data,
          ...(Platform.OS === 'android' ? { channelId: REMINDER_CHANNEL } : {}),
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: item.triggerAt,
          channelId: REMINDER_CHANNEL,
        },
      });
    }
  }
}

export async function getScheduledNotificationCount(): Promise<number> {
  if (isExpoGo()) return 0;
  try {
    const Notifications = await getNotificationsModule();
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    return scheduled.filter((item) => item.identifier.startsWith(ID_PREFIX)).length;
  } catch {
    return 0;
  }
}
