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

import { ReminderBadge } from '@/components/ui/Buttons';
import { Avatar } from '@/components/ui/Avatar';
import { Card, PlaceholderText, Screen, ScreenHeader } from '@/components/ui/Screen';
import { theme } from '@/constants/theme';
import { useDatabase } from '@/contexts/DatabaseContext';
import {
  dismissTodayBirthday,
  dismissTodayCheckIn,
  dismissTodayFollowUp,
  dismissTodayLifeEvent,
} from '@/lib/database/today-dismissals';
import {
  getTodayFeed,
  type TodayBirthday,
  type TodayCheckIn,
  type TodayFeed,
  type TodayFollowUp,
} from '@/lib/database/today';
import { subscribeTodayFeedInvalidation } from '@/lib/today-feed-invalidation';
import {
  ageFromBirthYear,
  formatBirthdayHeader,
  formatFollowUpDue,
  formatLastMet,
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
  meta,
  badge,
  onPress,
  onDismiss,
}: {
  name: string;
  meta: string;
  badge?: React.ReactNode;
  onPress: () => void;
  onDismiss: () => void;
}) {
  return (
    <View style={styles.row}>
      <Pressable style={styles.rowMain} onPress={onPress}>
        <Avatar name={name} size="md" />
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
        style={styles.dismissButton}>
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

function FollowUpRows({
  items,
  onOpen,
  onDismiss,
}: {
  items: TodayFollowUp[];
  onOpen: (contactId: string) => void;
  onDismiss: (item: TodayFollowUp) => void;
}) {
  return (
    <View style={styles.rowList}>
      {items.map((item, index) => (
        <View key={`${item.kind}:${item.id}`}>
          {index > 0 ? <View style={styles.rowDivider} /> : null}
          <TodayRow
            name={item.displayName}
            meta={`${item.label} · ${formatFollowUpDue(item.dueDate)}`}
            onPress={() => onOpen(item.contactId)}
            onDismiss={() => onDismiss(item)}
          />
        </View>
      ))}
    </View>
  );
}

function CheckInRows({
  items,
  onOpen,
  onDismiss,
}: {
  items: TodayCheckIn[];
  onOpen: (contactId: string) => void;
  onDismiss: (contactId: string) => void;
}) {
  return (
    <View style={styles.rowList}>
      {items.map((item, index) => {
        const lastMet = formatLastMet(item.lastMetDate);
        const meta = lastMet ? `Last met ${lastMet}` : 'Never logged a meetup';
        return (
          <View key={item.contactId}>
            {index > 0 ? <View style={styles.rowDivider} /> : null}
            <TodayRow
              name={item.displayName}
              meta={meta}
              badge={<ReminderBadge kind="checkin" />}
              onPress={() => onOpen(item.contactId)}
              onDismiss={() => onDismiss(item.contactId)}
            />
          </View>
        );
      })}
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
  const hasLoadedOnceRef = useRef(false);
  const loadFeed = useCallback(async (options?: { silent?: boolean }) => {
    if (!options?.silent) {
      setLoading(true);
    }
    setError(null);
    try {
      const next = await getTodayFeed();
      setFeed(next);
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

  useEffect(() => {
    if (!ready) return;
    return subscribeTodayFeedInvalidation(() => {
      loadFeed({ silent: true });
    });
  }, [ready, loadFeed]);

  function openPerson(contactId: string) {
    router.push({ pathname: '/person/[id]', params: { id: contactId } });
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

  function handleDismissFollowUp(item: TodayFollowUp) {
    setFeed((prev) =>
      prev ? { ...prev, followUps: prev.followUps.filter((row) => row.id !== item.id) } : prev,
    );
    const dismiss =
      item.kind === 'followup'
        ? dismissTodayFollowUp(item.id)
        : dismissTodayLifeEvent(item.id);
    dismiss.catch((err) => {
      console.error(err);
      loadFeed({ silent: true });
    });
  }

  function handleDismissCheckIn(contactId: string) {
    setFeed((prev) =>
      prev ? { ...prev, checkIns: prev.checkIns.filter((item) => item.contactId !== contactId) } : prev,
    );
    dismissTodayCheckIn(contactId).catch((err) => {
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
    feed.followUps.length === 0 &&
    feed.checkIns.length === 0;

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
          <Pressable onPress={() => loadFeed()} style={styles.retryButton}>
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
              <Text style={styles.emptyTitle}>Nothing due today</Text>
              <PlaceholderText>You're all caught up. Enjoy the calm.</PlaceholderText>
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

              <FeedSection title="Follow-ups" empty={feed!.followUps.length === 0}>
                <FollowUpRows
                  items={feed!.followUps}
                  onOpen={openPerson}
                  onDismiss={handleDismissFollowUp}
                />
              </FeedSection>

              <FeedSection title="Maybe reach out" empty={feed!.checkIns.length === 0}>
                <CheckInRows
                  items={feed!.checkIns}
                  onOpen={openPerson}
                  onDismiss={handleDismissCheckIn}
                />
              </FeedSection>
            </>
          )}
        </ScrollView>
      )}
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
  rowMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing[3],
  },
  dismissButton: {
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[1],
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.border,
  },
  dismissLabel: {
    fontSize: theme.font.sizes.caption,
    fontWeight: theme.font.weights.medium,
    color: theme.colors.text.secondary,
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
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[2],
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.accentSoft,
  },
  retryLabel: {
    color: theme.colors.accent,
    fontWeight: theme.font.weights.medium,
  },
});
