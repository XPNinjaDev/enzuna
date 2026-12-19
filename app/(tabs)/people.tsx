import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  FlatList,
  Keyboard,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { ReturnGuideOverlay, useReturnGuide } from '@/components/guide/ReturnGuideOverlay';
import { CreateListSheet } from '@/components/people/CreateListSheet';
import { ManageListsSheet } from '@/components/people/ManageListsSheet';
import { PeopleFilterBar } from '@/components/people/PeopleFilterBar';
import { PeopleListRow } from '@/components/people/PeopleListRow';
import { PeopleSortSheet, sortModeLabel } from '@/components/people/PeopleSortSheet';
import { QuickActionButton } from '@/components/ui/Buttons';
import { Screen, ScreenHeader } from '@/components/ui/Screen';
import { theme, type PaperPalette } from '@/constants/theme';
import { trackContactSyncCompleted } from '@/lib/analytics/events';
import {
  getContactListSummaries,
  type ContactListSummary,
} from '@/lib/database/contact-lists';
import {
  getPeopleList,
  syncContactsFromDevice,
  type PeopleListItem,
  type SortMode,
} from '@/lib/database/contacts';
import { getTodayCheckInContactIds } from '@/lib/database/today';
import { rescheduleNotificationsInBackground } from '@/lib/notifications';
import { advanceReturnGuideToPerson, clearReturnGuide } from '@/lib/notifications/return-guide';
import {
  contactsPermissionStep,
  permissionActionLabel,
  recoverContactsPermission,
} from '@/lib/permissions/recover';
import { getWalkthroughState, selectWalkthroughContact } from '@/lib/storage';
import { useTheme, useThemedStyles } from '@/lib/theme-pack/useTheme';
import { subscribeTodayFeedInvalidation } from '@/lib/today-feed-invalidation';
import { WALKTHROUGH_COPY } from '@/lib/walkthrough/copy';

const SYNC_THROTTLE_MS = 30_000;

type PeopleRowEntry =
  | { type: 'header'; key: string; letter: string }
  | { type: 'person'; key: string; person: PeopleListItem; hideBorder: boolean };

function initialLetter(name: string): string {
  // Match A–Z sort, which ignores accents. Ö/Ş/Ż stay with O/S/Z instead of '#'.
  const base = name
    .trim()
    .charAt(0)
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  const first = base.charAt(0);
  return /[A-Z]/.test(first) ? first : '#';
}

