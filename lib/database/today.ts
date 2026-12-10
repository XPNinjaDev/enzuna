import { getDatabase, getCheckInIntervalMonths } from '@/lib/database';
import { getDismissedKeysForToday, isFollowUpHiddenFromToday } from '@/lib/database/today-dismissals';
import type { RelatedPersonRelationship } from '@/lib/database/types';
import {
  relatedBirthdayContextLabel,
  shortContactName,
} from '@/lib/notifications/related-birthday-copy';
import {
  checkInReferenceDate,
  dateToIso,
  isCheckInDue,
  isCheckInSnoozed,
  monthsSince,
  todayIsoDate,
} from '@/lib/utils/dates';
import {
  hasMeaningfulDetailCounts,
  type MeaningfulDetailCounts,
} from '@/lib/walkthrough/meaningful-details';

type ContactNameFields = {
  firstName: string | null;
  middleName: string | null;
  lastName: string | null;
};

export type TodayBirthday = ContactNameFields & {
  /** Unique Today-row key: contactId for direct contacts, `related:${id}` for unlinked family/people. */
  id: string;
  contactId: string;
  displayName: string;
  birthdayDay: number;
  birthdayMonth: number;
  birthdayYear: number | null;
  /** Present for unlinked entries in a contact's Family section (e.g. "Saida's kid"). */
  relationContext?: string;
};

export type TodayAnniversary = ContactNameFields & {
  contactId: string;
  displayName: string;
  firstMetDate: string;
};

export type TodayFollowUp = ContactNameFields & {
  id: string;
  contactId: string;
  displayName: string;
  label: string;
  dueDate: string | null;
};

export type TodayCheckIn = ContactNameFields & {
  contactId: string;
  displayName: string;
  lastMetDate: string | null;
  monthsSince: number | null;
};

export type TodayFeed = {
  birthdays: TodayBirthday[];
  anniversaries: TodayAnniversary[];
  followUps: TodayFollowUp[];
  completedFollowUps: TodayFollowUp[];
  checkIns: TodayCheckIn[];
};

export async function hasMeaningfulRelationshipDetails(): Promise<boolean> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{
    profiles: number;
    related_people: number;
    life_events: number;
    preferences: number;
    follow_ups: number;
  }>(
    `SELECT
       (SELECT COUNT(*) FROM person_profiles
         WHERE first_met_date IS NOT NULL
            OR last_met_date IS NOT NULL
            OR last_contacted_date IS NOT NULL
            OR length(trim(COALESCE(how_we_met, ''))) > 0
            OR length(trim(COALESCE(last_met_note, ''))) > 0
            OR EXISTS (
              SELECT 1 FROM notes
              WHERE notes.profile_id = person_profiles.id
                AND length(trim(notes.body)) > 0
            )
       ) AS profiles,
       (SELECT COUNT(*) FROM related_people) AS related_people,
       (SELECT COUNT(*) FROM life_events) AS life_events,
       (SELECT COUNT(*) FROM preferences WHERE length(trim(value)) > 0) AS preferences,
       (SELECT COUNT(*) FROM follow_ups
         WHERE length(trim(description)) > 0 OR due_date IS NOT NULL
       ) AS follow_ups`,
  );
  if (!row) return false;
  const counts: MeaningfulDetailCounts = {
    profiles: row.profiles,
    relatedPeople: row.related_people,
    lifeEvents: row.life_events,
    preferences: row.preferences,
    followUps: row.follow_ups,
  };
  return hasMeaningfulDetailCounts(counts);
}

type ContactNameRow = {
  first_name: string | null;
  middle_name: string | null;
  last_name: string | null;
};

function mapContactNameFields(row: ContactNameRow): ContactNameFields {
  return {
    firstName: row.first_name,
    middleName: row.middle_name,
    lastName: row.last_name,
  };
}

function mapFollowUpRow(
  row: ContactNameRow & {
    id: string;
    description: string;
    due_date: string | null;
    contact_id: string;
    display_name: string;
  },
): TodayFollowUp {
  return {
    id: row.id,
    contactId: row.contact_id,
    displayName: row.display_name,
    label: row.description.trim() || 'Follow-up',
    dueDate: row.due_date,
    ...mapContactNameFields(row),
  };
}

