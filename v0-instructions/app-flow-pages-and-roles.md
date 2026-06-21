# App Flow, Pages & Roles — Personal CRM

## Site Map (Top Level)

```
Onboarding (first launch only)
│
├── Today          ← default home
├── People
│   └── Person Profile
│       ├── Overview
│       ├── Family & People
│       ├── Life Events
│       ├── Preferences
│       └── Follow-ups
└── Settings
    ├── Notifications
    ├── Check-in Interval (v1: global 3 months)
    └── About & Privacy
```

---

## Pages

### Onboarding

**Purpose:** Explain value, request permissions, set calm expectations in under 60 seconds.

- Screen 1 — Why this exists ("Remember what matters about people you care about")
- Screen 2 — Contacts permission ("Stays on your phone")
- Screen 3 — Notifications permission ("Gentle reminders, never spam")

---

### Today (Home)

**Purpose:** Show what deserves attention right now — one glance before your day.

- Today's birthdays
- Pending follow-ups (life events, to-dos)
- Check-in nudges (3+ months since last met)
- Empty state: "Nothing due today — you're all caught up"

---

### People

**Purpose:** Browse and search every synced contact with relationship context.

- Search bar — instant filter by name
- Sort: A–Z (default), last met, recently updated
- Row shows: photo, name, last met relative date, badge if birthday this week
- Tap → Person Profile

---

### Person Profile

**Purpose:** Single place for everything you know about one person.

**Header (sticky)**

- Photo, name, birthday
- Quick action: **"Met today"** — one tap logs last met
- Quick action: **"Add note"** — inline freeform entry

**Sections (scrollable)**

| Section | Purpose |
|---------|---------|
| Overview | How you met, freeform notes, last met detail |
| Family & People | Partner, kids, pets — names and ages |
| Life Events | Timestamped moments with optional follow-up |
| Preferences | Gift ideas, topics, places |
| Follow-ups | Your to-dos tied to this person |

---

### Settings

**Purpose:** Control reminders and understand privacy — minimal options, no clutter.

- Notification toggles — birthdays, life events, check-ins
- Global check-in interval — 3 months (v1, read-only label; editable in v2)
- About — device-only privacy statement
- Export backup (v1.1)

---

## User Roles & Permissions

### V1 — Single User (You)

| Role | Access |
|------|--------|
| Owner | Full read/write on all data |
| Other users | None — app is single-user, no sharing |

No login. No admin. No roles beyond owner.

Device permissions required:

| Permission | Why | Fallback |
|------------|-----|----------|
| Contacts (read) | Sync friends from phone | Manual contact add in v1.1 |
| Notifications | Birthday, follow-up, check-in pushes | In-app Today feed still works |
| Face ID (v1.1) | Optional app lock | PIN fallback |

### V2 — Multi-User (Future)

| Role | Access |
|------|--------|
| Account owner | Full CRUD on own data; sync across devices |
| Guest / shared | Not in scope for v2 initial launch |

---

## Key User Journeys

### Journey 1 — Before Meeting a Friend

1. Open app → **People** → search name
2. Scan profile — kids, recent life event, open follow-up

**Success:** Prepared in under 15 seconds.

---

### Journey 2 — After Hanging Out

1. Open profile → tap **"Met today"**
2. Add a quick note or new life event
3. Optionally mark a follow-up for later

**Success:** Logged in under 30 seconds, one hand.

---

### Journey 3 — Morning Check-in

1. Open app → **Today** tab (default)
2. See birthday or "haven't seen Alex in 3 months"
3. Tap notification or row → land on profile → send a message or plan a meetup

**Success:** One nudge leads to one meaningful action.

---

## Navigation Rules

- **Today** is the default tab on every launch
- Back from Person Profile → returns to previous list (People or Today)
- Deep link from notification → opens Person Profile directly
- No tab bar on Onboarding or first-time permission screens
- Profile sections expand inline — avoid nested navigation stacks

---

## Screen Priority (Build Order)

1. People list + search
2. Person Profile (all sections)
3. Today feed
4. Onboarding + permissions
5. Settings
6. Notification deep links

---

## V2 Flow Additions (Future)

- Sign-in screen before sync
- Per-contact settings — custom check-in interval, birthday lead time
- Onboarding variant for new users (broader market)
- Data export / account deletion (compliance)
