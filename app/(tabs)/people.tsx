import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { ReminderBadge } from '@/components/ui/Buttons';
import { Avatar } from '@/components/ui/Avatar';
import { Screen, ScreenHeader } from '@/components/ui/Screen';
import { SortPills } from '@/components/ui/SortPills';
import { theme } from '@/constants/theme';
import {
  getPeopleList,
  syncContactsFromDevice,
  type PeopleListItem,
  type SortMode,
} from '@/lib/database/contacts';
import { trackContactSyncCompleted } from '@/lib/analytics/events';
import { getTodayCheckInContactIds } from '@/lib/database/today';
import { subscribeTodayFeedInvalidation } from '@/lib/today-feed-invalidation';
import { rescheduleNotificationsInBackground } from '@/lib/notifications';
import {
  formatBirthdayMeta,
  formatLastInTouch,
  isBirthdayThisWeek,
} from '@/lib/utils/dates';

const SYNC_THROTTLE_MS = 30_000;

const SORT_OPTIONS: { value: SortMode; label: string }[] = [
  { value: 'az', label: 'A–Z' },
  { value: 'last_met', label: 'Last in touch' },
  { value: 'recent', label: 'Recently updated' },
];

function PeopleRowMeta({
  person,
  showCheckIn,
}: {
  person: PeopleListItem;
  showCheckIn: boolean;
}) {
  const lastInTouch = formatLastInTouch(person.lastMetDate, person.lastContactedDate);
  const birthdayMeta = formatBirthdayMeta(
    person.birthdayDay,
    person.birthdayMonth,
    person.birthdayYear,
  );
  const showBirthday = isBirthdayThisWeek(person.birthdayDay, person.birthdayMonth);

  const metaParts: string[] = [];
  if (lastInTouch) metaParts.push(`Last in touch ${lastInTouch}`);
  else if (person.phone) metaParts.push(person.phone);
  else if (birthdayMeta) metaParts.push(birthdayMeta);

  return (
    <View style={styles.metaRow}>
      {metaParts.length > 0 ? <Text style={styles.rowMeta}>{metaParts.join(' · ')}</Text> : null}
      {(showBirthday || showCheckIn) && (
        <View style={styles.badges}>
          {showBirthday ? <ReminderBadge kind="birthday" /> : null}
          {showCheckIn ? <ReminderBadge kind="checkin" /> : null}
        </View>
      )}
    </View>
  );
}

