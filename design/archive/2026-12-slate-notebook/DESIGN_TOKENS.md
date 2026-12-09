# Design Tokens: Personal CRM

Single source of truth for tokens used in the web prototype, ready to map to an Expo (React Native) theme. All values are pulled from `src/styles.css` and the components under `src/components/app/`.

---

## 1. Color

### Semantic palette (light, the only theme shipped)

| Token              | Hex       | Usage                                                |
| ------------------ | --------- | ---------------------------------------------------- |
| `background`       | `#FAFAF8` | App background (warm off-white)                      |
| `surface`          | `#FFFFFF` | Cards, sheets, nav bar                               |
| `text.primary`     | `#1A1A1A` | Headings, body                                       |
| `text.secondary`   | `#6B6B6B` | Supporting copy, labels                              |
| `text.tertiary`    | `#9B9B9B` | Metadata, placeholders, inactive tab icon            |
| `accent`           | `#4A6FA5` | Primary buttons, active tab, links, focus ring       |
| `accent.soft`      | `#E8EEF5` | Pressed states, soft chip backgrounds                |
| `success`          | `#5B8A72` | Success-only affordances                             |
| `reminder`         | `#C4A882` | Follow-up dot, warm accent                           |
| `reminder.soft`    | `#F4ECDD` | Birthday badge background                            |
| `border`           | `#E8E8E4` | Hairlines, dividers, input borders                   |
| `destructive`      | `#B85C5C` | Destructive actions                                  |
| `berry`            | `#8E3D63` | Guide speech bubbles                                 |
| `berry.soft`       | `#F3E7EC` | Berry tint                                           |
| `indigo`           | `#3F3D8F` | Brand color                                          |
| `indigo.soft`      | `#E9E8F3` | Indigo tint                                          |
| `sea`              | `#0F5260` | Brand color                                          |
| `sea.soft`         | `#E4EEEF` | Sea tint                                             |
| `pine`             | `#14532D` | Brand color                                          |
| `pine.soft`        | `#E5EEE8` | Pine tint                                            |

### Component-local tints (used inline, candidates for new tokens)

| Purpose                              | Hex                                | Where                              |
| ------------------------------------ | ---------------------------------- | ---------------------------------- |
| Check-in badge fg                    | `#3A5A85`                          | `ReminderBadge` kind=`checkin`     |
| Birthday badge fg                    | `#8A6E3E`                          | `ReminderBadge` kind=`birthday`    |
| Follow-up badge bg / fg              | `#EDEAE2` / `#6B6B6B`              | `ReminderBadge` kind=`followup`    |
| Done badge bg / fg                   | `#E8EFE9` / `#3F6A55`              | `ReminderBadge` kind=`done`        |
| Empty-state icon bg / fg             | `#F2EEE6` / `#9B8B6E`              | `people.index`, `index` empty      |

---

## 2. Typography

Font family (system stack, mirror with `System` on Expo):

```
-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display",
"Segoe UI", Roboto, Helvetica, Arial, sans-serif
```

### Scale (size / line-height / weight / usage)

| Token         | Size | Weight | Usage                                       |
| ------------- | ---- | ------ | ------------------------------------------- |
| `display`     | 28   | 600    | Page titles (`Today`, `People`, Onboarding) |
| `title`       | 22   | 600    | Profile name                                |
| `section`     | 17   | 500    | `SectionCard` titles, primary row text      |
| `body`        | 16   | 400    | Body copy, follow-up text                   |
| `body.button` | 15–16| 500    | Primary/ghost button labels                 |
| `subhead`     | 15   | 400    | Sub-headers, search input                   |
| `meta`        | 13   | 400    | Secondary metadata                          |
| `caption`     | 12   | 500    | Eyebrows, badge labels (often UPPERCASE)    |
| `tab`         | 11   | 500    | Bottom tab labels                           |

Letter-spacing: `tracking-tight` (-0.01em) on display/title; `tracking-wider` (0.05em) + uppercase on eyebrows.

---

## 3. Spacing

4-px base scale (matches Tailwind defaults; explicitly tokenized in `@theme`):

| Token        | px |
| ------------ | -- |
| `space.1`    | 4  |
| `space.2`    | 8  |
| `space.3`    | 12 |
| `space.4`    | 16 |
| `space.6`    | 24 |
| `space.8`    | 32 |

