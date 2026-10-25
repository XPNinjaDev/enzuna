import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Avatar } from '@/components/ui/Avatar';
import { CheckInLaterSheet } from '@/components/ui/CheckInLaterSheet';
import {
  CompletedFollowUpList,
  type CompletedFollowUpListItem,
} from '@/components/ui/CompletedFollowUpList';
import { FollowUpDoneToggle, FollowUpLaterButton } from '@/components/ui/FollowUpDoneToggle';
import { FollowUpLaterSheet } from '@/components/ui/FollowUpLaterSheet';
import { CollapsibleSubSection } from '@/components/ui/SectionCard';
import { Card, PlaceholderText, Screen, ScreenHeader } from '@/components/ui/Screen';
import { theme } from '@/constants/theme';
import { useDatabase } from '@/contexts/DatabaseContext';
import { getCheckInIntervalMonths } from '@/lib/database';
import {
  completeTodayFollowUp,
  dismissTodayAnniversary,
  dismissTodayBirthday,
  reopenTodayFollowUp,
  snoozeFollowUp,
} from '@/lib/database/today-dismissals';
import { rescheduleNotificationsInBackground } from '@/lib/notifications';
import {
  deleteFollowUp,
  logReachedOut,
  setCheckInMuted,
  snoozeCheckIn,
} from '@/lib/database/profiles';
import {
  getTodayFeed,
  hasMeaningfulRelationshipDetails,
  type TodayAnniversary,
  type TodayBirthday,
  type TodayCheckIn,
  type TodayFeed,
  type TodayFollowUp,
} from '@/lib/database/today';
import { subscribeTodayFeedInvalidation } from '@/lib/today-feed-invalidation';
import { WALKTHROUGH_COPY } from '@/lib/walkthrough/copy';
import {
  ageFromBirthYear,
  formatBirthdayHeader,
  formatFollowUpDue,
  isoToDate,
  yearsSinceIsoDate,
} from '@/lib/utils/dates';

