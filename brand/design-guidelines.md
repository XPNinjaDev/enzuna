# Enzuna — Design Guidelines

## Emotional Tone

**Warm intelligence** — a calm, private notebook for the people you care about. Quiet confidence, not a productivity dashboard.

---

## Design Philosophy

Everything should feel like the logo: navy, cream, quiet confidence.

**Kindness in design:** No guilt, no nagging. Gentle reminders, forgiven forgetfulness.

**Color discipline:** Blue carries the brand. Orange is a logo accent and a dismiss signal — never a primary UI colour.

---

## Color System

### Brand (logo & icon)


| Token          | HEX       | Use                                                 |
| -------------- | --------- | --------------------------------------------------- |
| **Navy**       | `#0A2344` | Logo background, app icon background, splash screen |
| **Cream**      | `#F5F5F0` | Logo wordmark                                       |
| **Orange dot** | `#D98B5F` | Logo mark only — the dot inside the stylised **E**  |


The favicon is the canonical app mark: navy field, cream **E**, orange dot.

---

### Mobile app (light theme)


| Token              | HEX       | Use                                                       |
| ------------------ | --------- | --------------------------------------------------------- |
| **Background**     | `#FAFAF8` | Main screen background — warm off-white                   |
| **Surface**        | `#FFFFFF` | Cards, sheets, nav bar                                    |
| **Text primary**   | `#1A1A1A` | Headings, names                                           |
| **Text secondary** | `#6B6B6B` | Metadata, captions                                        |
| **Text tertiary**  | `#9B9B9B` | Placeholders, inactive tab icons                          |
| **Accent**         | `#4A6FA5` | Primary buttons, active tabs, links, toggles, focus rings |
| **Accent soft**    | `#E8EEF5` | Selected rows, chips, icon tiles                          |
| **On accent**      | `#FFFFFF` | Text on filled accent buttons                             |
| **Dismiss**        | `#D98B5F` | Dismiss button label only                                 |
| **Dismiss soft**   | `#F0E4D8` | Dismiss button background                                 |
| **Success**        | `#5B8A72` | Completed follow-ups                                      |
| **Reminder**       | `#C4A882` | Birthday / nudge badges — warm sand, not orange           |
| **Reminder soft**  | `#F4ECDD` | Birthday badge background                                 |
| **Border**         | `#E8E8E4` | Hairlines, dividers, input borders                        |
| **Destructive**    | `#B85C5C` | Delete and irreversible actions                           |
| **Berry**          | `#8E3D63` | Guide speech bubbles                                      |
| **Berry soft**     | `#F3E7EC` | Berry tint                                                |
| **Indigo**         | `#3F3D8F` | Brand color                                               |
| **Indigo soft**    | `#E9E8F3` | Indigo tint                                               |
| **Sea**            | `#0F5260` | Brand color                                               |
| **Sea soft**       | `#E4EEEF` | Sea tint                                                  |
| **Pine**           | `#14532D` | Brand color                                               |
| **Pine soft**      | `#E5EEE8` | Pine tint                                                 |


#### Badge tints


| Kind      | Background | Foreground |
| --------- | ---------- | ---------- |
| Birthday  | `#F4ECDD`  | `#8A6E3E`  |
| Check-in  | `#E8EEF5`  | `#3A5A85`  |
| Follow-up | `#EDEAE2`  | `#6B6B6B`  |
| Done      | `#E8EFE9`  | `#3F6A55`  |


#### Avatar tints

Use soft blue and neutral tints — never orange: `#D8E4F0`, `#E8EEF5`, `#EDEAE2`, `#F4ECDD`, `#DDE8E0`.

---

### Orange — allowed uses only


| Context                           | Allowed?                              |
| --------------------------------- | ------------------------------------- |
| Logo / favicon dot                | Yes                                   |
| Dismiss actions (Today screen)    | Yes                                   |
| Primary buttons, tabs, toggles    | **No**                                |
| Settings, Profile, People accents | **No**                                |
| Badges and reminders              | **No** — use sand (`#C4A882`) instead |


Orange carries a negative connotation in the app (dismiss, skip, close). Keep it scarce and intentional.

---

## Typography

**Font:** System default on mobile (SF Pro on iOS, Roboto on Android).


| Level   | Size | Weight   | Use                                  |
| ------- | ---- | -------- | ------------------------------------ |
| Display | 28px | Semibold | Screen titles — "Today", person name |
| Title   | 22px | Semibold | Section headers                      |
| Section | 17px | Medium   | Card titles, list item names         |
| Body    | 16px | Regular  | Notes, descriptions                  |
| Subhead | 15px | Regular  | Secondary actions                    |
| Meta    | 13px | Regular  | Timestamps, metadata                 |
| Caption | 12px | Medium   | Tags, badges                         |
| Tab     | 11px | Medium   | Tab bar labels                       |


**Rules:** Sentence case. Max ~65 characters per line for notes. Person name is always the visual anchor.

---

## Spacing (8pt Grid)


| Token | Value |
| ----- | ----- |
| 1     | 4px   |
| 2     | 8px   |
| 3     | 12px  |
| 4     | 16px  |
| 5     | 20px  |
| 6     | 24px  |
| 8     | 32px  |


---

## Shape & Layout


| Token | Value  | Use                     |
| ----- | ------ | ----------------------- |
| sm    | 6px    | Small elements          |
| md    | 10px   | Inputs                  |
| lg    | 14px   | Cards                   |
| xl    | 20px   | Icon tiles              |
| 2xl   | 28px   | Section cards           |
| full  | 9999px | Pills, avatars, buttons |


---

## Motion


| Interaction  | Duration | Notes               |
| ------------ | -------- | ------------------- |
| Button press | 150ms    | Scale to 0.98       |
| State change | 200ms    | Toggles, selections |


Respect `prefers-reduced-motion`.

---

## Voice & Tone


| Do                              | Don't                          |
| ------------------------------- | ------------------------------ |
| "Check in"                      | "Follow up now!!!"             |
| "Your data stays on your phone" | "End-to-end local persistence" |
| "Dismiss"                       | "Ignore forever"               |


---

## Components

- **Primary button** — Accent (`#4A6FA5`) fill, white label
- **Ghost button** — Surface with border
- **Dismiss button** — Dismiss soft background, Dismiss orange label — Today screen only
- **Tab bar** — Active icon/label in Accent; inactive in Text tertiary
- **Toggle** — Track Accent when on
- **Section card** — Surface bg, border hairline, radius 2xl
- **Avatar** — Circle, per-person tint from avatar palette

---

## Accessibility

- Focus rings visible on interactive elements (Accent at 30% alpha)
- Touch targets ≥ 44×44px
- Form labels announced to screen readers
- `prefers-reduced-motion`: disable animations

---

## Design Snapshot

```
Brand:   Navy · Cream · Orange dot (logo only)
App:     Warm off-white · Slate blue accent · Orange dismiss only
Type:    System sans, person-name-led hierarchy
Feeling: Quiet notebook — remember people, don't perform
```

---

## Design Integrity Review

Blue does the work inside the app — tabs, buttons, toggles, links. Orange is reserved for **Dismiss** on Today and the dot in the **E**. If a screen feels warm-orange or Anthropic-adjacent, it's wrong.

**Source of truth for app tokens:** `mobile/constants/theme.ts`  
**Brand assets:** `brand/assets/` (logo, favicon)  
**Icon generation:** `npm run icons` in `brand/`, or `npm run generate-icons:android` in `mobile/`