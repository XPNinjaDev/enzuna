# Personal CRM — Mobile App

Expo (React Native) app for iOS and Android. Device-only relationship memory on top of phone contacts.

## Stack

- **Expo SDK 54** + **Expo Router** + **expo-dev-client**
- **expo-sqlite** — local database (SQLite)
- **expo-contacts** — phone contact sync
- **expo-notifications** — birthday, follow-up, check-in, and life-event reminders
- **react-native-reanimated** — collapsible section animations

Design tokens: [`../design-handoff/DESIGN_TOKENS.md`](../design-handoff/DESIGN_TOKENS.md)

## Getting started

```bash
cd mobile
npm install
npx expo start --dev-client
```

For contacts and notifications on a real device, use a **development build**:

```bash
# Connect Android device via USB (USB debugging on)
adb devices

# First install (~10 min)
npx expo run:android --device

# Daily dev: Metro + open app on phone
npx expo start --dev-client --lan
```

**Mac requirements:** Android Studio SDK at `~/Library/Android/sdk`, `JAVA_HOME` pointing to Android Studio's bundled JDK.

Expo Go does not support all native modules — use a dev build for full functionality.

## Project structure

```
app/
  (tabs)/          Today, People, Settings
  onboarding/      3-step welcome flow
  person/[id].tsx  Contact profile (all sections)
components/ui/     Screen, Avatar, SectionCard, pickers, keyboard scroll
constants/theme.ts Design tokens
lib/database/      SQLite schema, migrations, CRUD
lib/notifications/ Local push scheduler
contexts/          DatabaseProvider
```

## Build phases

| Phase | Status |
|-------|--------|
| 0: Scaffold, theme, SQLite | Done |
| 1: Contacts sync + People list | Done |
| 2: Full profile sections | Done |
| 3: Local push notifications | Done |
| 4: Today feed, onboarding, polish | Done |
| 5: Dogfood on device | **In progress** |

### What's in the app today

- **Today** — birthdays, follow-ups, check-ins; dismiss per row
- **People** — search, sort (A–Z, last met, recently updated)
- **Profile** — personal details, overview, family (partner/kid/pet/other + birthdays), life events, preferences, follow-ups with reminders
- **Settings** — notification toggles, check-in interval
- **Onboarding** — welcome, contacts permission, notifications permission

## Scripts

- `npm start` — Expo dev server
- `npm run ios` — iOS simulator
- `npm run android` — Android emulator / device build