function formatTodayDate() {
  return new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

function TodayRow({
  name,
  firstName,
  middleName,
  lastName,
  meta,
  badge,
  onPress,
  onDismiss,
}: {
  name: string;
  firstName?: string | null;
  middleName?: string | null;
  lastName?: string | null;
  meta: string;
  badge?: React.ReactNode;
  onPress: () => void;
  onDismiss: () => void;
}) {
  return (
    <View style={styles.row}>
      <Pressable style={styles.rowMain} onPress={onPress}>
        <Avatar
          name={name}
          firstName={firstName}
          middleName={middleName}
          lastName={lastName}
          size="md"
        />
        <View style={styles.rowText}>
          <Text style={styles.rowName}>{name}</Text>
          <View style={styles.metaRow}>
            <Text style={styles.rowMeta}>{meta}</Text>
            {badge}
          </View>
        </View>
      </Pressable>
      <Pressable
        onPress={onDismiss}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={`Dismiss reminder for ${name}`}
        style={({ pressed }) => [styles.dismissButton, pressed && styles.buttonPressed]}>
        <Text style={styles.dismissLabel}>Dismiss</Text>
      </Pressable>
    </View>
  );
}

function FeedSection({
  title,
  children,
  empty,
}: {
  title: string;
  children: React.ReactNode;
  empty?: boolean;
}) {
  if (empty) return null;
  return (
    <Card>
      <Text style={styles.cardTitle}>{title}</Text>
      {children}
    </Card>
  );
}

function BirthdayRows({
  items,
  onOpen,
  onDismiss,
}: {
  items: TodayBirthday[];
  onOpen: (contactId: string) => void;
  onDismiss: (contactId: string) => void;
}) {
  return (
    <View style={styles.rowList}>
      {items.map((item, index) => {
        const birthday = formatBirthdayHeader(
          item.birthdayDay,
          item.birthdayMonth,
          item.birthdayYear,
        );
        const age = ageFromBirthYear(item.birthdayYear);
        const meta = age != null ? `${birthday} · ${age}y` : (birthday ?? 'Birthday today');
        return (
          <View key={item.contactId}>
            {index > 0 ? <View style={styles.rowDivider} /> : null}
            <TodayRow
              name={item.displayName}
              firstName={item.firstName}
              middleName={item.middleName}
              lastName={item.lastName}
              meta={meta}
              onPress={() => onOpen(item.contactId)}
              onDismiss={() => onDismiss(item.contactId)}
            />
          </View>
        );
      })}
    </View>
  );
}

function AnniversaryRows({
  items,
  onOpen,
  onDismiss,
}: {
  items: TodayAnniversary[];
  onOpen: (contactId: string) => void;
  onDismiss: (contactId: string) => void;
}) {
  return (
    <View style={styles.rowList}>
      {items.map((item, index) => {
        const date = isoToDate(item.firstMetDate);
        const header = date
          ? formatBirthdayHeader(date.getDate(), date.getMonth() + 1, null)
          : null;
        const years = yearsSinceIsoDate(item.firstMetDate);
        const meta =
          years != null && header ? `${header} · ${years}y` : (header ?? 'Anniversary today');
        return (
          <View key={item.contactId}>
            {index > 0 ? <View style={styles.rowDivider} /> : null}
            <TodayRow
              name={item.displayName}
              firstName={item.firstName}
              middleName={item.middleName}
              lastName={item.lastName}
              meta={meta}
              onPress={() => onOpen(item.contactId)}
              onDismiss={() => onDismiss(item.contactId)}
            />
          </View>
        );
      })}
    </View>
  );
}

function sortFollowUps(items: TodayFollowUp[]): TodayFollowUp[] {
  return [...items].sort((a, b) => {
    const aKey = a.dueDate ?? '9999';
    const bKey = b.dueDate ?? '9999';
    return aKey.localeCompare(bKey);
  });
}

function toCompletedFollowUpListItem(item: TodayFollowUp): CompletedFollowUpListItem {
  return {
    id: item.id,
    displayName: item.displayName,
    firstName: item.firstName,
    middleName: item.middleName,
    lastName: item.lastName,
    label: item.label,
  };
}

function FollowUpRow({
  item,
  onOpen,
  onComplete,
  onLater,
}: {
  item: TodayFollowUp;
  onOpen: (contactId: string) => void;
  onComplete: (item: TodayFollowUp) => void;
  onLater: (item: TodayFollowUp) => void;
}) {
  return (
    <View style={styles.row}>
      <Pressable style={styles.rowMain} onPress={() => onOpen(item.contactId)}>
        <Avatar
          name={item.displayName}
          firstName={item.firstName}
          middleName={item.middleName}
          lastName={item.lastName}
          size="md"
        />
        <View style={styles.rowText}>
          <Text style={styles.rowName}>{item.displayName}</Text>
          <Text style={styles.rowMeta}>{`${item.label} · ${formatFollowUpDue(item.dueDate)}`}</Text>
        </View>
      </Pressable>
      <View style={styles.followUpActions}>
        <FollowUpDoneToggle
          completed={false}
          onToggle={() => onComplete(item)}
          accessibilityLabel={`Mark follow-up for ${item.displayName} as done`}
        />
        <FollowUpLaterButton
          onPress={() => onLater(item)}
          accessibilityLabel={`Later for ${item.displayName}`}
        />
      </View>
    </View>
  );
}

function FollowUpRows({
  items,
  onOpen,
  onComplete,
  onLater,
}: {
  items: TodayFollowUp[];
  onOpen: (contactId: string) => void;
  onComplete: (item: TodayFollowUp) => void;
  onLater: (item: TodayFollowUp) => void;
}) {
  return (
    <View style={styles.rowList}>
      {items.map((item, index) => (
        <View key={item.id}>
          {index > 0 ? <View style={styles.rowDivider} /> : null}
          <FollowUpRow item={item} onOpen={onOpen} onComplete={onComplete} onLater={onLater} />
        </View>
      ))}
    </View>
  );
}

function formatCheckInMeta(item: TodayCheckIn): string {
  if (item.monthsSince == null) return 'Never logged a meetup';
  if (item.monthsSince === 0) return 'Last in touch recently';
  if (item.monthsSince === 1) return 'Last in touch 1 month ago';
  return `Last in touch ${item.monthsSince} months ago`;
}

function CheckInRow({
  item,
  onOpen,
  onReachedOut,
  onLater,
}: {
  item: TodayCheckIn;
  onOpen: (contactId: string) => void;
  onReachedOut: (contactId: string) => void;
  onLater: (item: TodayCheckIn) => void;
}) {
  return (
    <View style={styles.row}>
      <Pressable style={styles.rowMain} onPress={() => onOpen(item.contactId)}>
        <Avatar
          name={item.displayName}
          firstName={item.firstName}
          middleName={item.middleName}
          lastName={item.lastName}
          size="md"
        />
        <View style={styles.rowText}>
          <Text style={styles.rowName}>{item.displayName}</Text>
          <Text style={styles.rowMeta}>{formatCheckInMeta(item)}</Text>
        </View>
      </Pressable>
      <View style={styles.checkInActions}>
        <Pressable
          onPress={() => onReachedOut(item.contactId)}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`Reached out to ${item.displayName}`}
          style={({ pressed }) => [styles.reachedOutButton, pressed && styles.buttonPressed]}>
          <Text style={styles.reachedOutLabel}>Reached out</Text>
        </Pressable>
        <Pressable
          onPress={() => onLater(item)}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`Later for ${item.displayName}`}
          style={({ pressed }) => [styles.laterButton, pressed && styles.buttonPressed]}>
          <Text style={styles.laterLabel}>Later</Text>
        </Pressable>
      </View>
    </View>
  );
}

