import Constants from 'expo-constants';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';

import { useDatabase } from '@/contexts/DatabaseContext';
import { WHATS_NEW_URL } from '@/lib/constants/links';
import { getFirstOpenAtIso } from '@/lib/database/first-open';

import { BUNDLED_WHATS_NEW_RELEASES } from './bundled';
import {
  filterReleasesForAppVersion,
  isFetchDue,
  resolveWhatsNewState,
} from './feed';
import {
  fetchRemoteWhatsNew,
  getDismissedWhatsNewId,
  getLastSeenWhatsNewId,
  loadWhatsNewCache,
  saveWhatsNewCache,
  setDismissedWhatsNewId,
  setLastSeenWhatsNewId,
} from './storage';
import type { WhatsNewRelease } from './types';

type WhatsNewContextValue = {
  loaded: boolean;
  releases: WhatsNewRelease[];
  catalogReleases: WhatsNewRelease[];
  latestRelease: WhatsNewRelease | null;
  hasUnread: boolean;
  prominentBannerRelease: WhatsNewRelease | null;
  markLatestSeen: () => Promise<void>;
  dismissProminentBanner: () => Promise<void>;
  refresh: (options?: { force?: boolean }) => Promise<void>;
};

const WhatsNewContext = createContext<WhatsNewContextValue>({
  loaded: false,
  releases: [],
  catalogReleases: [],
  latestRelease: null,
  hasUnread: false,
  prominentBannerRelease: null,
  markLatestSeen: async () => undefined,
  dismissProminentBanner: async () => undefined,
  refresh: async () => undefined,
});

function getAppVersion(): string {
  return Constants.expoConfig?.version ?? '';
}

export function WhatsNewProvider({ children }: { children: ReactNode }) {
  const { ready } = useDatabase();
  const [loaded, setLoaded] = useState(false);
  const [rawReleases, setRawReleases] = useState<WhatsNewRelease[]>(BUNDLED_WHATS_NEW_RELEASES);
  const [lastSeenId, setLastSeenIdState] = useState<string | null>(null);
  const [dismissedBannerId, setDismissedBannerIdState] = useState<string | null>(null);
  const [firstOpenAtIso, setFirstOpenAtIso] = useState<string | null>(null);
  const lastFetchedAtRef = useRef<number | null>(null);
  const fetchingRef = useRef(false);

  const appVersion = getAppVersion();

  const resolved = useMemo(() => {
    const filtered = filterReleasesForAppVersion(rawReleases, appVersion);
    return resolveWhatsNewState({
      releases: filtered,
      lastSeenId,
      dismissedBannerId,
      firstOpenAtIso,
      nowMs: Date.now(),
    });
  }, [rawReleases, appVersion, lastSeenId, dismissedBannerId, firstOpenAtIso]);

  useEffect(() => {
    if (!loaded || !resolved.shouldSeedLastSeenId) return;
    const idToSeed = resolved.shouldSeedLastSeenId;
    setLastSeenIdState(idToSeed);
    setLastSeenWhatsNewId(idToSeed).catch(() => undefined);
  }, [loaded, resolved.shouldSeedLastSeenId]);

  const fetchIfDue = useCallback(async (force = false) => {
    if (fetchingRef.current) return;
    const nowMs = Date.now();
    if (!force && !isFetchDue(lastFetchedAtRef.current, nowMs)) return;

    fetchingRef.current = true;
    try {
      const remote = await fetchRemoteWhatsNew(WHATS_NEW_URL);
      if (remote && remote.length > 0) {
        const fetchedAt = Date.now();
        lastFetchedAtRef.current = fetchedAt;
        setRawReleases(remote);
        await saveWhatsNewCache({ fetchedAt, releases: remote });
      }
    } finally {
      fetchingRef.current = false;
    }
  }, []);

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;

    async function hydrate() {
      const [cache, storedLastSeen, storedDismissed, openedIso] = await Promise.all([
        loadWhatsNewCache(),
        getLastSeenWhatsNewId(),
        getDismissedWhatsNewId(),
        getFirstOpenAtIso().catch(() => null),
      ]);
      if (cancelled) return;

      if (cache) {
        lastFetchedAtRef.current = cache.fetchedAt;
        setRawReleases(cache.releases);
      }
      setLastSeenIdState(storedLastSeen);
      setDismissedBannerIdState(storedDismissed);
      setFirstOpenAtIso(openedIso);
      setLoaded(true);

      void fetchIfDue(false);
    }

    hydrate().catch(console.error);
    return () => {
      cancelled = true;
    };
  }, [ready, fetchIfDue]);

  useEffect(() => {
    if (!ready) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void fetchIfDue(false);
      }
    });
    return () => subscription.remove();
  }, [ready, fetchIfDue]);

  const markLatestSeen = useCallback(async () => {
    const latestId = resolved.latestRelease?.id;
    if (!latestId || lastSeenId === latestId) return;
    setLastSeenIdState(latestId);
    await setLastSeenWhatsNewId(latestId);
  }, [resolved.latestRelease?.id, lastSeenId]);

  const dismissProminentBanner = useCallback(async () => {
    const bannerId = resolved.prominentBannerRelease?.id;
    if (!bannerId) return;
    setDismissedBannerIdState(bannerId);
    await setDismissedWhatsNewId(bannerId);
  }, [resolved.prominentBannerRelease?.id]);

  const refresh = useCallback(
    async (options?: { force?: boolean }) => {
      await fetchIfDue(options?.force === true);
    },
    [fetchIfDue],
  );

  const value = useMemo<WhatsNewContextValue>(
    () => ({
      loaded,
      releases: resolved.releases,
      catalogReleases: rawReleases,
      latestRelease: resolved.latestRelease,
      hasUnread: loaded && resolved.hasUnread,
      prominentBannerRelease: loaded ? resolved.prominentBannerRelease : null,
      markLatestSeen,
      dismissProminentBanner,
      refresh,
    }),
    [loaded, rawReleases, resolved, markLatestSeen, dismissProminentBanner, refresh],
  );

  return <WhatsNewContext.Provider value={value}>{children}</WhatsNewContext.Provider>;
}

export function useWhatsNew(): WhatsNewContextValue {
  return useContext(WhatsNewContext);
}
