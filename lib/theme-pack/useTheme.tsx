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
import { AppState, Platform } from 'react-native';

import {
  createPaperText,
  DEFAULT_PAPER_PALETTE,
  paperText as defaultPaperText,
  theme as defaultTheme,
  type PaperPalette,
  type PaperTextStyles,
} from '@/constants/theme';
import { THEME_PACK_URL } from '@/lib/constants/links';

import { BUNDLED_THEME_PACK } from './bundled';
import { formatLocalIsoDate, isThemePackFetchDue, resolveThemeState } from './pack';
import {
  fetchRemoteThemePack,
  getDismissedThemeBannerId,
  getSeasonalThemesEnabled,
  loadThemePackCache,
  saveThemePackCache,
  setDismissedThemeBannerId,
  setSeasonalThemesEnabledStorage,
} from './storage';
import type {
  ThemePackBanner,
  ThemePackDecorations,
  ThemePackEntry,
  ThemePackPayload,
  ThemeStatusBarStyle,
} from './types';

export type RuntimeTheme = Omit<typeof defaultTheme, 'paper'> & {
  paper: PaperPalette;
};

export type ThemeContextValue = {
  loaded: boolean;
  theme: RuntimeTheme;
  paper: PaperPalette;
  paperText: PaperTextStyles;
  statusBar: ThemeStatusBarStyle;
  activeTheme: ThemePackEntry | null;
  activeBanner: ThemePackBanner | null;
  decorations: ThemePackDecorations;
  seasonalThemesEnabled: boolean;
  setSeasonalThemesEnabled: (enabled: boolean) => Promise<void>;
  dismissBanner: () => Promise<void>;
  refresh: (options?: { force?: boolean }) => Promise<void>;
};

const DEFAULT_RUNTIME_THEME: RuntimeTheme = {
  ...defaultTheme,
  paper: DEFAULT_PAPER_PALETTE,
};

const ThemeContext = createContext<ThemeContextValue>({
  loaded: false,
  theme: DEFAULT_RUNTIME_THEME,
  paper: DEFAULT_PAPER_PALETTE,
  paperText: defaultPaperText,
  statusBar: 'dark',
  activeTheme: null,
  activeBanner: null,
  decorations: {},
  seasonalThemesEnabled: true,
  setSeasonalThemesEnabled: async () => undefined,
  dismissBanner: async () => undefined,
  refresh: async () => undefined,
});

