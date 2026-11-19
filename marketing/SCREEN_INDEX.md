# Enzuna Marketing Screenshots

High-resolution screenshots and marketing images for the Enzuna website. All screens use **fictional dummy data** (Alex Morgan, Maya Rosen, Daniel Kim, etc.) — safe for public marketing.

Screens are rendered from HTML mockups that mirror the **shipped Expo app UI** (`mobile/app/`), not the original Lovable prototype. Dummy data only — no real names, phone numbers, or notes. When the app UI changes, update `screens.html` and `styles.css`, then regenerate.

## Quick use

| Use case | File |
|----------|------|
| Landing page hero | `hero/hero-3-screens.png` |
| Feature: reminders | `hero/feature-reminders.png` |
| Feature: profiles | `hero/feature-profiles.png` |
| Feature: privacy | `hero/feature-private.png` |
| Screenshot gallery | `screenshots/01-today.png` … `08-settings.png` |

## Phone screenshots (1170×2532 @3x)

| File | Screen | Best for |
|------|--------|----------|
| `01-today.png` | Home tab, Today feed | Hero, “gentle nudges” section |
| `02-people.png` | People list | Contacts sync, browse/search |
| `03-profile.png` | Alex Morgan profile | Rich contact detail |
| `04-profile-family.png` | Family & people | Kids, partner, pets |
| `05-profile-preferences.png` | Preferences & follow-ups | Gift ideas, topics, tasks |
| `06-onboarding-welcome.png` | Welcome onboarding | App positioning, first impression |
| `07-onboarding-notifications.png` | Notifications onboarding | Reminders feature |
| `08-settings.png` | Settings | Privacy, device-only messaging |
| `09-profile-followup.png` | Follow-up opened from Today | Review and complete the selected to-do |
| `10-profile-followup-done.png` | Completed follow-up | Past follow ups and Undo state |

## Release newsletter screens (v1.0.15+)

Each file maps 1:1 to a shipped app screen. Before each release:

1. Add `MANUAL_RELEASE_NOTES` in `enzuna-web/scripts/lib/sync-app-release.ts`
2. Add a focused `#screen-release-*` mockup (`.release-shot` crop) in `screens.html`
3. Register in `capture.mjs` → `RELEASE_SCREENS` and re-run `npm run capture`

See `.cursor/rules/release-mockups.mdc` and `enzuna-web/.cursor/rules/release-newsletter.mdc`.

| File | App source |
|------|------------|
| `change-snooze-reminders.png` | `app/(tabs)/settings.tsx` — Check-in interval |
| `change-keyboard-forms.png` | `components/ui/NationalityPickerField.tsx` |
| `change-recurring-followups.png` | `app/person/recurrence.tsx` |
| `change-current-location.png` | `components/ui/LocationPickerField.tsx` |
| `change-first-met-anniversary.png` | `app/person/[id].tsx` — Overview, First met date |
| `change-past-followups.png` | `app/(tabs)/index.tsx` — Past follow ups on Today |
| `change-birthday-picker.png` | `components/ui/BirthdayPickerField.tsx` |
| `change-feedback-photos.png` | `app/feedback.tsx` — Photo attachments |
| `change-followup-dates.png` | `app/person/[id].tsx` — Past follow ups with completion dates |
| `change-followup-reopen.png` | `app/person/[id].tsx` — Opened completed follow-up |
| `change-today-due.png` | `app/(tabs)/index.tsx` — Follow-ups due today or overdue |
| `change-notebook-backup.png` | `app/(tabs)/settings.tsx` — Export and import notebook |
| `change-lists.png` | `app/(tabs)/people.tsx` — PeopleFilterBar, Family selected |
| `change-recently-updated.png` | `components/people/PeopleSortSheet.tsx` — Sort, Recently updated selected |
| `change-walkthrough.png` | `components/profile/ProfileSetupChecklist.tsx` — Start with one person |
| `change-onboarding-intro.png` | `app/onboarding/intro.tsx` — Pick one person or look around |

## Marketing composites (1200×630 or 2400×1400)

| File | Description |
|------|-------------|
| `hero-3-screens.png` | Three phones fanned: Today · People · Profile |
| `feature-reminders.png` | Today + notifications onboarding with copy |
| `feature-profiles.png` | Profile + family section with copy |
| `feature-private.png` | Settings + welcome with privacy copy |

## Regenerating

Mockups match Expo design tokens (`#FAFAF8` background, `#4A6FA5` accent, etc.) and component patterns from `mobile/constants/theme.ts`.

```bash
cd marketing
npm install
npm run all          # screenshots + hero images
npm run capture      # phone screenshots only
npm run hero         # marketing composites only
```

Edit dummy data in `screens.html` (see UI sync checklist comment at top of file), then re-run `npm run all`.

### UI sync sources

| Mockup screen | Expo source |
|---------------|-------------|
| Today | `mobile/app/(tabs)/index.tsx` |
| People | `mobile/app/(tabs)/people.tsx` |
| Profile | `mobile/app/person/[id].tsx` |
| Settings | `mobile/app/(tabs)/settings.tsx` |
| Onboarding | `mobile/app/onboarding/welcome.tsx`, `notifications.tsx` |

## Website suggestions

- **Hero:** `hero-3-screens.png` with headline “Remember what matters about people you care about.”
- **Gallery:** Use `01`, `02`, `03`, `05` in a horizontal scroll or grid.
- **Privacy section:** Pair `08-settings.png` with copy about device-only storage.
- **Social / OG:** `feature-reminders.png` or `feature-private.png` (1200×630, ready for Open Graph).

All names and details are fictional — safe for public marketing.
