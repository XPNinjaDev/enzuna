import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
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
import { getCheckInIntervalMonths } from '@/lib/database';
import {
  formatBirthdayMeta,
  formatLastMet,
  isBirthdayThisWeek,
  monthsSince,
} from '@/lib/utils/dates';

const SORT_OPTIONS: { value: SortMode; label: string }[] = [
  { value: 'az', label: 'A–Z' },
  { value: 'last_met', label: 'Last met' },
  { value: 'recent', label: 'Recently updated' },
];

function PeopleRowMeta({
  person,
  checkInMonths,
}: {
  person: PeopleListItem;
  checkInMonths: number;
}) {
  const lastMet = formatLastMet(person.lastMetDate);
  const birthdayMeta = formatBirthdayMeta(
    person.birthdayDay,
    person.birthdayMonth,
    person.birthdayYear,
  );
  const showBirthday = isBirthdayThisWeek(person.birthdayDay, person.birthdayMonth);
  const months = monthsSince(person.lastMetDate);
  const needsCheckIn = months === null || months >= checkInMonths;

  const metaParts: string[] = [];
  if (lastMet) metaParts.push(`Last met ${lastMet}`);
  else if (person.phone) metaParts.push(person.phone);
  else if (birthdayMeta) metaParts.push(birthdayMeta);

  return (
    <View style={styles.metaRow}>
      {metaParts.length > 0 ? <Text style={styles.rowMeta}>{metaParts.join(' · ')}</Text> : null}
      {(showBirthday || needsCheckIn) && (
        <View style={styles.badges}>
          {showBirthday ? <ReminderBadge kind="birthday" /> : null}
          {needsCheckIn ? <ReminderBadge kind="checkin" /> : null}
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
  const [checkInMonths, setCheckInMonths] = useState(3);
  const hasCachedData = useRef(false);
  const isFirstSortEffect = useRef(true);

  const refreshList = useCallback(async (nextSort: SortMode) => {
    const rows = await getPeopleList(nextSort);
    setPeople(rows);
    return rows;
  }, []);

  const syncFromDevice = useCallback(
    async (nextSort: SortMode) => {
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
        const rows = await refreshList(nextSort);
        hasCachedData.current = rows.length > 0;
      } catch (error) {
        console.error(error);
      } finally {
        setSyncing(false);
        setLoading(false);
      }
    },
    [refreshList],
  );

  useEffect(() => {
    async function init() {
      try {
        const interval = await getCheckInIntervalMonths();
        setCheckInMonths(interval);

        const cached = await refreshList('az');
        hasCachedData.current = cached.length > 0;

        if (hasCachedData.current) {
          setLoading(false);
        }

        await syncFromDevice('az');
      } catch (error) {
        console.error(error);
        setLoading(false);
      }
    }

    init();
  }, [refreshList, syncFromDevice]);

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
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search by name"
          placeholderTextColor={theme.colors.text.tertiary}
          style={styles.searchInput}
          autoCorrect={false}
          clearButtonMode="while-editing"
        />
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
          <Pressable onPress={() => syncFromDevice(sort)} style={styles.retryButton}>
            <Text style={styles.retryLabel}>Try again</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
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
              <Avatar name={item.displayName} />
              <View style={styles.rowText}>
                <Text style={styles.rowName}>{item.displayName}</Text>
                <PeopleRowMeta person={item} checkInMonths={checkInMonths} />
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
  searchInput: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.full,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: 10,
    fontSize: theme.font.sizes.subhead,
    color: theme.colors.text.primary,
  },
  listContent: {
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
