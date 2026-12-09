# Editorial Paper

A quiet pocket notebook. Warm alabaster, navy ink, serif names, hairline lists, one quiet action on a row.

Mockups live in `mockups/`.

## Voice

The same as before: check in, dismiss, no guilt. Copy does not change with the visual migration.

## Color discipline

Navy does the work: tabs, primary pills, links, the active list underline.
Sand is for a birthday, not for buttons.
Sage is for something already done.
Clay is dismiss, mute, and delete. It is never a primary button.
Brand navy `#0A2344` and the orange logo dot stay on the logo.

## Components

Restyle the existing component. Do not add a second Paper version.

- `Screen`, `ScreenHeader`, and `Card` share the page chrome.
- `Avatar` is the only person mark.
- `BottomSheet` is the only sheet shell.
- `FollowUpDoneToggle` is the check ring on Today and on a profile follow-up.
- `QuickActionButton` and `ReminderBadge` are the only pills of those kinds.
- `PeopleListRow` is the row you open. Today keeps its own action rows (`TodayRow`, `FollowUpRow`, `CheckInRow`) because those rows complete, snooze, or dismiss. They share the avatar, the serif name, and the hairline.
- `Card` is a static group. `SectionCard` collapses. Both use these tokens.

## Screens

See `SCREEN_INDEX.md` for what has been migrated.
