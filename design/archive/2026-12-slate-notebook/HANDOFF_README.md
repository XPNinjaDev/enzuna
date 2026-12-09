# Design Handoff: Personal CRM

Visual spec from the Lovable web prototype, ready to rebuild in **Expo (React Native)**.

Lovable was used for design only. The production app will use `expo-contacts`, `expo-notifications`, and `expo-sqlite`, not the Lovable codebase.

---

## Contents

| File / folder | Purpose |
|---------------|---------|
| `DESIGN_TOKENS.md` | Colors, typography, spacing, radius, components: map to Expo `theme.ts` |
| `SCREEN_INDEX.md` | Catalog of every screenshot with build notes |
| `data-model-addendum.md` | Fields added in Lovable beyond the original PRD |
| `screenshots/` | Organized UI reference images |

---

## Screenshot folders

```
screenshots/
├── onboarding/     3 screens: welcome, contacts, notifications
├── today/          Home feed: birthdays, follow-ups, check-ins
├── people/         Contact list with search and sort
├── profile/        Person detail: all accordion sections + quick actions
├── settings/       Notification toggles, privacy copy
└── components/     Inline add forms (follow-up, preference, life event, family)
```

---

## Expo build order

Match `implementation-plan.md`, using screenshots as visual reference:

1. **People** → `screenshots/people/`
2. **Profile** → `screenshots/profile/` + `screenshots/components/`
3. **Notifications** → logic only (no screenshot)
4. **Today** → `screenshots/today/`
5. **Onboarding + Settings** → `screenshots/onboarding/`, `screenshots/settings/`

---

## Still missing (optional)

- Today **empty state**: "Nothing due today, you're all caught up"
- People **empty search** state

Capture from Lovable if needed during Expo build.

---

## Related docs (repo root)

- `masterplan.md`: vision, features, data model
- `implementation-plan.md`: Expo build phases
- `design-guidelines.md`: original design principles
- `app-flow-pages-and-roles.md`: sitemap and user journeys
