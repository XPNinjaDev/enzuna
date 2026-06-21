export const theme = {
  colors: {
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
    badge: {
      birthday: { bg: '#F4ECDD', fg: '#8A6E3E' },
      checkin: { bg: '#E8EEF5', fg: '#3A5A85' },
      followup: { bg: '#EDEAE2', fg: '#6B6B6B' },
      done: { bg: '#E8EFE9', fg: '#3F6A55' },
    },
  },
  radius: {
    sm: 6,
    md: 10,
    lg: 14,
    xl: 20,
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
    sizes: {
      display: 28,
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

export type Theme = typeof theme;
