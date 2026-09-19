# Manual reinstall QA

Use this after a development or TestFlight build that includes export/import.

1. Enrich 2–3 people: notes, related people, preferences, a recurring follow-up, a muted check-in, and a custom reminder time in Settings.
2. Settings → Your data → Export notebook. Confirm the share sheet produces `enzuna-backup-YYYY-MM-DD.json`.
3. Uninstall the app, reinstall, and complete onboarding (or use **Restore from backup** on the welcome screen, then continue contacts/notifications).
4. Import the file if you did not restore during welcome. Confirm the success alert counts match the file.
5. Open those people: notes, family, preferences, and follow-ups are present. Today and the scheduled reminder count look right, including the imported reminder time.
6. Background the app, resume, and reopen People (this runs contact sync). Restored notebook rows must not disappear.
7. Avatars may show initials until contact sync/relink refreshes `photo_uri`. That is acceptable.
