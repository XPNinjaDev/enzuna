import {
  DEFAULT_PAPER_PALETTE,
  type PaperBadgeColors,
  type PaperPalette,
} from '../../constants/theme';
import { compareVersions } from '../whats-new/feed';
import type {
  ResolvedThemeState,
  ThemePackBadgeOverrides,
  ThemePackBanner,
  ThemePackColorOverrides,
  ThemePackDecorations,
  ThemePackEntry,
  ThemePackPayload,
  ThemePackTextOverrides,
  ThemeStatusBarStyle,
} from './types';

export const THEME_PACK_SCHEMA_VERSION = 1;
export const THEME_PACK_REFRESH_INTERVAL_MS = 60 * 60 * 1000;

const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const RGB_COLOR_RE =
  /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/;
const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

const FLAT_COLOR_KEYS: (keyof Omit<PaperPalette, 'text' | 'badge' | 'avatarTints'>)[] = [
  'background',
  'surface',
  'surfaceWarm',
  'composerSurface',
  'pillNeutral',
  'accent',
  'accentSoft',
  'accentBorder',
  'onAccent',
  'dismiss',
  'dismissSoft',
  'success',
  'reminder',
  'reminderSoft',
  'border',
  'hairline',
  'handle',
  'switchTrackOff',
  'dashedBorder',
  'destructive',
  'sand',
  'sandBorder',
  'sandFg',
  'sage',
  'sageSoft',
  'sageBorder',
  'clay',
  'claySoft',
  'navy',
  'brandNavy',
  'cream',
  'logoDot',
  'berry',
  'berrySoft',
  'indigo',
  'indigoSoft',
  'sea',
  'seaSoft',
  'pine',
  'pineSoft',
  'overlayScrim',
];

const BADGE_KEYS: (keyof PaperPalette['badge'])[] = ['birthday', 'checkin', 'followup', 'done'];

function asNonEmptyString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function isValidColor(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  return HEX_COLOR_RE.test(trimmed) || RGB_COLOR_RE.test(trimmed);
}

function asValidColor(value: unknown): string | undefined {
  if (!isValidColor(value)) return undefined;
  return value.trim();
}

