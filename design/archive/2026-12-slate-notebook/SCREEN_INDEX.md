# Screen Index

Catalog of all handoff screenshots. Use alongside `DESIGN_TOKENS.md` when rebuilding in Expo.

---

## Onboarding

| File | Screen | Key elements |
|------|--------|--------------|
| `onboarding/01-welcome.png` | Welcome | Progress dots, icon, "Remember what matters…", Continue / Not now |
| `onboarding/02-contacts-permission.png` | Contacts | "Stays on your phone", Allow contacts / Not now |
| `onboarding/03-notifications-permission.png` | Notifications | "Gentle reminders, never spam", Allow notifications |

---

## Today (Home)

| File | Screen | Key elements |
|------|--------|--------------|
| `today/01-home-with-items.png` | Today feed | Date header, Birthday today card, Follow-ups list, Maybe reach out + Check in buttons |

**Sections on Today:**
- **Birthday today**: avatar row, "Send a small note, no pressure", Birthday badge
- **Follow-ups**: bullet list with person name subtext
- **Maybe reach out**: check-in nudges with "Check in" pill buttons; footer copy "No urgency…"

**Missing:** empty state screenshot (capture from Lovable if needed).

---

## People

| File | Screen | Key elements |
|------|--------|--------------|
| `people/01-list.png` | People list | Search bar, sort pills (A–Z, Last met, Recently updated), rows with avatar, last met, badges, Check in |

---

## Person Profile

| File | Screen | Key elements |
|------|--------|--------------|
| `profile/01-header-personal-details-overview.png` | Profile top | Sticky header, Met today + Add note, Personal details (birthday, nationality, profession), Overview |
| `profile/02-family-and-people.png` | Family | Relationship status, partner card, kid cards, Remove actions |
| `profile/03-life-events.png` | Life events | Event cards with date dot, + Add kid/partner/person buttons |
| `profile/04-life-events-preferences-followups.png` | Mixed scroll | Life events, Preferences collapsed, Follow-ups expanded |
| `profile/05-follow-ups-expanded.png` | Follow-ups | Checkbox, date picker, Set reminder, + Add a follow-up |
| `profile/06-preferences-expanded.png` | Preferences | Gifts, Topics, Places, Avoid categories |
| `profile/07-add-note.png` | Add note | Inline note composer, Cancel / Save |
| `profile/08-met-today-logged.png` | Met today done | "Logged today" with checkmark, green "Met today" badge |

---

## Settings

| File | Screen | Key elements |
|------|--------|--------------|
| `settings/01-settings.png` | Settings | Notification toggles, Check-in interval (3 months, v1), About & privacy, Device only badge |

---

## Components (inline forms)

| File | Component | Key elements |
|------|-----------|--------------|
| `components/add-follow-up.png` | Follow-up composer | "What to follow up on…", Cancel / Add |
| `components/add-preference.png` | Preference row | Label + Detail fields, + Add preference dashed button |
| `components/add-life-event.png` | Life event row | When, What happened, Note optional, + Add life event |
| `components/add-family-member.png` | Family member empty | Partner tag, Name, Birthday fields, + Add kid/partner/person |

---

## Reusable components to build in Expo

From screenshots + `DESIGN_TOKENS.md`:

- `TabBar`: Today · People · Settings
- `ContactRow`: avatar, name, meta, optional badge + Check in
- `ReminderBadge`: birthday, checkin, followup, done
- `QuickActionButton`: primary (Met today) / ghost (Add note)
- `SectionCard`: accordion header + expandable body
- `Avatar`: initials, per-person tint, sizes sm–xl
- Dashed `AddButton`: + Add life event, + Add preference, etc.