Common applied paddings:
- Screen horizontal: `16` (`px-4`) for content, `20` (`px-5`) for headers.
- Card interior: `16` (`p-4`).
- Tab bar item: `10` vertical (`py-2.5`).
- Phone frame max width: `390`.

---

## 4. Border Radius

| Token         | px    | Usage                                |
| ------------- | ----- | ------------------------------------ |
| `radius.sm`   | 6     | Small inputs                         |
| `radius.md`   | 10    | Inline inputs, selects               |
| `radius.lg`   | 14    | Pills around row chips               |
| `radius.xl`   | 20    | Buttons, onboarding icon tile        |
| `radius.2xl`  | 28    | Cards (`SectionCard`)                |
| `radius.full` | 9999  | Avatars, primary buttons, chips      |

---

## 5. Elevation

The prototype is intentionally flat: use hairline borders, not shadows.

| Token        | Value                                |
| ------------ | ------------------------------------ |
| `elev.flat`  | none                                 |
| `elev.hairline` | `1px solid border` (`#E8E8E4`)    |

If shadow is needed on native, suggest: `shadowColor #1A1A1A`, `shadowOpacity 0.04`, `shadowRadius 12`, `shadowOffset {0, 4}`.

---

## 6. Motion

| Token            | Value                  |
| ---------------- | ---------------------- |
| `press.scale`    | 0.98 (buttons), 0.99 (CTA) |
| `duration.fast`  | 150ms                  |
| `duration.base`  | 200ms                  |
| `easing.standard`| `cubic-bezier(0.2, 0, 0, 1)` |

---

## 7. Component Variants

### Button (`QuickActionButton`)
| Variant   | Bg               | Fg               | Border           |
| --------- | ---------------- | ---------------- | ---------------- |
| `primary` | `accent` #4A6FA5 | `#FFFFFF`        | none             |
| `ghost`   | `surface`        | `text.primary`   | `border`         |

Shared: `radius.full`, `py-2.5 px-4`, `body.button`, `active:scale 0.98`.

### Avatar
Circle, `radius.full`, font `medium`, color `text.primary`, bg = per-person tint.

| Size | px  |
| ---- | --- |
| sm   | 36  |
| md   | 44  |
| lg   | 56  |
| xl   | 80  |

### ReminderBadge
Pill, `radius.full`, `px-2.5 py-1`, `caption` weight 500.

| Kind       | Bg        | Fg        | Label      |
| ---------- | --------- | --------- | ---------- |
| birthday   | `#F4ECDD` | `#8A6E3E` | Birthday   |
| checkin    | `#E8EEF5` | `#3A5A85` | Check in   |
| followup   | `#EDEAE2` | `#6B6B6B` | Follow-up  |
| done       | `#E8EFE9` | `#3F6A55` | Done       |

### SectionCard
`surface` bg, `border` hairline, `radius.2xl`, `p-4`, header gap `12`.

### Input (search / inline edit)
`surface` bg, `border` hairline, `radius.full` (search) or `radius.md` (inline), `py-2.5 px-3–4`, focus ring = `accent` at 30% alpha, width 2.

### TabBar
Fixed bottom, `surface/95` + backdrop blur, top `border` hairline, items `flex-1`, icon 22px, label `tab` 11/500. Active = `accent` #4A6FA5, inactive = `text.tertiary` #9B9B9B.

---

## 8. Expo Mapping Hint

```ts
export const theme = {
  colors: {
    background: '#FAFAF8',
    surface: '#FFFFFF',
    text: { primary: '#1A1A1A', secondary: '#6B6B6B', tertiary: '#9B9B9B' },
    accent: '#4A6FA5', accentSoft: '#E8EEF5',
    success: '#5B8A72',
    reminder: '#C4A882', reminderSoft: '#F4ECDD',
    border: '#E8E8E4', destructive: '#B85C5C',
  },
  radius: { sm: 6, md: 10, lg: 14, xl: 20, '2xl': 28, full: 9999 },
  spacing: { 1: 4, 2: 8, 3: 12, 4: 16, 6: 24, 8: 32 },
  font: {
    family: 'System',
    sizes: { display: 28, title: 22, section: 17, body: 16, subhead: 15, meta: 13, caption: 12, tab: 11 },
    weights: { regular: '400', medium: '500', semibold: '600' },
  },
} as const;
```