export function asSafeAssetUrl(value: unknown): string | undefined {
  const str = asNonEmptyString(value);
  if (!str) return undefined;
  try {
    const parsed = new URL(str);
    if (parsed.protocol === 'https:') return parsed.toString();
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

export function asIsoDate(value: unknown): string | null {
  const str = asNonEmptyString(value);
  if (!str) return null;
  const match = ISO_DATE_RE.exec(str);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (
    Number.isNaN(date.getTime()) ||
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return str;
}

export function formatLocalIsoDate(now: Date | number): string {
  const date = typeof now === 'number' ? new Date(now) : now;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseColorOverrides(raw: unknown): ThemePackColorOverrides {
  if (!raw || typeof raw !== 'object') return {};
  const record = raw as Record<string, unknown>;
  const colors: ThemePackColorOverrides = {};

  for (const key of FLAT_COLOR_KEYS) {
    const color = asValidColor(record[key]);
    if (color) {
      colors[key] = color;
    }
  }

  if (record.text && typeof record.text === 'object') {
    const textRecord = record.text as Record<string, unknown>;
    const text: ThemePackTextOverrides = {};
    const primary = asValidColor(textRecord.primary);
    const secondary = asValidColor(textRecord.secondary);
    const tertiary = asValidColor(textRecord.tertiary);
    if (primary) text.primary = primary;
    if (secondary) text.secondary = secondary;
    if (tertiary) text.tertiary = tertiary;
    if (Object.keys(text).length > 0) {
      colors.text = text;
    }
  }

  if (record.badge && typeof record.badge === 'object') {
    const badgeRecord = record.badge as Record<string, unknown>;
    const badge: ThemePackBadgeOverrides = {};
    for (const key of BADGE_KEYS) {
      const entry = badgeRecord[key];
      if (!entry || typeof entry !== 'object') continue;
      const entryRecord = entry as Record<string, unknown>;
      const bg = asValidColor(entryRecord.bg);
      const fg = asValidColor(entryRecord.fg);
      if (bg || fg) {
        badge[key] = { ...(bg ? { bg } : {}), ...(fg ? { fg } : {}) };
      }
    }
    if (Object.keys(badge).length > 0) {
      colors.badge = badge;
    }
  }

  if (Array.isArray(record.avatarTints)) {
    const tints: PaperBadgeColors[] = [];
    for (const item of record.avatarTints) {
      if (!item || typeof item !== 'object') continue;
      const tint = item as Record<string, unknown>;
      const bg = asValidColor(tint.bg);
      const fg = asValidColor(tint.fg);
      if (bg && fg) {
        tints.push({ bg, fg });
      }
    }
    if (tints.length > 0) {
      colors.avatarTints = tints;
    }
  }

  return colors;
}

function parseBanner(raw: unknown): ThemePackBanner | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const record = raw as Record<string, unknown>;
  const title = asNonEmptyString(record.title);
  if (!title) return undefined;

  const body = asNonEmptyString(record.body) ?? undefined;
  const eyebrow = asNonEmptyString(record.eyebrow) ?? undefined;
  const imageUrl = asSafeAssetUrl(record.imageUrl);

  return {
    title,
    ...(body ? { body } : {}),
    ...(eyebrow ? { eyebrow } : {}),
    ...(imageUrl ? { imageUrl } : {}),
  };
}

function parseDecorations(raw: unknown): ThemePackDecorations | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const record = raw as Record<string, unknown>;
  const todayHeaderImageUrl = asSafeAssetUrl(record.todayHeaderImageUrl);
  const welcomeMarkImageUrl = asSafeAssetUrl(record.welcomeMarkImageUrl);
  if (!todayHeaderImageUrl && !welcomeMarkImageUrl) return undefined;

  return {
    ...(todayHeaderImageUrl ? { todayHeaderImageUrl } : {}),
    ...(welcomeMarkImageUrl ? { welcomeMarkImageUrl } : {}),
  };
}

function parseThemeEntry(raw: unknown): ThemePackEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;

  const id = asNonEmptyString(record.id);
  const startsAt = asIsoDate(record.startsAt);
  const endsAt = asIsoDate(record.endsAt);
  if (!id || !startsAt || !endsAt) return null;
  if (endsAt < startsAt) return null;

  const name = asNonEmptyString(record.name) ?? undefined;
  const priority =
    typeof record.priority === 'number' && Number.isFinite(record.priority) ? record.priority : 0;
  const minAppVersion = asNonEmptyString(record.minAppVersion) ?? undefined;
  const maxAppVersion = asNonEmptyString(record.maxAppVersion) ?? undefined;
  const statusBar: ThemeStatusBarStyle = record.statusBar === 'light' ? 'light' : 'dark';
  const colors = parseColorOverrides(record.colors);
  const banner = parseBanner(record.banner);
  const decorations = parseDecorations(record.decorations);

  return {
    id,
    ...(name ? { name } : {}),
    startsAt,
    endsAt,
    priority,
    ...(minAppVersion ? { minAppVersion } : {}),
    ...(maxAppVersion ? { maxAppVersion } : {}),
    statusBar,
    colors,
    ...(banner ? { banner } : {}),
    ...(decorations ? { decorations } : {}),
  };
}

/**
 * Defensively parses a remote or cached theme pack JSON payload.
 * Returns null if the top-level structure or schemaVersion is invalid.
 * An empty `themes` array is valid and clears active seasonal themes.
 */
export function parseThemePackPayload(raw: unknown): ThemePackPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;

  if (
    typeof record.schemaVersion !== 'number' ||
    !Number.isInteger(record.schemaVersion) ||
    record.schemaVersion !== THEME_PACK_SCHEMA_VERSION
  ) {
    return null;
  }

  if (!Array.isArray(record.themes)) return null;

  const seenIds = new Set<string>();
  const themes: ThemePackEntry[] = [];

  for (const item of record.themes) {
    const parsed = parseThemeEntry(item);
    if (!parsed || seenIds.has(parsed.id)) continue;
    seenIds.add(parsed.id);
    themes.push(parsed);
  }

  return {
    schemaVersion: record.schemaVersion,
    themes,
  };
}

/**
 * Merges partial color overrides onto the default Editorial Paper palette.
 * Missing keys keep their Editorial Paper values. When only `accent` or `navy`
 * is provided, the other mirrors it so partial packs tint primary surfaces consistently.
 */