function getAppVersion(): string {
  return Constants.expoConfig?.version ?? '';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [loaded, setLoaded] = useState(false);
  const [payload, setPayload] = useState<ThemePackPayload>(BUNDLED_THEME_PACK);
  const [seasonalThemesEnabled, setSeasonalThemesEnabledState] = useState(true);
  const [dismissedBannerThemeId, setDismissedBannerThemeIdState] = useState<string | null>(null);
  const [evaluationDateKey, setEvaluationDateKey] = useState(() => formatLocalIsoDate(Date.now()));
  const lastFetchedAtRef = useRef<number | null>(null);
  const fetchingRef = useRef(false);
  const seasonalEnabledRef = useRef(true);

  const appVersion = getAppVersion();

  const refreshDateKey = useCallback(() => {
    const next = formatLocalIsoDate(Date.now());
    setEvaluationDateKey((prev) => (prev === next ? prev : next));
  }, []);

  const fetchIfDue = useCallback(
    async (force = false) => {
      if (!seasonalEnabledRef.current && !force) return;
      if (fetchingRef.current) return;
      const nowMs = Date.now();
      if (!force && !isThemePackFetchDue(lastFetchedAtRef.current, nowMs)) return;

      fetchingRef.current = true;
      try {
        const remote = await fetchRemoteThemePack(THEME_PACK_URL);
        if (remote) {
          const fetchedAt = Date.now();
          lastFetchedAtRef.current = fetchedAt;
          setPayload(remote);
          refreshDateKey();
          await saveThemePackCache({ fetchedAt, payload: remote });
        }
      } finally {
        fetchingRef.current = false;
      }
    },
    [refreshDateKey],
  );

  useEffect(() => {
    let cancelled = false;

    async function hydrate() {
      const [cache, enabled, dismissedId] = await Promise.all([
        loadThemePackCache(),
        getSeasonalThemesEnabled(),
        getDismissedThemeBannerId(),
      ]);
      if (cancelled) return;

      seasonalEnabledRef.current = enabled;
      if (cache) {
        lastFetchedAtRef.current = cache.fetchedAt;
        setPayload(cache.payload);
      }
      setSeasonalThemesEnabledState(enabled);
      setDismissedBannerThemeIdState(dismissedId);
      refreshDateKey();
      setLoaded(true);

      if (enabled) {
        void fetchIfDue(false);
      }
    }

    hydrate().catch(console.error);
    return () => {
      cancelled = true;
    };
  }, [fetchIfDue, refreshDateKey]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        refreshDateKey();
        if (seasonalEnabledRef.current) {
          void fetchIfDue(false);
        }
      }
    });
    return () => subscription.remove();
  }, [fetchIfDue, refreshDateKey]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        refreshDateKey();
        if (seasonalEnabledRef.current) {
          void fetchIfDue(false);
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [fetchIfDue, refreshDateKey]);

  const resolved = useMemo(() => {
    // Recompute whenever evaluationDateKey changes (midnight rollover / foreground)
    void evaluationDateKey;
    return resolveThemeState({
      themes: payload.themes,
      appVersion,
      now: Date.now(),
      seasonalThemesEnabled,
      dismissedBannerThemeId,
    });
  }, [payload.themes, appVersion, seasonalThemesEnabled, dismissedBannerThemeId, evaluationDateKey]);

  const runtimeTheme = useMemo<RuntimeTheme>(
    () => ({
      ...defaultTheme,
      paper: resolved.paper,
    }),
    [resolved.paper],
  );

  const runtimePaperText = useMemo(() => createPaperText(resolved.paper), [resolved.paper]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    document.body.style.backgroundColor = resolved.paper.background;
  }, [resolved.paper.background]);

  const setSeasonalThemesEnabled = useCallback(
    async (enabled: boolean) => {
      seasonalEnabledRef.current = enabled;
      setSeasonalThemesEnabledState(enabled);
      await setSeasonalThemesEnabledStorage(enabled);
      if (enabled) {
        refreshDateKey();
        void fetchIfDue(false);
      }
    },
    [fetchIfDue, refreshDateKey],
  );

  const dismissBanner = useCallback(async () => {
    const themeId = resolved.activeTheme?.id;
    if (!themeId) return;
    setDismissedBannerThemeIdState(themeId);
    await setDismissedThemeBannerId(themeId);
  }, [resolved.activeTheme?.id]);

  const refresh = useCallback(
    async (options?: { force?: boolean }) => {
      refreshDateKey();
      await fetchIfDue(options?.force === true);
    },
    [fetchIfDue, refreshDateKey],
  );

  const value = useMemo<ThemeContextValue>(
    () => ({
      loaded,
      theme: runtimeTheme,
      paper: resolved.paper,
      paperText: runtimePaperText,
      statusBar: resolved.statusBar,
      activeTheme: resolved.activeTheme,
      activeBanner: loaded ? resolved.activeBanner : null,
      decorations: resolved.decorations,
      seasonalThemesEnabled,
      setSeasonalThemesEnabled,
      dismissBanner,
      refresh,
    }),
    [
      loaded,
      runtimeTheme,
      resolved,
      runtimePaperText,
      seasonalThemesEnabled,
      setSeasonalThemesEnabled,
      dismissBanner,
      refresh,
    ],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}

export function useThemedStyles<T>(
  factory: (paper: PaperPalette, paperText: PaperTextStyles) => T,
): T {
  const { paper, paperText } = useTheme();
  return useMemo(() => factory(paper, paperText), [factory, paper, paperText]);
}
