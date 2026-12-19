import assert from 'node:assert/strict';
import test from 'node:test';

import { DEFAULT_PAPER_PALETTE } from '../../constants/theme';
import {
  formatLocalIsoDate,
  isThemePackFetchDue,
  mergePaperPalette,
  parseThemePackPayload,
  resolveThemeState,
  THEME_PACK_REFRESH_INTERVAL_MS,
} from './pack';
import type { ThemePackEntry } from './types';

function localDate(year: number, month: number, day: number): Date {
  return new Date(year, month - 1, day, 12, 0, 0);
}

test('parseThemePackPayload parses valid pack and ignores unknown fields', () => {
  const payload = parseThemePackPayload({
    schemaVersion: 1,
    futureTopLevelField: true,
    themes: [
      {
        id: 'christmas-2026',
        name: 'Christmas 2026',
        startsAt: '2026-12-20',
        endsAt: '2026-12-27',
        priority: 10,
        minAppVersion: '1.6',
        statusBar: 'dark',
        futureEntryField: 'ignored',
        colors: {
          accent: '#1F4D3A',
          background: '#F6F1E8',
          overlayScrim: 'rgba(20, 35, 28, 0.36)',
          text: { primary: '#18211C' },
          badge: { birthday: { bg: '#F2E5D3', fg: '#8B4B36' } },
          avatarTints: [{ bg: '#E1ECE6', fg: '#1F4D3A' }],
          unknownColor: '#123456',
        },
        banner: {
          eyebrow: 'Seasonal note',
          title: 'A quiet Christmas',
          body: 'A small seasonal look for the days ahead.',
          imageUrl: 'https://enzuna.app/themes/christmas-2026/banner.png',
          unknownField: 42,
        },
        decorations: {
          todayHeaderImageUrl: 'https://enzuna.app/themes/christmas-2026/header.png',
          welcomeMarkImageUrl: 'https://enzuna.app/themes/christmas-2026/mark.png',
        },
      },
    ],
  });

  assert.ok(payload);
  assert.equal(payload.schemaVersion, 1);
  assert.equal(payload.themes.length, 1);
  const entry = payload.themes[0];
  assert.equal(entry.id, 'christmas-2026');
  assert.equal(entry.priority, 10);
  assert.equal(entry.colors.accent, '#1F4D3A');
  assert.equal(entry.colors.overlayScrim, 'rgba(20, 35, 28, 0.36)');
  assert.equal(entry.colors.text?.primary, '#18211C');
  assert.equal(entry.colors.badge?.birthday?.bg, '#F2E5D3');
  assert.equal(entry.colors.avatarTints?.length, 1);
  assert.equal(entry.banner?.title, 'A quiet Christmas');
  assert.equal(entry.banner?.imageUrl, 'https://enzuna.app/themes/christmas-2026/banner.png');
  assert.equal(
    entry.decorations?.todayHeaderImageUrl,
    'https://enzuna.app/themes/christmas-2026/header.png',
  );
  assert.equal(
    entry.decorations?.welcomeMarkImageUrl,
    'https://enzuna.app/themes/christmas-2026/mark.png',
  );
});

test('parseThemePackPayload accepts empty themes array and rejects invalid payloads', () => {
  const empty = parseThemePackPayload({ schemaVersion: 1, themes: [] });
  assert.deepEqual(empty, { schemaVersion: 1, themes: [] });

  assert.equal(parseThemePackPayload(null), null);
  assert.equal(parseThemePackPayload({}), null);
  assert.equal(parseThemePackPayload({ schemaVersion: 2, themes: [] }), null);
  assert.equal(parseThemePackPayload({ schemaVersion: 1, themes: 'nope' }), null);
});