function CheckInRows({
  items,
  onOpen,
  onReachedOut,
  onLater,
}: {
  items: TodayCheckIn[];
  onOpen: (contactId: string) => void;
  onReachedOut: (contactId: string) => void;
  onLater: (item: TodayCheckIn) => void;
}) {
  return (
    <View style={styles.rowList}>
      {items.map((item, index) => (
        <View key={item.contactId}>
          {index > 0 ? <View style={styles.rowDivider} /> : null}
          <CheckInRow
            item={item}
            onOpen={onOpen}
            onReachedOut={onReachedOut}
            onLater={onLater}
          />
        </View>
      ))}
    </View>
  );
}

export default function TodayScreen() {
  const router = useRouter();
  const { ready, healthy } = useDatabase();
  const [feed, setFeed] = useState<TodayFeed | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checkInMonths, setCheckInMonths] = useState(3);
  const [laterSheetItem, setLaterSheetItem] = useState<TodayCheckIn | null>(null);
  const [followUpLaterSheetItem, setFollowUpLaterSheetItem] = useState<TodayFollowUp | null>(null);
  const [hasMeaningfulDetails, setHasMeaningfulDetails] = useState(false);
  const hasLoadedOnceRef = useRef(false);
  const loadFeed = useCallback(async (options?: { silent?: boolean }) => {
    if (!options?.silent) {
      setLoading(true);
    }
    setError(null);
    try {
      const [next, hasDetails] = await Promise.all([
        getTodayFeed(),
        hasMeaningfulRelationshipDetails(),
      ]);
      setFeed(next);
      setHasMeaningfulDetails(hasDetails);
    } catch (err) {
      console.error(err);
      setError('Could not load your Today feed.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!ready) return;
      loadFeed({ silent: hasLoadedOnceRef.current });
      hasLoadedOnceRef.current = true;
    }, [ready, loadFeed]),
  );

  useFocusEffect(
    useCallback(() => {
      if (!ready) return;
      getCheckInIntervalMonths().then(setCheckInMonths).catch(console.error);
    }, [ready]),
  );

  useEffect(() => {
    if (!ready) return;
    return subscribeTodayFeedInvalidation(() => {
      loadFeed({ silent: true });
    });
  }, [ready, loadFeed]);

  function openPerson(contactId: string, options?: { followUpId?: string }) {
    router.push({
      pathname: '/person/[id]',
      params: options?.followUpId
        ? { id: contactId, openFollowUp: options.followUpId }
        : { id: contactId },
    });
  }

  function handleDismissBirthday(contactId: string) {
    setFeed((prev) =>
      prev ? { ...prev, birthdays: prev.birthdays.filter((item) => item.contactId !== contactId) } : prev,
    );
    dismissTodayBirthday(contactId).catch((err) => {
      console.error(err);
      loadFeed({ silent: true });
    });
  }

  function handleDismissAnniversary(contactId: string) {
    setFeed((prev) =>
      prev
        ? { ...prev, anniversaries: prev.anniversaries.filter((item) => item.contactId !== contactId) }
        : prev,
    );
    dismissTodayAnniversary(contactId).catch((err) => {
      console.error(err);
      loadFeed({ silent: true });
    });
  }

  function handleCompleteFollowUp(item: TodayFollowUp) {
    setFeed((prev) =>
      prev
        ? {
            ...prev,
            followUps: prev.followUps.filter((row) => row.id !== item.id),
            completedFollowUps: [item, ...prev.completedFollowUps],
          }
        : prev,
    );
    completeTodayFollowUp(item.id)
      .then(() => rescheduleNotificationsInBackground())
      .catch((err) => {
        console.error(err);
        loadFeed({ silent: true });
      });
  }

  function handleOpenFollowUpLaterSheet(item: TodayFollowUp) {
    setFollowUpLaterSheetItem(item);
  }

  function removeFollowUpFromFeed(followUpId: string) {
    setFeed((prev) =>
      prev
        ? {
            ...prev,
            followUps: prev.followUps.filter((row) => row.id !== followUpId),
            completedFollowUps: prev.completedFollowUps.filter((row) => row.id !== followUpId),
          }
        : prev,
    );
  }

  function handleDeleteFollowUp() {
    if (!followUpLaterSheetItem) return;
    const item = followUpLaterSheetItem;
    setFollowUpLaterSheetItem(null);
    removeFollowUpFromFeed(item.id);
    deleteFollowUp(item.id)
      .then(() => rescheduleNotificationsInBackground())
      .catch((err) => {
        console.error(err);
        loadFeed({ silent: true });
      });
  }

  function handleSnoozeFollowUpTomorrow() {
    if (!followUpLaterSheetItem) return;
    const item = followUpLaterSheetItem;
    setFollowUpLaterSheetItem(null);
    removeFollowUpFromFeed(item.id);
    snoozeFollowUp(item.id, 1)
      .then(() => rescheduleNotificationsInBackground())
      .catch((err) => {
        console.error(err);
        loadFeed({ silent: true });
      });
  }

  function handleReopenFollowUp(item: TodayFollowUp) {
    setFeed((prev) =>
      prev
        ? {
            ...prev,
            followUps: sortFollowUps([...prev.followUps, item]),
            completedFollowUps: prev.completedFollowUps.filter((row) => row.id !== item.id),
          }
        : prev,
    );
    reopenTodayFollowUp(item.id)
      .then(() => {
        rescheduleNotificationsInBackground();
        loadFeed({ silent: true });
      })
      .catch((err) => {
        console.error(err);
        loadFeed({ silent: true });
      });
  }

  function removeCheckInFromFeed(contactId: string) {
    setFeed((prev) =>
      prev ? { ...prev, checkIns: prev.checkIns.filter((item) => item.contactId !== contactId) } : prev,
    );
  }

  function handleReachedOut(contactId: string) {
    removeCheckInFromFeed(contactId);
    logReachedOut(contactId).catch((err) => {
      console.error(err);
      loadFeed({ silent: true });
    });
  }

  function handleOpenLaterSheet(item: TodayCheckIn) {
    setLaterSheetItem(item);
  }

  function handleSnoozeCheckIn() {
    if (!laterSheetItem) return;
    const { contactId } = laterSheetItem;
    setLaterSheetItem(null);
    removeCheckInFromFeed(contactId);
    snoozeCheckIn(contactId, checkInMonths).catch((err) => {
      console.error(err);
      loadFeed({ silent: true });
    });
  }

  function handleMuteCheckIn() {
    if (!laterSheetItem) return;
    const { contactId } = laterSheetItem;
    setLaterSheetItem(null);
    removeCheckInFromFeed(contactId);
    setCheckInMuted(contactId, true).catch((err) => {
      console.error(err);
      loadFeed({ silent: true });
    });
  }

  function onRefresh() {
    setRefreshing(true);
    loadFeed({ silent: true });
  }

  const isEmpty =
    feed != null &&
    feed.birthdays.length === 0 &&
    feed.anniversaries.length === 0 &&
    feed.followUps.length === 0 &&
    feed.checkIns.length === 0 &&
    feed.completedFollowUps.length === 0;

  return (
    <Screen edges={['top']}>
      <ScreenHeader title="Today" subtitle={formatTodayDate()} />
      <Text style={styles.subtitle}>A quiet look at who you might be thinking of.</Text>

      {!ready || loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={theme.colors.accent} />
        </View>
      ) : !healthy ? (
        <View style={styles.centered}>
          <Text style={styles.emptyTitle}>Something went wrong</Text>
          <PlaceholderText>Your local data could not be read. Try restarting the app.</PlaceholderText>
        </View>
      ) : error ? (
        <View style={styles.centered}>
          <Text style={styles.emptyTitle}>Could not load Today</Text>
          <PlaceholderText>{error}</PlaceholderText>
          <Pressable
            onPress={() => loadFeed()}
            accessibilityRole="button"
            style={({ pressed }) => [styles.retryButton, pressed && styles.buttonPressed]}>
            <Text style={styles.retryLabel}>Try again</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.accent} />
          }>
          {isEmpty ? (
            <Card>
              <Text style={styles.emptyTitle}>
                {hasMeaningfulDetails ? 'Nothing due today' : WALKTHROUGH_COPY.firstEmptyTitle}
              </Text>
              <PlaceholderText>
                {hasMeaningfulDetails
                  ? "You're all caught up."
                  : WALKTHROUGH_COPY.firstEmptyBody}
              </PlaceholderText>
              {!hasMeaningfulDetails ? (
                <Pressable
                  onPress={() => router.push('/(tabs)/people')}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.retryButton, pressed && styles.buttonPressed]}>
                  <Text style={styles.retryLabel}>Pick someone</Text>
                </Pressable>
              ) : null}
            </Card>
          ) : (
            <>
              <FeedSection title="Birthday today" empty={feed!.birthdays.length === 0}>
                <BirthdayRows
                  items={feed!.birthdays}
                  onOpen={openPerson}
                  onDismiss={handleDismissBirthday}
                />
              </FeedSection>

              <FeedSection title="Anniversary today" empty={feed!.anniversaries.length === 0}>
                <AnniversaryRows
                  items={feed!.anniversaries}
                  onOpen={openPerson}
                  onDismiss={handleDismissAnniversary}
                />
              </FeedSection>

              <FeedSection
                title="Follow-ups"
                empty={feed!.followUps.length === 0 && feed!.completedFollowUps.length === 0}>
                {feed!.followUps.length > 0 ? (
                  <FollowUpRows
                    items={feed!.followUps}
                    onOpen={openPerson}
                    onComplete={handleCompleteFollowUp}
                    onLater={handleOpenFollowUpLaterSheet}
                  />
                ) : null}
                {feed!.completedFollowUps.length > 0 ? (
                  <CollapsibleSubSection
                    title="Past follow ups"
                    count={feed!.completedFollowUps.length}>
                    <CompletedFollowUpList
                      items={feed!.completedFollowUps.map(toCompletedFollowUpListItem)}
                      onOpen={(item) => {
                        const followUp = feed!.completedFollowUps.find((row) => row.id === item.id);
                        if (followUp) {
                          openPerson(followUp.contactId, { followUpId: followUp.id });
                        }
                      }}
                      onReopen={(item) => {
                        const followUp = feed!.completedFollowUps.find((row) => row.id === item.id);
                        if (followUp) handleReopenFollowUp(followUp);
                      }}
                    />
                  </CollapsibleSubSection>
                ) : null}
              </FeedSection>

              <FeedSection title="Maybe reach out" empty={feed!.checkIns.length === 0}>
                <CheckInRows
                  items={feed!.checkIns}
                  onOpen={openPerson}
                  onReachedOut={handleReachedOut}
                  onLater={handleOpenLaterSheet}
                />
              </FeedSection>
            </>
          )}
        </ScrollView>
      )}

      <CheckInLaterSheet
        visible={laterSheetItem != null}
        displayName={laterSheetItem?.displayName ?? ''}
        firstName={laterSheetItem?.firstName}
        intervalMonths={checkInMonths}
        onSnooze={handleSnoozeCheckIn}
        onMute={handleMuteCheckIn}
        onCancel={() => setLaterSheetItem(null)}
      />

      <FollowUpLaterSheet
        visible={followUpLaterSheetItem != null}
        displayName={followUpLaterSheetItem?.displayName ?? ''}
        followUpLabel={followUpLaterSheetItem?.label ?? ''}
        onSnoozeTomorrow={handleSnoozeFollowUpTomorrow}
        onDeleteFollowUp={handleDeleteFollowUp}
        onCancel={() => setFollowUpLaterSheetItem(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  subtitle: {
    paddingHorizontal: theme.spacing[5],
    marginTop: -theme.spacing[2],
    marginBottom: theme.spacing[4],
    fontSize: theme.font.sizes.subhead,
    color: theme.colors.text.secondary,
    lineHeight: 22,
  },
  scrollContent: {
    paddingBottom: theme.spacing[8],
  },
  cardTitle: {
    fontSize: theme.font.sizes.section,
    fontWeight: theme.font.weights.semibold,
    color: theme.colors.text.primary,
    marginBottom: theme.spacing[3],
  },
  rowList: {
    marginHorizontal: -theme.spacing[1],
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing[2],
    paddingVertical: theme.spacing[2],
    paddingHorizontal: theme.spacing[1],
  },
  checkInActions: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: theme.spacing[1],
  },
  followUpActions: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: theme.spacing[1],
  },
  buttonPressed: {
    opacity: 0.7,
  },
  reachedOutButton: {
    minHeight: 36,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reachedOutLabel: {
    fontSize: theme.font.sizes.meta,
    fontWeight: theme.font.weights.semibold,
    color: theme.colors.onAccent,
  },
  laterButton: {
    minHeight: 36,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.dismiss,
    alignItems: 'center',
    justifyContent: 'center',
  },
  laterLabel: {
    fontSize: theme.font.sizes.meta,
    fontWeight: theme.font.weights.semibold,
    color: theme.colors.onAccent,
  },
  rowMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing[3],
  },
  dismissButton: {
    minHeight: 36,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dismissLabel: {
    fontSize: theme.font.sizes.meta,
    fontWeight: theme.font.weights.semibold,
    color: theme.colors.dismiss,
  },
  rowDivider: {
    height: 1,
    backgroundColor: theme.colors.border,
    marginLeft: 56,
  },
  rowText: {
    flex: 1,
    gap: 4,
  },
  rowName: {
    fontSize: theme.font.sizes.body,
    fontWeight: theme.font.weights.medium,
    color: theme.colors.text.primary,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: theme.spacing[2],
  },
  rowMeta: {
    flex: 1,
    fontSize: theme.font.sizes.meta,
    color: theme.colors.text.secondary,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: theme.spacing[6],
    gap: theme.spacing[2],
  },
  emptyTitle: {
    fontSize: theme.font.sizes.section,
    fontWeight: theme.font.weights.semibold,
    color: theme.colors.text.primary,
    marginBottom: theme.spacing[1],
  },
  retryButton: {
    marginTop: theme.spacing[2],
    minHeight: 44,
    paddingHorizontal: theme.spacing[5],
    paddingVertical: 12,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryLabel: {
    color: theme.colors.onAccent,
    fontSize: theme.font.sizes.body,
    fontWeight: theme.font.weights.semibold,
  },
});
