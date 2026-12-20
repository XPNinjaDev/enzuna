# Enzuna Marketing Screenshots

High-resolution screenshots and marketing images for the Enzuna website. All screens use **fictional dummy data** (Alex Morgan, Maya Rosen, Daniel Kim, etc.). Safe for public marketing.

Screens are rendered from HTML mockups that mirror the **shipped Editorial Paper app UI**. Dummy data only. When the app UI changes, update `screens.html` and `styles.css`, then regenerate.

## Quick use

| Use case | File |
|----------|------|
| Landing page hero | `hero/hero-3-screens.png` |
| Feature: reminders | `hero/feature-reminders.png` |
| Feature: profiles | `hero/feature-profiles.png` |
| Feature: privacy | `hero/feature-private.png` |
| Screenshot gallery | `screenshots/01-today.png` … `38-feedback-topic.png` |

## Phone screenshots (1170×2532 @3x)

| File | Screen | Best for |
|------|--------|----------|
| `01-today.png` | Today feed | Hero, gentle nudges |
| `02-people.png` | People list | Contacts, lists, search |
| `03-profile.png` | Alex Morgan profile | Notes and collapsed sections |
| `04-profile-family.png` | Family & close ones | Partner, kids, pets |
| `05-profile-preferences.png` | Preferences | Gift ideas, topics, places, avoid |
| `06-onboarding-welcome.png` | Welcome onboarding | First impression |
| `07-onboarding-notifications.png` | Notifications onboarding | Reminders |
| `08-settings.png` | Settings | Reminder controls |
| `09-today-empty.png` | Today, all caught up | Quiet empty state |
| `10-today-completed.png` | Today, completed expanded | Undo a finished follow-up |
| `11-people-family.png` | People, Family list | List filter |
| `12-people-walkthrough.png` | People walkthrough hint | First-run People |
| `13-profile-followups.png` | Profile follow-ups | Open and past to-dos |
| `14-profile-details.png` | Personal details | Contact fields |
| `15-profile-overview.png` | Overview | How you met, last catch-up |
| `16-notes.png` | Notes history | Journal entries |
| `17-note-composer.png` | Note composer sheet | Add a private note |
| `18-feedback.png` | Send feedback | Support form |
| `19-feedback-success.png` | Feedback sent | Confirmation |
| `20-onboarding-contacts.png` | Contacts onboarding | Local-first contacts |
| `21-onboarding-intro.png` | Intro onboarding | Quiet Today metaphor |
| `22-list.png` | Edit list | List members |
| `23-list-add-people.png` | Add people to a list | Multi-select |
| `24-sort-sheet.png` | Sort people sheet | A–Z, last in touch, recently updated |
| `25-create-list.png` | Create list sheet | New list |
| `26-manage-lists.png` | Manage lists sheet | Reorder and delete lists |
| `27-checkin-later.png` | Check-in later sheet | Snooze or mute a nudge |
| `28-followup-later.png` | Follow-up later sheet | Tomorrow or delete |
| `29-recurrence.png` | Custom recurrence | Repeat rules |
| `30-walkthrough.png` | Profile setup checklist | Start with one person |
| `31-birthday-picker.png` | Birthday picker sheet | Date wheel |
| `32-settings-privacy.png` | Settings privacy | Device-only messaging |
| `33-whats-new.png` | What's new | Release notes and update emails |
| `34-today-whats-new.png` | Today, What's new card | Prominent update notice |
| `35-today-checkin.png` | Today, quick check-in | In-app feedback prompt |
| `36-today-related-birthday.png` | Today, related birthday | Family birthday reminder |
| `37-related-picker.png` | Related person picker | Link a partner from contacts |
| `38-feedback-topic.png` | Feedback from What's new | Topic chip on the form |

## Release newsletter screens (v2.0)

| File | Change | App source |
|------|--------|------------|
| `change-editorial-paper.png` | A warmer paper look | `app/(tabs)/index.tsx` |
| `change-whats-new.png` | What's new in the app | `app/whats-new.tsx` |
| `change-dated-notes.png` | Dated notes on each profile | `components/people/PersonNotes.tsx` |
| `change-family-link.png` | Link family to contacts | `app/person/[id].tsx` |
| `change-related-birthday.png` | Birthdays for partners, kids, and pets | `lib/database/today.ts` |
| `change-quick-checkin.png` | Quick check-in on Today | `components/today/FeedbackPromptCard.tsx` |
| `change-seasonal-themes.png` | Seasonal themes | `app/(tabs)/settings.tsx` |
| `change-update-emails.png` | Optional update notes by email | `app/whats-new.tsx` |
| `change-permissions.png` | Turn skipped permissions back on | `app/(tabs)/settings.tsx` |

## Historical release screens

`change-*.png` files stay as shipped for past newsletters. They are no longer recaptured from the current mockups.

## Marketing composites (1200×630 or 2400×1400)

| File | Description |
|------|-------------|
| `hero-3-screens.png` | Three phones fanned: Today · People · Profile |
| `feature-reminders.png` | Today + notifications onboarding with copy |
| `feature-profiles.png` | Profile + family section with copy |
| `feature-private.png` | Settings + welcome with privacy copy |

## Regenerating

Mockups match Editorial Paper tokens (`#F9F7F3` background, `#16325B` navy, Source Serif 4 titles).

```bash
cd marketing
npm install
npm run all          # screenshots + hero images
npm run capture      # phone screenshots only
npm run hero         # marketing composites only
npm run play-store   # Play Console icon, panorama screenshots, and feature graphic
```

### UI sync sources

| Mockup screen | Expo source |
|---------------|-------------|
| Today | `app/(tabs)/index.tsx` |
| People | `app/(tabs)/people.tsx` |
| Profile | `app/person/[id].tsx` |
| Notes | `app/person/notes.tsx` |
| Settings | `app/(tabs)/settings.tsx` |
| Feedback | `app/feedback.tsx` |
| Lists | `app/list/[id]/index.tsx`, `app/list/[id]/add-people.tsx` |
| Onboarding | `app/onboarding/*` |
| Recurrence | `app/person/recurrence.tsx` |
| What's new | `app/whats-new.tsx` |
| Related people | `app/person/[id].tsx`, `components/profile/RelatedPersonPickerSheet.tsx` |
| Today cards | `components/today/WhatsNewCard.tsx`, `components/today/FeedbackPromptCard.tsx` |

All names and details are fictional. Safe for public marketing.