export default function PeopleScreen() {
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const returnGuide = useReturnGuide();
  const searchRef = useRef<View>(null);
  const searchInputRef = useRef<TextInput>(null);
  const guideSearch = returnGuide?.step === 'search';
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortMode>('az');
  const [listSort, setListSort] = useState<SortMode>('az');
  const [lists, setLists] = useState<ContactListSummary[]>([]);
  const [activeListId, setActiveListId] = useState<string | null>(null);
  const [sortOpen, setSortOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [people, setPeople] = useState<PeopleListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [pullRefreshing, setPullRefreshing] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [contactsStep, setContactsStep] = useState<'ask' | 'settings'>('ask');
  const [checkInContactIds, setCheckInContactIds] = useState<Set<string>>(() => new Set());
  const [walkthroughHintVisible, setWalkthroughHintVisible] = useState(false);
  const hasCachedData = useRef(false);
  const isFirstSortEffect = useRef(true);
  const lastSyncedAtRef = useRef(0);
  const isSyncingRef = useRef(false);
  const syncGeneration = useRef(0);
  const awaitingSettingsReturn = useRef(false);
  const leftAppForSettings = useRef(false);
  const activeListIdRef = useRef<string | null>(null);

  const loadCheckInContactIds = useCallback(async () => {
    try {
      const ids = await getTodayCheckInContactIds();
      setCheckInContactIds(ids);
    } catch (error) {
      console.error(error);
    }
  }, []);

  const refreshLists = useCallback(async () => {
    const next = await getContactListSummaries();
    setLists(next);
    if (activeListIdRef.current && !next.some((list) => list.id === activeListIdRef.current)) {
      activeListIdRef.current = null;
      setActiveListId(null);
    }
    return next;
  }, []);

  const refreshList = useCallback(
    async (nextSort: SortMode, listId: string | null = activeListIdRef.current) => {
      const rows = await getPeopleList(nextSort, listId);
      setPeople(rows);
      setListSort(nextSort);
      return rows;
    },
    [],
  );

  const syncFromDevice = useCallback(
    async (nextSort: SortMode, options?: { force?: boolean }) => {
      const force = options?.force ?? false;

      if (isSyncingRef.current && !force) {
        return;
      }
      if (!force && Date.now() - lastSyncedAtRef.current < SYNC_THROTTLE_MS) {
        return;
      }

      const generation = ++syncGeneration.current;
      isSyncingRef.current = true;
      setSyncing(true);
      try {
        const step = await contactsPermissionStep();
        if (generation !== syncGeneration.current) return;
        if (step === 'ask' || step === 'settings') setContactsStep(step);
        if (step === 'ready') setPermissionDenied(false);
        const result = await syncContactsFromDevice();
        if (generation !== syncGeneration.current) return;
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
        await refreshLists();
        if (generation !== syncGeneration.current) return;
        const rows = await refreshList(nextSort, activeListIdRef.current);
        hasCachedData.current = rows.length > 0;
      } catch (error) {
        console.error(error);
      } finally {
        if (generation === syncGeneration.current) {
          lastSyncedAtRef.current = Date.now();
          isSyncingRef.current = false;
          setSyncing(false);
          setLoading(false);
        }
      }
    },
    [refreshList, refreshLists],
  );

  const onRefresh = useCallback(() => {
    setPullRefreshing(true);
    syncFromDevice(sort, { force: true }).finally(() => setPullRefreshing(false));
  }, [syncFromDevice, sort]);

  useFocusEffect(
    useCallback(() => {
      loadCheckInContactIds();
      getWalkthroughState()
        .then((state) => {
          setWalkthroughHintVisible(state.status === 'pending' && !state.peopleHintSeen);
        })
        .catch(console.error);
      refreshLists()
        .then(() => refreshList(sort, activeListIdRef.current))
        .then((rows) => {
          if (!rows || rows.length === 0) return;
          hasCachedData.current = true;
          setLoading(false);
        })
        .catch(console.error);
      syncFromDevice(sort);
    }, [loadCheckInContactIds, refreshList, refreshLists, syncFromDevice, sort]),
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
      syncFromDevice(sort, { force: true }).catch(console.error);
    });
    return () => subscription.remove();
  }, [syncFromDevice, sort]);

  useEffect(() => {
    return subscribeTodayFeedInvalidation(loadCheckInContactIds);
  }, [loadCheckInContactIds]);

  useEffect(() => {
    async function init() {
      try {
        await refreshLists();
        const cached = await refreshList('az', null);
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
  }, [refreshList, refreshLists]);

  useEffect(() => {
    if (isFirstSortEffect.current) {
      isFirstSortEffect.current = false;
      return;
    }
    refreshList(sort, activeListIdRef.current).catch(console.error);
  }, [sort, activeListId, refreshList]);

  useEffect(() => {
    if (!guideSearch) return;
    const timer = setTimeout(() => searchInputRef.current?.focus(), 300);
    return () => clearTimeout(timer);
  }, [guideSearch]);

  const filtered = useMemo(
    () =>
      people.filter((person) =>
        person.displayName.toLowerCase().includes(query.trim().toLowerCase()),
      ),
    [people, query],
  );

  const entries = useMemo<PeopleRowEntry[]>(() => {
    const showAlpha = sort === 'az' && listSort === 'az' && !query.trim();
    if (!showAlpha) {
      return filtered.map((person, index) => ({
        type: 'person',
        key: person.id,
        person,
        hideBorder: index === filtered.length - 1,
      }));
    }
    const result: PeopleRowEntry[] = [];
    let currentLetter = '';
    for (let i = 0; i < filtered.length; i += 1) {
      const person = filtered[i]!;
      const letter = initialLetter(person.displayName);
      if (letter !== currentLetter) {
        currentLetter = letter;
        result.push({ type: 'header', key: `alpha-${letter}`, letter });
      }
      result.push({
        type: 'person',
        key: person.id,
        person,
        hideBorder: i === filtered.length - 1,
      });
    }
    return result;
  }, [filtered, sort, listSort, query]);

  const activeList = lists.find((list) => list.id === activeListId) ?? null;

  function selectList(listId: string | null) {
    activeListIdRef.current = listId;
    setActiveListId(listId);
  }

  async function enableContacts() {
    awaitingSettingsReturn.current = true;
    const outcome = await recoverContactsPermission();
    if (outcome !== 'settings') {
      awaitingSettingsReturn.current = false;
    }
    if (outcome !== 'granted') {
      const step = await contactsPermissionStep();
      if (step === 'ask' || step === 'settings') setContactsStep(step);
      return;
    }
    setPermissionDenied(false);
    await syncFromDevice(sort, { force: true });
  }

  async function openPerson(contactId: string) {
    Keyboard.dismiss();
    try {
      const walkthrough = await getWalkthroughState();
      if (walkthrough.status === 'pending' && !walkthrough.contactId) {
        await selectWalkthroughContact(contactId);
        setWalkthroughHintVisible(false);
      }
    } catch (error) {
      console.error(error);
    }
    router.push({ pathname: '/person/[id]', params: { id: contactId } });
  }

  const subtitle = syncing
    ? `Syncing contacts… (${filtered.length} shown)`
    : activeList
      ? `${filtered.length} in ${activeList.name}`
      : `${filtered.length} in your notebook`;

  const showList = !loading && (!permissionDenied || hasCachedData.current);

  return (
    <Screen edges={['top']}>
      <ScreenHeader
        compact
        title="People"
        subtitle={subtitle}
        right={
          showList && !permissionDenied && lists.length > 0 ? (
            <Pressable
              onPress={() => setManageOpen(true)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Manage lists"
              style={({ pressed }) => [pressed && styles.pressed]}>
              <Text style={styles.manageLink}>Manage</Text>
            </Pressable>
          ) : undefined
        }
      />

      {walkthroughHintVisible ? (
        <View style={styles.walkthroughHint}>
          <Text style={styles.walkthroughHintLead}>Start with one person. </Text>
          <Text style={styles.walkthroughHintText}>{WALKTHROUGH_COPY.peopleHint}</Text>
        </View>
      ) : null}

      <View ref={searchRef} collapsable={false} style={styles.searchWrap}>
        <View style={styles.searchRow}>
          <View style={[styles.searchBar, guideSearch && styles.searchBarGuide]}>
            <Ionicons name="search-outline" size={16} color={paper.text.tertiary} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search by name"
              placeholderTextColor={paper.text.tertiary}
              style={styles.searchInput}
              autoCorrect={false}
              ref={searchInputRef}
              autoFocus={guideSearch}
            />
            {query.length > 0 ? (
              <Pressable
                onPress={() => setQuery('')}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                style={styles.searchClear}>
                <Ionicons name="close-circle" size={18} color={paper.text.tertiary} />
              </Pressable>
            ) : null}
          </View>
          {showList && !permissionDenied ? (
            <Pressable
              onPress={() => setSortOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={`Sort: ${sortModeLabel(sort)}`}
              style={({ pressed }) => [
                styles.sortButton,
                sort !== 'az' && styles.sortButtonActive,
                pressed && styles.pressed,
              ]}>
              <Ionicons
                name="filter-outline"
                size={17}
                color={sort !== 'az' ? paper.navy : paper.text.secondary}
              />
            </Pressable>
          ) : null}
        </View>

        {guideSearch && query.trim() ? (
          <View style={styles.guideMatches}>
            {filtered.length > 0 ? (
              filtered.slice(0, 4).map((person) => (
                <Pressable
                  key={person.id}
                  onPress={() => {
                    advanceReturnGuideToPerson(person.id);
                    void openPerson(person.id);
                  }}
                  style={styles.guideMatch}
                  accessibilityRole="button"
                  accessibilityLabel={person.displayName}>
                  <Text style={styles.guideMatchName}>{person.displayName}</Text>
                </Pressable>
              ))
            ) : (
              <Text style={styles.guideMatchEmpty}>No one with that name</Text>
            )}
          </View>
        ) : null}
      </View>

      {showList && !permissionDenied ? (
        <PeopleFilterBar
          lists={lists}
          activeListId={activeListId}
          onSelect={selectList}
          onCreate={() => setCreateOpen(true)}
        />
      ) : null}

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={paper.navy} />
        </View>
      ) : permissionDenied && !hasCachedData.current ? (
        <View style={styles.centered}>
          <View style={[styles.permissionCallout, styles.permissionCalloutFill]}>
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
      ) : (
        <>
          {permissionDenied ? (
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
          ) : null}
          <FlatList
            data={entries}
            keyExtractor={(item) => item.key}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            contentContainerStyle={styles.listContent}
            refreshControl={
              <RefreshControl
                refreshing={pullRefreshing}
                onRefresh={onRefresh}
                tintColor={paper.navy}
              />
            }
            initialNumToRender={24}
            maxToRenderPerBatch={16}
            windowSize={7}
            ListEmptyComponent={
              <View style={styles.centered}>
                <Text style={styles.emptyBody}>
                  {syncing
                    ? 'Syncing your contacts…'
                    : activeList
                      ? `No one in ${activeList.name} yet.`
                      : 'No contacts found.'}
                </Text>
                {activeList && !syncing ? (
                  <Pressable
                    onPress={() =>
                      router.push({
                        pathname: '/list/[id]/add-people',
                        params: { id: activeList.id },
                      })
                    }
                    style={styles.retryButton}
                    accessibilityRole="button"
                    accessibilityLabel={`Add people to ${activeList.name}`}>
                    <Text style={styles.retryLabel}>Add people</Text>
                  </Pressable>
                ) : null}
              </View>
            }
            renderItem={({ item }) => {
              if (item.type === 'header') {
                return <Text style={styles.alphaHeader}>{item.letter}</Text>;
              }
              return (
                <PeopleListRow
                  person={item.person}
                  showCheckIn={checkInContactIds.has(item.person.id)}
                  hideBorder={item.hideBorder}
                  onPress={() => {
                    void openPerson(item.person.id);
                  }}
                />
              );
            }}
          />
        </>
      )}

      <PeopleSortSheet
        visible={sortOpen}
        value={sort}
        onChange={(next) => {
          setSort(next);
          setSortOpen(false);
        }}
        onClose={() => setSortOpen(false)}
      />
      <CreateListSheet
        visible={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(listId) => {
          setCreateOpen(false);
          setManageOpen(false);
          selectList(listId);
          refreshLists()
            .then(() => refreshList(sort, listId))
            .catch(console.error);
        }}
      />
      <ManageListsSheet
        visible={manageOpen}
        lists={lists}
        onClose={() => setManageOpen(false)}
        onCreate={() => {
          setManageOpen(false);
          setCreateOpen(true);
        }}
        onEdit={(listId) => {
          setManageOpen(false);
          router.push({ pathname: '/list/[id]', params: { id: listId } });
        }}
        onChanged={() => {
          refreshLists()
            .then(() => refreshList(sort, activeListIdRef.current))
            .catch(console.error);
        }}
      />
      <ReturnGuideOverlay
        targetRef={searchRef}
        visible={guideSearch}
        label={query.trim() && filtered.length > 0 ? 'Tap a match.' : 'Type a name.'}
        measureKey={`${query}:${filtered.length}`}
        onDismiss={clearReturnGuide}
      />
    </Screen>
  );
}

const createStyles = (paper: PaperPalette) =>
  StyleSheet.create({
    manageLink: {
      fontSize: 13.5,
      fontWeight: theme.font.weights.medium,
      color: paper.navy,
    },
    permissionCallout: {
      marginHorizontal: theme.spacing[5],
      marginBottom: theme.spacing[3],
      padding: theme.spacing[4],
      borderRadius: theme.radius.xl,
      borderWidth: 1,
      borderColor: paper.border,
      backgroundColor: paper.surface,
      gap: theme.spacing[3],
    },
    permissionCalloutFill: {
      alignSelf: 'stretch',
      marginHorizontal: 0,
      marginBottom: 0,
    },
    permissionCalloutText: {
      fontSize: 14.5,
      color: paper.text.primary,
      lineHeight: 21,
    },
    walkthroughHint: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      marginHorizontal: theme.spacing[5],
      marginBottom: theme.spacing[3],
      padding: 13,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: paper.accentBorder,
      backgroundColor: paper.accentSoft,
    },
    walkthroughHintLead: {
      fontSize: 13.5,
      fontWeight: theme.font.weights.semibold,
      color: paper.navy,
      lineHeight: 20,
    },
    walkthroughHintText: {
      flexShrink: 1,
      fontSize: 13.5,
      color: paper.text.secondary,
      lineHeight: 20,
    },
    searchWrap: {
      paddingHorizontal: theme.spacing[5],
      paddingBottom: theme.spacing[3],
    },
    searchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    searchBar: {
      flex: 1,
      height: 40,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: paper.surface,
      borderWidth: 1,
      borderColor: paper.border,
      borderRadius: theme.radius.full,
      paddingHorizontal: 14,
    },
    searchInput: {
      flex: 1,
      paddingVertical: 0,
      fontSize: 14,
      color: paper.text.primary,
    },
    searchClear: {
      padding: 2,
    },
    sortButton: {
      width: 40,
      height: 40,
      borderRadius: theme.radius.full,
      backgroundColor: paper.surface,
      borderWidth: 1,
      borderColor: paper.border,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },
    sortButtonActive: {
      borderColor: paper.accentBorder,
      backgroundColor: paper.accentSoft,
    },
    searchBarGuide: {
      borderColor: paper.berry,
    },
    guideMatches: {
      marginTop: theme.spacing[2],
      gap: theme.spacing[1],
    },
    guideMatch: {
      backgroundColor: paper.berrySoft,
      borderRadius: theme.radius.md,
      paddingHorizontal: theme.spacing[3],
      paddingVertical: theme.spacing[2],
    },
    guideMatchName: {
      fontFamily: theme.font.serifSemibold,
      fontSize: theme.font.sizes.body,
      color: paper.text.primary,
    },
    guideMatchEmpty: {
      fontSize: theme.font.sizes.meta,
      color: paper.text.secondary,
      paddingHorizontal: theme.spacing[1],
    },
    listContent: {
      flexGrow: 1,
      paddingBottom: theme.spacing[8],
    },
    alphaHeader: {
      paddingHorizontal: theme.spacing[6],
      paddingTop: 10,
      paddingBottom: 2,
      fontSize: 11,
      fontWeight: theme.font.weights.semibold,
      letterSpacing: 1.1,
      color: paper.text.tertiary,
    },
    centered: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: theme.spacing[6],
      gap: theme.spacing[2],
    },
    emptyBody: {
      fontSize: 14.5,
      color: paper.text.secondary,
      textAlign: 'center',
      lineHeight: 22,
    },
    retryButton: {
      marginTop: theme.spacing[2],
      paddingHorizontal: 18,
      paddingVertical: 10,
      borderRadius: theme.radius.full,
      borderWidth: 1,
      borderColor: paper.border,
      backgroundColor: paper.surface,
    },
    retryLabel: {
      color: paper.navy,
      fontSize: 13.5,
      fontWeight: theme.font.weights.medium,
    },
    pressed: {
      opacity: 0.7,
    },
  });
