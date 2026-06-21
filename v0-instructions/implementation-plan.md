# Implementation Plan — Personal CRM

## Overview

Build a cross-platform mobile app (iOS + Android) for personal relationship memory. Solo developer, v1 for daily personal use. Target: usable MVP in 6–8 weeks with weekly checkpoints.

---

## Team Roles

| Role | Who | Focus |
|------|-----|-------|
| Product & design | You | Workflows, copy, usability |
| Engineering | You (or AI-assisted) | React Native / Expo build |
| QA | You | Real-world testing with your contacts |
| Usability tester | 3 friends (monthly, v2 prep) | Confusion points before public launch |

---

## Phase 0 — Setup (Week 1)

### Tasks

- [ ] Initialize Expo project with TypeScript
- [ ] Configure Expo Router (file-based navigation)
- [ ] Set up SQLite schema and migrations
- [ ] Add expo-contacts, expo-notifications, expo-sqlite
- [ ] Create dev builds for iOS simulator and Android emulator
- [ ] Define design tokens (colors, type, spacing) from design-guidelines.md

### Checkpoint

- App launches on both platforms
- Empty home screen with placeholder navigation
- SQLite reads/writes a test record

---

## Phase 1 — Contacts Foundation (Week 2)

### Tasks

- [ ] Request and handle Contacts permission (both platforms)
- [ ] Fetch and display device contacts list
- [ ] Link device contact → PersonProfile on first open
- [ ] Search contacts by name
- [ ] Show contact photo, phone, email, birthday from device
- [ ] Handle permission denied state with clear messaging

### Checkpoint

- You can browse all phone contacts in the app
- Tapping a contact creates or opens their profile shell

---

## Phase 2 — Profile & Data Entry (Weeks 3–4)

### Tasks

- [ ] PersonProfile CRUD — notes, how we met, last met
- [ ] RelatedPerson section — add/edit/remove partner, kids, pets
- [ ] LifeEvent section — add events with follow-up toggle
- [ ] Preference section — categorized quick entries
- [ ] FollowUp section — to-dos with optional due date
- [ ] Auto-save on blur; undo snackbar on delete
- [ ] Last-met quick action — "Met today" one-tap button

### Checkpoint

- Full profile usable for 5 real friends
- Data persists across app restarts
- You log a meetup in under 10 seconds

---

## Phase 3 — Reminders & Notifications (Week 5)

### Tasks

- [ ] Schedule local push for birthdays (day-of, 9 AM default)
- [ ] Life event follow-up scheduler on event create
- [ ] Check-in nudge — query lastMetDate; fire at 3-month threshold
- [ ] Notification tap → open relevant profile
- [ ] Background refresh to reschedule on data change
- [ ] Settings: enable/disable notification types

### Checkpoint

- Test birthday fires on a test contact
- Check-in nudge fires for a contact with old lastMetDate
- Tapping notification lands on correct profile

---

## Phase 4 — Home & Polish (Week 6)

### Tasks

- [ ] Home screen — "Today" feed: birthdays, follow-ups, check-ins due
- [ ] People list — sort by last met, recently updated, A–Z
- [ ] Empty states with calm, helpful copy
- [ ] Loading and error states
- [ ] App icon and splash screen
- [ ] Onboarding flow — 3 screens: purpose, contacts permission, notifications permission

### Checkpoint

- Morning open shows what needs attention today
- Full flow: onboarding → sync → add note → get reminder works end-to-end

---

## Phase 5 — Personal Dogfood (Weeks 7–8)

### Tasks

- [ ] Import all real contacts you care about
- [ ] Use app daily for 14+ days
- [ ] Log top 3 confusion points
- [ ] Fix top 3 before calling v1 done
- [ ] Build release binaries for your personal devices (TestFlight / APK)

### Checkpoint

- You used the app before 3 real meetups and felt prepared
- No data loss bugs in 2 weeks of daily use

---

## Timeline Summary

| Week | Phase | Deliverable |
|------|-------|-------------|
| 1 | Setup | Project scaffold, DB, design tokens |
| 2 | Contacts | Synced contact list |
| 3–4 | Profiles | Full per-person data model |
| 5 | Notifications | All three reminder types live |
| 6 | Polish | Home feed, onboarding, release-ready UI |
| 7–8 | Dogfood | Real-world validation on your phone |

---

## Rituals

### Weekly (During Build)

- **15-min review** — What did I use? What did I skip?
- **One confusion fix** — Address the single worst friction point

### Monthly (V2 Prep)

- **3 users × 30 min** — Watch someone try the app silently
- **Top 3 confusion list** — Fix before adding features
- **Trim check** — Remove anything unused for 2 weeks

### Before V2

- 30-day personal usage streak
- Written list of what v2 must solve (sync, customization)
- Privacy architecture doc before writing cloud code

---

## Optional Integrations

### V1 — Skip

- No cloud, no calendar, no messaging APIs
- Keeps scope tight and data on-device

### V1.1

- **Local file export** — JSON backup to Files app / Google Drive manually
- **Face ID app lock** — expo-local-authentication

### V2

- **Supabase or Firebase** — auth + encrypted sync
- **Apple/Google sign-in** — frictionless account creation
- **Calendar read** — surface upcoming meetings with known contacts (opt-in)

---

## Definition of Done (V1)

- [ ] Syncs iOS and Android contacts
- [ ] Full profile fields from masterplan
- [ ] Three reminder types via push
- [ ] Device-only — zero network dependency
- [ ] Calm UI per design-guidelines.md
- [ ] Personally used before 3+ real-world meetups
- [ ] Top 3 dogfood issues resolved