export function mergePaperPalette(
  overrides?: ThemePackColorOverrides | null,
  base: PaperPalette = DEFAULT_PAPER_PALETTE,
): PaperPalette {
  if (!overrides) return base;

  const mergedAccent = overrides.accent ?? overrides.navy ?? base.accent;
  const mergedNavy = overrides.navy ?? overrides.accent ?? base.navy;

  const merged: PaperPalette = {
    ...base,
    ...overrides,
    accent: mergedAccent,
    navy: mergedNavy,
    text: {
      primary: overrides.text?.primary ?? base.text.primary,
      secondary: overrides.text?.secondary ?? base.text.secondary,
      tertiary: overrides.text?.tertiary ?? base.text.tertiary,
    },
    badge: {
      birthday: {
        bg: overrides.badge?.birthday?.bg ?? base.badge.birthday.bg,
        fg: overrides.badge?.birthday?.fg ?? base.badge.birthday.fg,
      },
      checkin: {
        bg: overrides.badge?.checkin?.bg ?? base.badge.checkin.bg,
        fg: overrides.badge?.checkin?.fg ?? base.badge.checkin.fg,
      },
      followup: {
        bg: overrides.badge?.followup?.bg ?? base.badge.followup.bg,
        fg: overrides.badge?.followup?.fg ?? base.badge.followup.fg,
      },
      done: {
        bg: overrides.badge?.done?.bg ?? base.badge.done.bg,
        fg: overrides.badge?.done?.fg ?? base.badge.done.fg,
      },
    },
    avatarTints:
      overrides.avatarTints && overrides.avatarTints.length > 0
        ? overrides.avatarTints
        : base.avatarTints,
  };

  return merged;
}

export function isThemePackFetchDue(
  lastFetchedAtMs: number | null,
  nowMs: number,
  intervalMs = THEME_PACK_REFRESH_INTERVAL_MS,
): boolean {
  if (lastFetchedAtMs === null || !Number.isFinite(lastFetchedAtMs)) return true;
  return nowMs - lastFetchedAtMs >= intervalMs;
}

function matchesAppVersion(
  entry: ThemePackEntry,
  appVersion: string | null | undefined,
): boolean {
  const versionStr = appVersion?.trim() ?? '';
  if (!versionStr) return true;

  if (entry.minAppVersion) {
    const cmp = compareVersions(versionStr, entry.minAppVersion);
    if (cmp !== null && cmp < 0) return false;
  }
  if (entry.maxAppVersion) {
    const cmp = compareVersions(versionStr, entry.maxAppVersion);
    if (cmp !== null && cmp > 0) return false;
  }
  return true;
}

export function selectActiveTheme(input: {
  themes: ThemePackEntry[];
  appVersion?: string | null;
  now?: Date | number;
}): ThemePackEntry | null {
  const localDate = formatLocalIsoDate(input.now ?? Date.now());
  const candidates = input.themes.filter(
    (entry) =>
      localDate >= entry.startsAt &&
      localDate <= entry.endsAt &&
      matchesAppVersion(entry, input.appVersion),
  );

  if (candidates.length === 0) return null;

  candidates.sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority;
    return b.startsAt.localeCompare(a.startsAt);
  });

  return candidates[0] ?? null;
}

export function resolveThemeState(input: {
  themes: ThemePackEntry[];
  appVersion?: string | null;
  now?: Date | number;
  seasonalThemesEnabled: boolean;
  dismissedBannerThemeId?: string | null;
  basePalette?: PaperPalette;
}): ResolvedThemeState {
  const basePalette = input.basePalette ?? DEFAULT_PAPER_PALETTE;

  if (!input.seasonalThemesEnabled) {
    return {
      activeTheme: null,
      paper: basePalette,
      statusBar: 'dark',
      activeBanner: null,
      decorations: {},
    };
  }

  const activeTheme = selectActiveTheme({
    themes: input.themes,
    appVersion: input.appVersion,
    now: input.now,
  });

  if (!activeTheme) {
    return {
      activeTheme: null,
      paper: basePalette,
      statusBar: 'dark',
      activeBanner: null,
      decorations: {},
    };
  }

  const activeBanner =
    activeTheme.banner && input.dismissedBannerThemeId !== activeTheme.id
      ? activeTheme.banner
      : null;

  return {
    activeTheme,
    paper: mergePaperPalette(activeTheme.colors, basePalette),
    statusBar: activeTheme.statusBar,
    activeBanner,
    decorations: activeTheme.decorations ?? {},
  };
}