test('parseThemePackPayload drops malformed entries, invalid colors, unsafe URLs, and duplicate ids', () => {
  const payload = parseThemePackPayload({
    schemaVersion: 1,
    themes: [
      { id: 'bad-order', startsAt: '2026-12-27', endsAt: '2026-12-20' },
      { id: 'bad-date', startsAt: '2026-02-31', endsAt: '2026-03-01' },
      {
        id: 'partial',
        startsAt: '2026-12-20',
        endsAt: '2026-12-27',
        colors: {
          accent: 'not-a-color',
          background: '#F6F1E8',
          text: { primary: 'rgb(25, 30, 28)', secondary: 'bad' },
        },
        banner: {
          title: 'Hello',
          imageUrl: 'javascript:alert(1)',
        },
        decorations: {
          todayHeaderImageUrl: 'http://example.com/insecure.png',
        },
      },
      {
        id: 'partial',
        startsAt: '2026-12-21',
        endsAt: '2026-12-28',
        colors: { background: '#000000' },
      },
    ],
  });

  assert.ok(payload);
  assert.equal(payload.themes.length, 1);
  const entry = payload.themes[0];
  assert.equal(entry.id, 'partial');
  assert.equal(entry.colors.accent, undefined);
  assert.equal(entry.colors.background, '#F6F1E8');
  assert.equal(entry.colors.text?.primary, 'rgb(25, 30, 28)');
  assert.equal(entry.colors.text?.secondary, undefined);
  assert.equal(entry.banner?.title, 'Hello');
  assert.equal(entry.banner?.imageUrl, undefined);
  assert.equal(entry.decorations, undefined);
});

test('mergePaperPalette preserves Editorial Paper defaults and mirrors accent/navy when one is omitted', () => {
  const fromAccent = mergePaperPalette({
    accent: '#1F4D3A',
    background: '#F6F1E8',
    text: { primary: '#18211C' },
    badge: { birthday: { bg: '#F2E5D3' } },
  });

  assert.equal(fromAccent.accent, '#1F4D3A');
  assert.equal(fromAccent.navy, '#1F4D3A');
  assert.equal(fromAccent.background, '#F6F1E8');
  assert.equal(fromAccent.surface, DEFAULT_PAPER_PALETTE.surface);
  assert.equal(fromAccent.text.primary, '#18211C');
  assert.equal(fromAccent.text.secondary, DEFAULT_PAPER_PALETTE.text.secondary);
  assert.equal(fromAccent.badge.birthday.bg, '#F2E5D3');
  assert.equal(fromAccent.badge.birthday.fg, DEFAULT_PAPER_PALETTE.badge.birthday.fg);
  assert.equal(fromAccent.avatarTints, DEFAULT_PAPER_PALETTE.avatarTints);

  const explicitBoth = mergePaperPalette({ accent: '#1F4D3A', navy: '#16325B' });
  assert.equal(explicitBoth.accent, '#1F4D3A');
  assert.equal(explicitBoth.navy, '#16325B');
});

test('resolveThemeState selects by local date window, priority, and minAppVersion', () => {
  const themes: ThemePackEntry[] = [
    {
      id: 'winter-2026',
      startsAt: '2026-12-01',
      endsAt: '2026-12-31',
      priority: 5,
      statusBar: 'dark',
      colors: { accent: '#2A4A62' },
    },
    {
      id: 'christmas-2026',
      startsAt: '2026-12-20',
      endsAt: '2026-12-27',
      priority: 10,
      minAppVersion: '1.6',
      statusBar: 'dark',
      colors: { accent: '#1F4D3A' },
      banner: { title: 'A quiet Christmas' },
    },
    {
      id: 'future-only',
      startsAt: '2026-12-20',
      endsAt: '2026-12-27',
      priority: 20,
      minAppVersion: '2.0',
      statusBar: 'light',
      colors: { accent: '#8B2635' },
    },
  ];

  // Before Christmas window, Winter wins
  const dec19 = resolveThemeState({
    themes,
    appVersion: '1.6',
    now: localDate(2026, 12, 19),
    seasonalThemesEnabled: true,
  });
  assert.equal(dec19.activeTheme?.id, 'winter-2026');
  assert.equal(dec19.paper.accent, '#2A4A62');

  // Inside Christmas window on v1.6: future-only (min 2.0) skipped, Christmas beats Winter by priority
  const dec24 = resolveThemeState({
    themes,
    appVersion: '1.6',
    now: localDate(2026, 12, 24),
    seasonalThemesEnabled: true,
  });
  assert.equal(dec24.activeTheme?.id, 'christmas-2026');
  assert.equal(dec24.paper.accent, '#1F4D3A');
  assert.equal(dec24.activeBanner?.title, 'A quiet Christmas');

  // On v2.0, future-only qualifies and wins by priority
  const dec24v2 = resolveThemeState({
    themes,
    appVersion: '2.0',
    now: localDate(2026, 12, 24),
    seasonalThemesEnabled: true,
  });
  assert.equal(dec24v2.activeTheme?.id, 'future-only');
  assert.equal(dec24v2.statusBar, 'light');

  // Outside all windows, falls back to Editorial Paper
  const jan2 = resolveThemeState({
    themes,
    appVersion: '1.6',
    now: localDate(2027, 1, 2),
    seasonalThemesEnabled: true,
  });
  assert.equal(jan2.activeTheme, null);
  assert.equal(jan2.paper.accent, DEFAULT_PAPER_PALETTE.accent);
  assert.equal(jan2.activeBanner, null);
});

