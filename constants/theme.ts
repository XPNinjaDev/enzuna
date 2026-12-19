const slateColors = {
  background: '#FAFAF8',
  surface: '#FFFFFF',
  text: {
    primary: '#1A1A1A',
    secondary: '#6B6B6B',
    tertiary: '#9B9B9B',
  },
  accent: '#4A6FA5',
  accentSoft: '#E8EEF5',
  onAccent: '#FFFFFF',
  dismiss: '#D98B5F',
  dismissSoft: '#F0E4D8',
  success: '#5B8A72',
  reminder: '#C4A882',
  reminderSoft: '#F4ECDD',
  border: '#E8E8E4',
  destructive: '#B85C5C',
  berry: '#8E3D63',
  berrySoft: '#F3E7EC',
  indigo: '#3F3D8F',
  indigoSoft: '#E9E8F3',
  sea: '#0F5260',
  seaSoft: '#E4EEEF',
  pine: '#14532D',
  pineSoft: '#E5EEE8',
  badge: {
    birthday: { bg: '#F4ECDD', fg: '#8A6E3E' },
    checkin: { bg: '#E8EEF5', fg: '#3A5A85' },
    followup: { bg: '#EDEAE2', fg: '#6B6B6B' },
    done: { bg: '#E8EFE9', fg: '#3F6A55' },
  },
} as const;

export type PaperBadgeColors = {
  bg: string;
  fg: string;
};

export type PaperPalette = {
  background: string;
  surface: string;
  surfaceWarm: string;
  composerSurface: string;
  pillNeutral: string;
  text: {
    primary: string;
    secondary: string;
    tertiary: string;
  };
  accent: string;
  accentSoft: string;
  accentBorder: string;
  onAccent: string;
  dismiss: string;
  dismissSoft: string;
  success: string;
  reminder: string;
  reminderSoft: string;
  border: string;
  hairline: string;
  handle: string;
  switchTrackOff: string;
  dashedBorder: string;
  destructive: string;
  sand: string;
  sandBorder: string;
  sandFg: string;
  sage: string;
  sageSoft: string;
  sageBorder: string;
  clay: string;
  claySoft: string;
  navy: string;
  brandNavy: string;
  cream: string;
  logoDot: string;
  berry: string;
  berrySoft: string;
  indigo: string;
  indigoSoft: string;
  sea: string;
  seaSoft: string;
  pine: string;
  pineSoft: string;
  overlayScrim: string;
  badge: {
    birthday: PaperBadgeColors;
    checkin: PaperBadgeColors;
    followup: PaperBadgeColors;
    done: PaperBadgeColors;
  };
  avatarTints: readonly PaperBadgeColors[];
};

/** Editorial Paper palette. Default runtime palette when no seasonal pack is active. */
const paperColors: PaperPalette = {
  background: '#F9F7F3',
  surface: '#FFFFFF',
  surfaceWarm: '#FAF8F4',
  composerSurface: '#FCFBF8',
  pillNeutral: '#F3EFE7',
  text: {
    primary: '#17181C',
    secondary: '#6E6A63',
    tertiary: '#9E9990',
  },
  accent: '#16325B',
  accentSoft: '#EBF0F6',
  accentBorder: '#D6E1EE',
  onAccent: '#FFFFFF',
  dismiss: '#C2744E',
  dismissSoft: '#F5EAE4',
  success: '#3D6E59',
  reminder: '#C4A882',
  reminderSoft: '#F4EDE0',
  border: '#E8E3D9',
  hairline: '#EFECE5',
  handle: '#D7D1C6',
  switchTrackOff: '#DDD7CB',
  dashedBorder: '#C7BFA9',
  destructive: '#B85C5C',
  sand: '#F4EDE0',
  sandBorder: '#E8DEC9',
  sandFg: '#876736',
  sage: '#3D6E59',
  sageSoft: '#E7F0EB',
  sageBorder: '#CFE2D7',
  clay: '#C2744E',
  claySoft: '#F5EAE4',
  navy: '#16325B',
  brandNavy: '#0A2344',
  cream: '#F5F5F0',
  logoDot: '#D98B5F',
  berry: '#8E3D63',
  berrySoft: '#F3E7EC',
  indigo: '#3F3D8F',
  indigoSoft: '#E9E8F3',
  sea: '#0F5260',
  seaSoft: '#E4EEEF',
  pine: '#14532D',
  pineSoft: '#E5EEE8',
  overlayScrim: 'rgba(23, 24, 28, 0.34)',
  badge: {
    birthday: { bg: '#F4EDE0', fg: '#876736' },
    checkin: { bg: '#EBF0F6', fg: '#3A5A85' },
    followup: { bg: '#EBF0F6', fg: '#16325B' },
    done: { bg: '#E7F0EB', fg: '#3D6E59' },
  },
  avatarTints: [
    { bg: '#E3EBF3', fg: '#2C4D75' },
    { bg: '#EDE8DE', fg: '#6E6352' },
    { bg: '#F0E6EA', fg: '#7A4459' },
    { bg: '#DFE8E2', fg: '#2D5241' },
    { bg: '#EFE8DB', fg: '#7A623C' },
  ],
};

export const DEFAULT_PAPER_PALETTE: PaperPalette = paperColors;

export const theme = {
  /** Pre-Editorial Paper palette. Archived; replaced at cutover. */
  colors: slateColors,
  paper: paperColors,
  radius: {
    sm: 6,
    md: 10,
    lg: 14,
    xl: 18,
    '2xl': 28,
    full: 9999,
  },
  spacing: {
    1: 4,
    2: 8,
    3: 12,
    4: 16,
    5: 20,
    6: 24,
    8: 32,
  },
  font: {
    family: 'System' as const,
    serif: 'SourceSerif4' as const,
    serifSemibold: 'SourceSerif4-Semibold' as const,
    sizes: {
      display: 32,
      title: 22,
      section: 17,
      body: 16,
      subhead: 15,
      meta: 13,
      caption: 12,
      tab: 11,
    },
    weights: {
      regular: '400' as const,
      medium: '500' as const,
      semibold: '600' as const,
    },
  },
  motion: {
    pressScale: 0.98,
    durationFast: 150,
    durationBase: 200,
  },
} as const;

export function createPaperText(paper: PaperPalette) {
  return {
    screenTitle: {
      fontFamily: theme.font.serifSemibold,
      fontSize: theme.font.sizes.display,
      lineHeight: 36,
      color: paper.text.primary,
      letterSpacing: -0.5,
    },
    personName: {
      fontFamily: theme.font.serifSemibold,
      fontSize: theme.font.sizes.section,
      lineHeight: 22,
      color: paper.text.primary,
      letterSpacing: -0.2,
    },
    meta: {
      fontFamily: theme.font.family,
      fontSize: theme.font.sizes.meta,
      color: paper.text.secondary,
    },
    eyebrow: {
      fontFamily: theme.font.family,
      fontSize: 11,
      fontWeight: theme.font.weights.semibold,
      letterSpacing: 1.1,
      textTransform: 'uppercase' as const,
      color: paper.text.tertiary,
    },
  };
}

export type PaperTextStyles = ReturnType<typeof createPaperText>;

export const paperText = createPaperText(paperColors);

export type Theme = typeof theme;
