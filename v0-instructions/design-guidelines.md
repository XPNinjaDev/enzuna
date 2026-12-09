# Design Guidelines — Personal CRM

> Historical prototype notes. Editorial Paper is the current design (`design/editorial-paper/`). A frozen copy is in `design/archive/2026-12-slate-notebook/`.

## Core Idea

Design emotion first. This app holds private memories about real people — it should feel like opening a trusted notebook, not a productivity dashboard.

**Emotional tone:** Quiet confidence — warm, unhurried, and completely private.

---

## Emotional Design Belief

> The best products are defined by how they make users feel — not just what they do.

### Target Feeling

- **Before a meetup:** Calm and prepared, not anxious
- **After logging a note:** Satisfied, like tending a garden
- **On a reminder:** Gently nudged, never nagged
- **On forgetting:** Forgiven — the app exists so you don't have to feel bad

---

## Typography System

Font: **System default** (SF Pro on iOS, Roboto on Android) — familiar, fast, accessible.

| Level | Size | Weight | Use |
|-------|------|--------|-----|
| H1 | 28px | Semibold | Screen titles — "Today", person name |
| H2 | 22px | Semibold | Section headers — "Family", "Life Events" |
| H3 | 17px | Medium | Card titles, list item names |
| Body | 16px | Regular | Notes, descriptions |
| Caption | 13px | Regular | Timestamps, metadata, hints |
| Label | 12px | Medium | Tags, categories, uppercase sparingly |

### Rules

- Max line length: ~65 characters for notes
- Line height: 1.5 for body text
- Never use more than 2 weights on one screen
- Person name is always the visual anchor

---

## Color System

Palette built for calm, low-stimulation, high readability.

| Token | HEX | Use |
|-------|-----|-----|
| `background` | `#FAFAF8` | Main screen background — warm off-white |
| `surface` | `#FFFFFF` | Cards, input fields |
| `text-primary` | `#1A1A1A` | Headings, names |
| `text-secondary` | `#6B6B6B` | Metadata, captions |
| `text-tertiary` | `#9B9B9B` | Placeholders, disabled |
| `accent` | `#4A6FA5` | Links, active states — muted slate blue |
| `accent-soft` | `#E8EEF5` | Selected rows, subtle highlights |
| `success` | `#5B8A72` | Completed follow-ups — sage green |
| `reminder` | `#C4A882` | Birthday, nudge badges — warm sand |
| `border` | `#E8E8E4` | Dividers, card edges |
| `destructive` | `#B85C5C` | Delete — muted, never bright red |

### Contrast

- Body text on background: **≥ 7:1** (AAA target)
- Secondary text on background: **≥ 4.5:1** (AA minimum)
- Accent on white: verified at 4.5:1+

### Dark Mode (V1.1)

- `background`: `#1C1C1E`
- `surface`: `#2C2C2E`
- `text-primary`: `#F5F5F5`
- Keep accent and reminder hues; reduce saturation 10%

---

## Spacing (8pt Grid)

| Token | Value | Use |
|-------|-------|-----|
| `xs` | 4px | Icon-to-label gaps |
| `sm` | 8px | Tight list padding |
| `md` | 16px | Standard screen padding |
| `lg` | 24px | Section gaps |
| `xl` | 32px | Major section breaks |
| `2xl` | 48px | Onboarding hero spacing |

### Layout

- Screen horizontal padding: **16px**
- Card internal padding: **16px**
- Card gap in lists: **8px**
- Section header margin-bottom: **8px**
- Touch targets: **minimum 44×44pt**

---

## Motion

Duration: **150–300ms**. Easing: ease-out for entrances, ease-in for exits.

| Interaction | Motion |
|-------------|--------|
| Screen transition | 250ms slide from right |
| Card expand (profile section) | 200ms height ease-out |
| Reminder badge appear | 150ms fade + scale (0.95 → 1) |
| Delete undo snackbar | 200ms slide up; 4s visible |
| Pull to refresh | System default — subtle |

### Rules

- No bounce, parallax, or celebration animations
- Motion confirms action — never decorates
- Respect `prefers-reduced-motion` — instant transitions

---

## Voice & Tone

### Principles

- **Calm** — never urgent unless day-of birthday
- **Helpful** — guide, don't blame
- **Human** — write like a thoughtful friend, not a CRM

### Copy Examples

| Context | ❌ Avoid | ✅ Use |
|---------|---------|--------|
| Empty notes | "No data found" | "Nothing here yet — jot down what matters" |
| Check-in nudge | "OVERDUE: Contact Alex!" | "It's been a while since you saw Alex" |
| Permission ask | "We need access to contacts" | "Your contacts stay on your phone — we just help you remember more" |
| Delete confirm | "Are you sure? This cannot be undone!" | "Remove this note?" with Undo option |
| Birthday today | "ALERT: Birthday!" | "It's Sam's birthday today" |
| Last met | "Last interaction: 94 days" | "You last saw Alex 3 months ago" |

---

## System Consistency

- One primary button per screen — filled `accent`
- Secondary actions — text button or ghost outline
- Floating action: none in v1 — actions live in context
- Icons: outline style, 1.5px stroke, 24px default
- Badges: pill shape, `reminder` background, caption text
- Inputs: filled `surface` with `border`, 12px corner radius
- Cards: `surface` on `background`, 12px radius, subtle `border`

---

## Accessibility Rules

- All text meets WCAG AA contrast minimums
- Touch targets ≥ 44×44pt
- Screen reader labels on every icon button
- Dynamic Type / font scaling supported
- Color never sole indicator — pair with text or icon
- Focus order follows visual order
- Haptic feedback on key actions (met today, save) — light impact only

---

## Emotional Audit

| Question | Target Answer |
|----------|---------------|
| Does it feel right? | Like a private journal, not a work tool |
| Is it supportive? | Reminders feel like a gentle tap, not guilt |
| Is motion helpful? | Yes — confirms saves and navigation only |
| Would you open it before meeting a friend? | Yes — fast lookup, no noise |
| Does forgetting feel forgiven? | Yes — copy never shames |

---

## Technical QA

- [ ] Contrast ≥ 4.5:1 on all text pairings
- [ ] Tap states visible on all interactive elements
- [ ] Loading skeleton matches final layout (no layout shift)
- [ ] Empty states on every list section
- [ ] Keyboard doesn't cover active input
- [ ] Notification copy matches in-app tone

---

## Design Snapshot

### Color Palette

```
Background   ████  #FAFAF8
Surface      ████  #FFFFFF
Text         ████  #1A1A1A
Accent       ████  #4A6FA5
Reminder     ████  #C4A882
Success      ████  #5B8A72
```

### Type Scale

```
H1       28px Semibold   Person name
H2       22px Semibold   Section title
Body     16px Regular    Notes
Caption  13px Regular    Timestamps
```

### Layout System

- Single-column mobile layout
- Bottom tab bar: **Today** · **People** · **Settings**
- Profile screen: scrollable sections, sticky name header
- No modals for data entry — inline expand preferred

### Emotional Summary

> A warm, off-white quiet room where you keep what you know about people you love — nothing loud, nothing shared, nothing rushed.

---

## Design Integrity Review

Before shipping any screen, ask:

1. **Would this feel at home in a journal?** If it looks like a sales dashboard, redesign.
2. **Is there only one thing I'm supposed to do here?** If not, remove until there is.
3. **Does the copy blame or support?** Rewrite anything that induces guilt.
4. **Can I scan this in 3 seconds?** Name, last met, next reminder — visible without scrolling.
5. **Is motion kind?** If it startles, slow it down or remove it.

This app earns trust by being invisible until needed — then exactly present.