test('resolveThemeState forces Editorial Paper when seasonalThemesEnabled is false', () => {
  const themes: ThemePackEntry[] = [
    {
      id: 'christmas-2026',
      startsAt: '2026-12-20',
      endsAt: '2026-12-27',
      priority: 10,
      statusBar: 'light',
      colors: { accent: '#1F4D3A', background: '#F6F1E8' },
      banner: { title: 'A quiet Christmas' },
      decorations: { todayHeaderImageUrl: 'https://enzuna.app/themes/christmas-2026/header.png' },
    },
  ];

  const disabled = resolveThemeState({
    themes,
    appVersion: '1.6',
    now: localDate(2026, 12, 24),
    seasonalThemesEnabled: false,
  });

  assert.equal(disabled.activeTheme, null);
  assert.equal(disabled.paper, DEFAULT_PAPER_PALETTE);
  assert.equal(disabled.statusBar, 'dark');
  assert.equal(disabled.activeBanner, null);
  assert.deepEqual(disabled.decorations, {});
});

test('resolveThemeState hides banner when dismissed for active theme only', () => {
  const themes: ThemePackEntry[] = [
    {
      id: 'christmas-2026',
      startsAt: '2026-12-20',
      endsAt: '2026-12-27',
      priority: 10,
      statusBar: 'dark',
      colors: { accent: '#1F4D3A' },
      banner: { title: 'A quiet Christmas' },
    },
  ];

  const dismissed = resolveThemeState({
    themes,
    appVersion: '1.6',
    now: localDate(2026, 12, 24),
    seasonalThemesEnabled: true,
    dismissedBannerThemeId: 'christmas-2026',
  });
  assert.equal(dismissed.activeTheme?.id, 'christmas-2026');
  assert.equal(dismissed.paper.accent, '#1F4D3A');
  assert.equal(dismissed.activeBanner, null);

  const dismissedOther = resolveThemeState({
    themes,
    appVersion: '1.6',
    now: localDate(2026, 12, 24),
    seasonalThemesEnabled: true,
    dismissedBannerThemeId: 'easter-2026',
  });
  assert.equal(dismissedOther.activeBanner?.title, 'A quiet Christmas');
});

test('formatLocalIsoDate and isThemePackFetchDue behave as expected', () => {
  assert.equal(formatLocalIsoDate(localDate(2026, 12, 5)), '2026-12-05');

  const now = 1_700_000_000_000;
  assert.equal(isThemePackFetchDue(null, now), true);
  assert.equal(isThemePackFetchDue(now - THEME_PACK_REFRESH_INTERVAL_MS + 1000, now), false);
  assert.equal(isThemePackFetchDue(now - THEME_PACK_REFRESH_INTERVAL_MS, now), true);
});
