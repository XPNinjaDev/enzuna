# Data Model Addendum

Fields and categories introduced in the Lovable prototype beyond the original `masterplan.md`. Include these in the Expo SQLite schema.

---

## PersonProfile: additional fields

| Field | Type | Example | Notes |
|-------|------|---------|-------|
| `birthdayDay` | int? | 14 | Structured birthday (from Personal details section) |
| `birthdayMonth` | int? | 3 | 1–12 |
| `birthdayYear` | int? | 1987 | Optional; "Year is optional" in UI |
| `nationality` | text? | British | New in Lovable |
| `profession` | text? | Product Manager | New in Lovable |
| `relationshipStatus` | text? | Married | Shown in Family & People header |

Age can be computed from birthday when year is set (UI shows "39y").

---

## RelatedPerson: unchanged structure, expanded types

| `relationship` value | UI label |
|---------------------|----------|
| `partner` | PARTNER |
| `kid` | KID |
| `other` | OTHER (pets, etc., e.g. "Banjo · 4 · golden retriever") |

Fields per row: `name`, `birthdayDay/Month/Year`, `notes`.

---

## Preference: category enum

| Category | Example from prototype |
|----------|---------------------|
| `gifts` | Vinyl records, small-batch coffee |
| `topics` | Building teams, fatherhood, slow cooking |
| `places` | Low-key wine bars, sushi counters |
| `avoid` | Loud restaurants, surprise plans |

---

## LifeEvent: UI fields

| Field | Type | Notes |
|-------|------|-------|
| `whenLabel` | text | Display date e.g. "Mar 2026", "Jan 2026" |
| `title` | text | "Started as Head of Engineering at North" |
| `note` | text? | Optional italic note |
| `followUpEnabled` | bool | From original PRD |

---

## FollowUp: UI fields

| Field | Type | Notes |
|-------|------|-------|
| `description` | text | Task text |
| `dueDate` | date? | dd/mm/yyyy picker |
| `reminderScheduled` | bool | "Set reminder" button state |
| `completed` | bool | Circular checkbox |

---

## Today feed: query logic

Sections map to data:

| Today section | Source |
|---------------|--------|
| Birthday today | Contacts/profiles where birthday matches today |
| Follow-ups | Open `FollowUp` rows + life events with `followUpEnabled` |
| Maybe reach out | Profiles where `lastMetDate` > 3 months ago |