export default function PeopleScreen() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortMode>('az');
  const [people, setPeople] = useState<PeopleListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [checkInContactIds, setCheckInContactIds] = useState<Set<string>>(() => new Set());
  const hasCachedData = useRef(false);
  const isFirstSortEffect = useRef(true);
  const lastSyncedAtRef = useRef(0);
  const isSyncingRef = useRef(false);

  const loadCheckInContactIds = useCallback(async () => {
    try {
      const ids = await getTodayCheckInContactIds();
      setCheckInContactIds(ids);
    } catch (error) {
      console.error(error);
    }
  }, []);

  const refreshList = useCallback(async (nextSort: SortMode) => {
    const rows = await getPeopleList(nextSort);
    setPeople(rows);
    return rows;
  }, []);

  const syncFromDevice = useCallback(
    async (nextSort: SortMode, options?: { force?: boolean }) => {
      const force = options?.force ?? false;

      if (isSyncingRef.current && !force) return;
      if (!force && Date.now() - lastSyncedAtRef.current < SYNC_THROTTLE_MS) return;

      isSyncingRef.current = true;
      setSyncing(true);
      try {
        const result = await syncContactsFromDevice();
        if (result.permissionDenied) {
          setPermissionDenied(true);
          if (!hasCachedData.current) {
            setPeople([]);
          }
          return;
        }
        setPermissionDenied(false);
        if (result.syncedCount > 0) {
          trackContactSyncCompleted(result.syncedCount);
        }
        if (result.deletedCount > 0) {
          rescheduleNotificationsInBackground();
        }
        const rows = await refreshList(nextSort);
        hasCachedData.current = rows.length > 0;
      } catch (error) {
        console.error(error);
      } finally {
        lastSyncedAtRef.current = Date.now();
        isSyncingRef.current = false;
        setSyncing(false);
        setLoading(false);
      }
    },
    [refreshList],
  );

  const onRefresh = useCallback(() => {
    syncFromDevice(sort, { force: true });
  }, [syncFromDevice, sort]);

  useFocusEffect(
    useCallback(() => {
      loadCheckInContactIds();
      syncFromDevice(sort);
    }, [loadCheckInContactIds, syncFromDevice, sort]),
  );

  useEffect(() => {
    return subscribeTodayFeedInvalidation(loadCheckInContactIds);
  }, [loadCheckInContactIds]);

  useEffect(() => {
    async function init() {
      try {
        const cached = await refreshList('az');
        hasCachedData.current = cached.length > 0;

        if (hasCachedData.current) {
          setLoading(false);
        }
      } catch (error) {
        console.error(error);
        setLoading(false);
      }
    }

    init();
  }, [refreshList]);

  useEffect(() => {
    if (isFirstSortEffect.current) {
      isFirstSortEffect.current = false;
      return;
    }
    refreshList(sort).catch(console.error);
  }, [sort, refreshList]);

  const filtered = useMemo(
    () =>
      people.filter((person) =>
        person.displayName.toLowerCase().includes(query.trim().toLowerCase()),
      ),
    [people, query],
  );

  const subtitle = syncing
    ? `Syncing contacts… (${filtered.length} shown)`
    : `${filtered.length} from your contacts`;

  const showList = !loading && (!permissionDenied || hasCachedData.current);

  return (
    <Screen edges={['top']}>
      <ScreenHeader title="People" subtitle={subtitle} />

      <View style={styles.searchWrap}>
        <View style={styles.searchBar}>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search by name"
            placeholderTextColor={theme.colors.text.tertiary}
            style={styles.searchInput}
            autoCorrect={false}
          />
          {query.length > 0 ? (
            <Pressable
              onPress={() => setQuery('')}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              style={styles.searchClear}>
              <Ionicons name="close-circle" size={20} color={theme.colors.text.tertiary} />
            </Pressable>
          ) : null}
        </View>
      </View>

      {showList && !permissionDenied ? (
        <SortPills options={SORT_OPTIONS} value={sort} onChange={setSort} />
      ) : null}

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={theme.colors.accent} />
        </View>
      ) : permissionDenied && !hasCachedData.current ? (
        <View style={styles.centered}>
          <Text style={styles.emptyTitle}>Contacts access needed</Text>
          <Text style={styles.emptyBody}>
            Enable contacts in onboarding or Settings to sync your people.
          </Text>
          <Pressable onPress={() => syncFromDevice(sort, { force: true })} style={styles.retryButton}>
            <Text style={styles.retryLabel}>Try again</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={syncing}
              onRefresh={onRefresh}
              tintColor={theme.colors.accent}
            />
          }
          initialNumToRender={24}
          maxToRenderPerBatch={16}
          windowSize={7}
          ListEmptyComponent={
            <View style={styles.centered}>
              <Text style={styles.emptyBody}>
                {syncing ? 'Syncing your contacts…' : 'No contacts found.'}
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <Pressable
              style={styles.row}
              onPress={() => router.push({ pathname: '/person/[id]', params: { id: item.id } })}>
              <Avatar
                name={item.displayName}
                firstName={item.firstName}
                middleName={item.middleName}
                lastName={item.lastName}
                photoUri={item.photoUri}
                cacheKey={item.updatedAt}
              />
              <View style={styles.rowText}>
                <Text style={styles.rowName}>{item.displayName}</Text>
                <PeopleRowMeta person={item} showCheckIn={checkInContactIds.has(item.id)} />
              </View>
            </Pressable>
          )}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  searchWrap: {
    paddingHorizontal: theme.spacing[4],
    marginBottom: theme.spacing[3],
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.full,
    paddingRight: theme.spacing[2],
  },
  searchInput: {
    flex: 1,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: 10,
    fontSize: theme.font.sizes.subhead,
    color: theme.colors.text.primary,
  },
  searchClear: {
    padding: theme.spacing[1],
  },
  listContent: {
    flexGrow: 1,
    paddingBottom: theme.spacing[8],
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing[3],
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  rowText: {
    flex: 1,
    gap: 4,
  },
  rowName: {
    fontSize: theme.font.sizes.section,
    fontWeight: theme.font.weights.medium,
    color: theme.colors.text.primary,
  },
  metaRow: {
    gap: 6,
  },
  rowMeta: {
    fontSize: theme.font.sizes.meta,
    color: theme.colors.text.secondary,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing[1],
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
    textAlign: 'center',
  },
  emptyBody: {
    fontSize: theme.font.sizes.body,
    color: theme.colors.text.secondary,
    textAlign: 'center',
    lineHeight: 22,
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