export async function getTodayFeed(): Promise<TodayFeed> {
  const db = await getDatabase();
  const now = new Date();
  const todayDay = now.getDate();
  const todayMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();
  const checkInMonths = await getCheckInIntervalMonths();
  const todayIso = todayIsoDate();

  const [
    birthdayRows,
    relatedBirthdayRows,
    anniversaryRows,
    followUpRows,
    completedFollowUpRows,
    profileRows,
  ] = await Promise.all([
    db.getAllAsync<
      ContactNameRow & {
        contact_id: string;
        display_name: string;
        birthday_day: number;
        birthday_month: number;
        birthday_year: number | null;
      }
    >(
      `SELECT c.id as contact_id, c.display_name, c.first_name, c.middle_name, c.last_name,
              c.birthday_day, c.birthday_month, c.birthday_year
       FROM contacts c
       WHERE c.birthday_day = ?
         AND c.birthday_month = ?
       ORDER BY c.display_name COLLATE NOCASE ASC`,
      todayDay,
      todayMonth,
    ),
    db.getAllAsync<{
      id: string;
      relationship: RelatedPersonRelationship;
      name: string;
      birthday_day: number;
      birthday_month: number;
      birthday_year: number | null;
      owner_contact_id: string;
      owner_display_name: string;
      owner_first_name: string | null;
    }>(
      `SELECT r.id, r.relationship, r.name,
              r.birthday_day, r.birthday_month, r.birthday_year,
              p.contact_id AS owner_contact_id,
              c.display_name AS owner_display_name,
              c.first_name AS owner_first_name
       FROM related_people r
       JOIN person_profiles p ON p.id = r.profile_id
       JOIN contacts c ON c.id = p.contact_id
       WHERE r.linked_contact_id IS NULL
         AND r.birthday_day = ?
         AND r.birthday_month = ?
       ORDER BY r.name COLLATE NOCASE ASC`,
      todayDay,
      todayMonth,
    ),
    db.getAllAsync<
      ContactNameRow & {
        contact_id: string;
        display_name: string;
        first_met_date: string;
      }
    >(
      `SELECT p.contact_id, c.display_name, c.first_name, c.middle_name, c.last_name,
              p.first_met_date
       FROM person_profiles p
       JOIN contacts c ON c.id = p.contact_id
       WHERE p.first_met_date IS NOT NULL
         AND CAST(strftime('%d', p.first_met_date) AS INTEGER) = ?
         AND CAST(strftime('%m', p.first_met_date) AS INTEGER) = ?
         AND CAST(strftime('%Y', p.first_met_date) AS INTEGER) < ?
       ORDER BY c.display_name COLLATE NOCASE ASC`,
      todayDay,
      todayMonth,
      currentYear,
    ),
    db.getAllAsync<
      ContactNameRow & {
        id: string;
        description: string;
        due_date: string;
        contact_id: string;
        display_name: string;
      }
    >(
      `SELECT f.id, f.description, f.due_date, p.contact_id, c.display_name,
              c.first_name, c.middle_name, c.last_name
       FROM follow_ups f
       JOIN person_profiles p ON p.id = f.profile_id
       JOIN contacts c ON c.id = p.contact_id
       WHERE f.completed = 0
         AND f.due_date IS NOT NULL
         AND f.due_date <= ?
       ORDER BY f.due_date ASC`,
      todayIso,
    ),
    db.getAllAsync<
      ContactNameRow & {
        id: string;
        description: string;
        due_date: string | null;
        contact_id: string;
        display_name: string;
      }
    >(
      `SELECT f.id, f.description, f.due_date, p.contact_id, c.display_name,
              c.first_name, c.middle_name, c.last_name
       FROM today_dismissals d
       JOIN follow_ups f ON f.id = d.item_key
       JOIN person_profiles p ON p.id = f.profile_id
       JOIN contacts c ON c.id = p.contact_id
       WHERE d.kind = 'followup_done'
         AND d.dismissed_on = ?
       ORDER BY d.created_at DESC`,
      todayIso,
    ),
    db.getAllAsync<
      ContactNameRow & {
        contact_id: string;
        display_name: string;
        last_met_date: string | null;
        last_contacted_date: string | null;
        check_in_snoozed_until: string | null;
        check_in_muted: number;
        created_at: string;
      }
    >(
      `SELECT p.contact_id, c.display_name, c.first_name, c.middle_name, c.last_name,
              p.last_met_date, p.last_contacted_date, p.check_in_snoozed_until, p.check_in_muted,
              p.created_at
       FROM person_profiles p
       JOIN contacts c ON c.id = p.contact_id
       ORDER BY c.display_name COLLATE NOCASE ASC`,
    ),
  ]);

  const birthdays: TodayBirthday[] = [
    ...birthdayRows.map((row) => ({
      id: row.contact_id,
      contactId: row.contact_id,
      displayName: row.display_name,
      birthdayDay: row.birthday_day,
      birthdayMonth: row.birthday_month,
      birthdayYear: row.birthday_year,
      ...mapContactNameFields(row),
    })),
    ...relatedBirthdayRows.map((row) => {
      const ownerShort = shortContactName(row.owner_first_name, row.owner_display_name);
      const relationContext = relatedBirthdayContextLabel(row.relationship, ownerShort);
      const trimmedName = row.name.trim();
      return {
        id: `related:${row.id}`,
        contactId: row.owner_contact_id,
        displayName: trimmedName || relationContext,
        firstName: trimmedName || null,
        middleName: null,
        lastName: null,
        birthdayDay: row.birthday_day,
        birthdayMonth: row.birthday_month,
        birthdayYear: row.birthday_year,
        relationContext: trimmedName ? relationContext : undefined,
      };
    }),
  ].sort((a, b) => a.displayName.localeCompare(b.displayName, undefined, { sensitivity: 'base' }));

  const anniversaries: TodayAnniversary[] = anniversaryRows.map((row) => ({
    contactId: row.contact_id,
    displayName: row.display_name,
    firstMetDate: row.first_met_date,
    ...mapContactNameFields(row),
  }));

  const followUps: TodayFollowUp[] = followUpRows.map(mapFollowUpRow).sort((a, b) => {
    const aKey = a.dueDate ?? '9999';
    const bKey = b.dueDate ?? '9999';
    return aKey.localeCompare(bKey);
  });

  const completedFollowUps: TodayFollowUp[] = completedFollowUpRows.map(mapFollowUpRow);

  const dismissed = await getDismissedKeysForToday();

  const visibleBirthdays = birthdays.filter(
    (item) => !dismissed.birthday.has(item.id),
  );

  const visibleAnniversaries = anniversaries.filter(
    (item) => !dismissed.anniversary.has(item.contactId),
  );

  const visibleFollowUps = followUps.filter(
    (item) => !isFollowUpHiddenFromToday(item.id, dismissed),
  );

  const visibleBirthdayIds = new Set(
    visibleBirthdays.filter((b) => !b.relationContext).map((b) => b.contactId),
  );
  const visibleAnniversaryIds = new Set(visibleAnniversaries.map((a) => a.contactId));
  const visibleFollowUpIds = new Set(visibleFollowUps.map((f) => f.contactId));

  const checkIns: TodayCheckIn[] = profileRows
    .filter((row) => {
      if (visibleBirthdayIds.has(row.contact_id)) return false;
      if (visibleAnniversaryIds.has(row.contact_id)) return false;
      if ((row.check_in_muted ?? 0) === 1) return false;
      if (isCheckInSnoozed(row.check_in_snoozed_until)) return false;
      return isCheckInDue(
        row.last_met_date,
        row.created_at,
        checkInMonths,
        now,
        row.last_contacted_date,
      );
    })
    .filter((row) => !visibleFollowUpIds.has(row.contact_id))
    .map((row) => {
      const referenceDate = checkInReferenceDate(
        row.last_met_date,
        row.last_contacted_date,
        row.created_at,
      );
      const referenceIso = referenceDate ? dateToIso(referenceDate) : null;
      return {
        contactId: row.contact_id,
        displayName: row.display_name,
        lastMetDate: row.last_met_date,
        monthsSince: monthsSince(referenceIso),
        ...mapContactNameFields(row),
      };
    });

  return {
    birthdays: visibleBirthdays,
    anniversaries: visibleAnniversaries,
    followUps: visibleFollowUps,
    completedFollowUps,
    checkIns,
  };
}

export async function getTodayCheckInContactIds(): Promise<Set<string>> {
  const { checkIns } = await getTodayFeed();
  return new Set(checkIns.map((item) => item.contactId));
}
