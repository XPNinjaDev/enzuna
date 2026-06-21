# Masterplan — Personal CRM

## Elevator Pitch (30 sec)

A calm, private mobile app that sits on top of your phone contacts and helps you remember what matters about the people you care about. Sync friends from Contacts, add notes about their lives, and get gentle push reminders before birthdays, follow-ups, and long gaps since you last met. Built for one person first — you — so you never walk into a catch-up feeling unprepared or guilty.

---

## Problem & Mission

### Problem

- You have many friends but don't see them often
- Between meetups, personal details fade — kids' names, life events, preferences
- Forgetting feels bad and makes catch-ups awkward
- Phone Contacts stores numbers, not relationships

### Mission

Give extraverts a quiet, private place to hold relationship memory — without social pressure, feeds, or cloud dependency in v1.

---

## Target Audience

### V1 — Just You

- Primary user: you
- Social, many acquaintances, values showing up thoughtfully
- Wants privacy and calm over features and scale

### V2 — Broader Market

- Anyone with a large social circle who struggles with relationship recall
- Privacy-conscious users who want a personal CRM, not LinkedIn
- Positioning: "relationship memory," not "networking tool"

---

## Core Features

### V1

**Contacts**

- Read and sync contacts from iOS Contacts / Android Contacts
- Link app profile to native contact record
- Show name, photo, phone, email from device

**Per-Person Profile**

- Freeform notes
- Last time you met (date + optional note)
- How you know them
- People in their life — partner, kids (names + ages), pets
- Life events — wedding, new job, move, health news, etc.
- Preferences — gift ideas, topics, favorite places
- Follow-ups — "ask about their trip," "send that article"

**Reminders & Notifications**

- Birthday — push notification day-of
- Life events — follow-up nudges (e.g. new job news)
- Check-in — push if no meetup logged in 3 months (global default)
- All via push notifications

**Experience**

- Calm, journal-like UI
- Device-only storage — no account, no cloud
- Fast lookup before meeting someone

### V2

- Cloud sync with sign-in and encrypted backup
- Customizable birthday lead time (not just day-of)
- Per-contact check-in interval overrides
- Broader audience — onboarding, privacy policy, support

---

## High-Level Tech Stack

| Layer | Choice | Reasoning |
|-------|--------|-----------|
| Mobile framework | **React Native (Expo)** | One codebase for iOS + Android; strong contacts and notification libraries; fast iteration for solo v1 |
| Local database | **SQLite (expo-sqlite)** | Reliable, structured storage for profiles, events, reminders; works fully offline |
| Contacts access | **expo-contacts** | Native iOS/Android Contacts API wrapper |
| Notifications | **expo-notifications** | Local scheduled push; no server needed for v1 |
| State management | **Lightweight (Zustand or React Context)** | Simple app; avoid over-engineering |
| Navigation | **Expo Router** | File-based routing; familiar patterns |

### Why Not Native Swift + Kotlin?

- Solo v1 for one user — speed matters more than platform-perfect UI
- Feature set is CRUD + notifications — cross-platform is sufficient
- Revisit native modules only if Contacts edge cases block release

### Why Device-Only for V1?

- Matches calm & private positioning
- No auth, backend, or compliance overhead
- Validates daily usefulness before investing in sync infrastructure

---

## Conceptual Data Model

### Contact (synced from device)

- `deviceContactId` — link to native contact
- `displayName`, `phone`, `email`, `photoUri`
- `birthday` — from device or manual override

### PersonProfile (app-owned, 1:1 with Contact)

- `contactId`
- `howWeMet` — text
- `lastMetDate` — date
- `lastMetNote` — optional text
- `freeformNotes` — text
- `checkInIntervalMonths` — null in v1 (uses global 3); override in v2
- `createdAt`, `updatedAt`

### RelatedPerson

- `profileId`
- `relationship` — partner, child, pet, etc.
- `name`
- `ageOrBirthYear` — optional
- `notes` — optional

### LifeEvent

- `profileId`
- `title` — e.g. "Started new job at Acme"
- `eventDate`
- `followUpEnabled` — boolean
- `followUpDate` — optional scheduled date
- `notes`

### Preference

- `profileId`
- `category` — gift, topic, place, food, etc.
- `value` — text

### FollowUp

- `profileId`
- `description` — e.g. "Ask about Portugal trip"
- `dueDate` — optional
- `completed` — boolean

### Reminder (computed + scheduled)

- `type` — birthday, life_event, check_in
- `profileId`
- `scheduledAt`
- `notificationId` — link to local notification

---

## UI Principles (Krug-Based)

- **Don't make me think** — one obvious action per screen
- **Scan, don't read** — name and last-met date visible immediately
- **Three mindless clicks** — find person → see profile → log a note
- **Calm over clever** — no gamification, streaks, or social badges
- **Forgiving** — undo on delete; soft confirmations, not alarms
- **Big picture first** — home shows who needs attention today; details on tap

---

## Security Notes

### V1 (Device-Only)

- Data never leaves device unless user exports
- No network calls for core features
- Sensitive: contacts, family details, health-related life events
- Recommend optional **device passcode / Face ID app lock** in v1.1
- No analytics or third-party SDKs in v1

### V2 (Cloud Sync)

- End-to-end encryption or encrypted-at-rest with user-held keys
- GDPR-ready data export and deletion
- Clear privacy policy before sign-up
- Minimal data collection — only what sync requires

---

## Roadmap

### MVP (V1) — "Remember & Nudge"

- Contact sync
- Full per-person profiles
- Push reminders (birthday, life event, 3-month check-in)
- Device-only storage
- iOS + Android builds for personal use

### V1.1 — "Feel Safer"

- App lock (Face ID / PIN)
- Manual contact import fallback
- Export backup to local file

### V2 — "Grow Carefully"

- Account + encrypted cloud sync
- Customizable birthday lead times
- Per-contact check-in intervals
- Onboarding for new users
- Privacy policy + app store public release

### Future Ideas

- Widget — "Meeting Alex today" quick glance
- Calendar integration — pre-meet brief
- Voice note capture after hangouts
- AI summary before meetups (opt-in, v3+)
- Shared couple/family mode
- Apple Watch / Wear OS glance

---

## Risks & Mitigations

| Risk | Mitigation |
|------|------------|
| Contacts permission denied | Clear onboarding explaining why; manual add fallback in v1.1 |
| Notification fatigue | Calm defaults; batch quiet hours setting in v1.1 |
| Data loss (device-only) | Local export backup in v1.1; warn on first launch |
| Cross-platform contact differences | Test iOS/Android contact fields early; abstract sync layer |
| Scope creep before daily use | Ship MVP to yourself first; use for 30 days before v2 |
| Privacy trust in v2 | E2E encryption story; no ads; transparent policy |

---

## Future Ideas (Parking Lot)

- Location-based "you're near Sam's neighborhood" nudge
- Photo memory attached to life events
- Relationship graph (who knows whom)
- Integration with iMessage/WhatsApp for "last chatted" signal
- Gentle AI: "You haven't asked about Maria's kid since birth"
