# Editorial Paper screen index

Status is updated as each screen is approved in the app.

| Screen | App files | Status |
| --- | --- | --- |
| Today, empty state, check-in and follow-up sheets, tab bar | `app/(tabs)/index.tsx`, `components/ui/Screen.tsx`, `Avatar.tsx`, `BottomSheet.tsx`, `FollowUpDoneToggle.tsx`, `app/(tabs)/_layout.tsx` | Shipped |
| People, filters, sort, list sheets | `app/(tabs)/people.tsx`, `PeopleListRow.tsx`, `PeopleFilterBar.tsx`, `Buttons.tsx` | Shipped |
| Profile reading view | `app/person/[id].tsx` header and collapsed sections | Shipped |
| Profile sections and recurrence | `SectionCard.tsx`, `app/person/recurrence.tsx` | Shipped |
| Notes | `app/person/notes.tsx`, `components/people/PersonNotes.tsx` | Shipped |
| Lists | `app/list/[id]/index.tsx`, `app/list/[id]/add-people.tsx` | Shipped |
| Onboarding | `app/onboarding/*` | Shipped |
| Settings and feedback | `app/(tabs)/settings.tsx`, `app/feedback.tsx` | Shipped |

Shared components pick up Editorial Paper the first time a migrated screen needs them. Later screens inherit that chrome before their own layout step.
