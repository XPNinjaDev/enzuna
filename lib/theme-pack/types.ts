import type { PaperBadgeColors, PaperPalette } from '../../constants/theme';

export type ThemeStatusBarStyle = 'dark' | 'light';

export type ThemePackTextOverrides = Partial<PaperPalette['text']>;

export type ThemePackBadgeOverrides = {
  birthday?: Partial<PaperBadgeColors>;
  checkin?: Partial<PaperBadgeColors>;
  followup?: Partial<PaperBadgeColors>;
  done?: Partial<PaperBadgeColors>;
};

export type ThemePackColorOverrides = Partial<
  Omit<PaperPalette, 'text' | 'badge' | 'avatarTints'>
> & {
  text?: ThemePackTextOverrides;
  badge?: ThemePackBadgeOverrides;
  avatarTints?: PaperBadgeColors[];
};

export type ThemePackBanner = {
  title: string;
  body?: string;
  eyebrow?: string;
  imageUrl?: string;
};

export type ThemePackDecorations = {
  todayHeaderImageUrl?: string;
  welcomeMarkImageUrl?: string;
};

export type ThemePackEntry = {
  id: string;
  name?: string;
  startsAt: string;
  endsAt: string;
  priority: number;
  minAppVersion?: string;
  maxAppVersion?: string;
  statusBar: ThemeStatusBarStyle;
  colors: ThemePackColorOverrides;
  banner?: ThemePackBanner;
  decorations?: ThemePackDecorations;
};

export type ThemePackPayload = {
  schemaVersion: number;
  themes: ThemePackEntry[];
};

export type ThemePackCache = {
  fetchedAt: number;
  payload: ThemePackPayload;
};

export type ResolvedThemeState = {
  activeTheme: ThemePackEntry | null;
  paper: PaperPalette;
  statusBar: ThemeStatusBarStyle;
  activeBanner: ThemePackBanner | null;
  decorations: ThemePackDecorations;
};
