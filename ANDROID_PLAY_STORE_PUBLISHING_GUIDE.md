# Enzuna: complete Google Play Store publishing guide

Last verified: **18 September 2026**

This guide is written specifically for the Enzuna Expo project in this repository. It assumes you have never used Google Play Console before.

> [!IMPORTANT]
> No guide can guarantee approval on the first submission because Google makes the final policy and review decision. Following every required gate in this guide should remove the known technical and policy blockers in the current project and give the submission the best realistic chance of first-pass approval.

## Rollout progress

Update this table when a step is **finished and validated**. Also mark the step’s own section, plus any related checkboxes in sections 0.10, 4.8, and 22.

| Step | Description | Status |
| ---- | ----------- | ------ |
| 0.3 | PostHog in the app | ✅ Complete (14 Aug 2026) |
| 0.4 | Event taxonomy | ✅ Complete (15 Aug 2026) |
| 0.5 | Opt-out toggle in Settings | ✅ Complete (15 Aug 2026) |
| 0.6 | Sentry crash reporting | ✅ Complete (15 Aug 2026) |
| 0.7 | Private metrics dashboard | ✅ Complete (16 Aug 2026) |
| 0.8 | Play Console data feeds | ⬜ Deferred (during rollout) |
| 0.9 | Privacy artifact updates | ✅ Complete (16 Aug 2026) |
| 0.10 | Section 0 gate (all boxes checked) | ✅ Complete (16 Aug 2026) |
| 1–4 | Pre-build blockers and assets | ✅ Complete (18 Sep 2026) |
| 5–19 | Play Console and release | 🔄 In progress |

## 0. Analytics and the metrics dashboard (complete before starting the rollout)

Enzuna will ship with anonymous usage analytics from the first Play Store release. Analytics are **on by default**, and users can opt out in Settings. This must be finished before the store submission because it changes the privacy policy, the in-app copy, the store listing copy, and the Data safety form. Deciding it now means every declaration is filled in once, correctly.

### 0.1 What is being built

Two things:

1. **In-app analytics** — PostHog (anonymous usage events) and Sentry (crash reporting) inside the Enzuna app.
2. **A private metrics dashboard** — a single web page, protected by Google login and restricted to the owner's account, showing all key metrics in one place: installs, uninstalls, active users, retention, session length, top screens, feature usage, and crash rate.

Data sources feeding the dashboard:


| Metric                                             | Source                                           | Available when                                             |
| -------------------------------------------------- | ------------------------------------------------ | ---------------------------------------------------------- |
| Active users, sessions, screens, events, retention | PostHog API                                      | Immediately                                                |
| Crashes with stack traces                          | Sentry API                                       | Immediately                                                |
| Installs and uninstalls                            | Play Console stats export (Google Cloud Storage) | Only after the Play developer account and app record exist |
| Crash/ANR rates (Android vitals)                   | Play Developer Reporting API                     | Only after the app has Play installs                       |


The Play-sourced rows are wired up during the rollout (see 0.8), not before.

### 0.2 Decisions already made

- Analytics provider: **PostHog Cloud (EU hosting)** — pure JavaScript SDK, works with the existing Expo/EAS setup, no native config changes.
- Crash reporting: **Sentry** via the Expo config plugin.
- Consent model: **opt-out** — analytics **on by default**, with a visible "Share anonymous usage statistics" toggle in Settings. Users who do not want analytics can turn the toggle off.
- Content rule: events describe *what happened*, never *the content*. No contact names, note text, or place queries in any event.
- Dashboard: custom page backed by the existing Supabase project, with **Google login via Supabase Auth**, restricted to the owner's email.



### 0.3 Set up PostHog in the app

> **Status: ✅ Complete (14 August 2026)** — EU project created; preview APK verified; events visible in PostHog **Activity**. Implementation: `components/analytics/AnalyticsProvider.tsx`, `lib/analytics/`, `eas.json` env vars. Screen views use expo-router manual `$screen` tracking (PostHog docs), not `captureScreens: true`.

- [x] Create a PostHog Cloud account on EU hosting and create a project for Enzuna. Record the project API key.
- [x] Install the SDK: `npx expo install posthog-react-native` plus its listed peer dependencies.
- [x] Wrap the root layout (`app/_layout.tsx`) in `PostHogProvider` with autocapture (lifecycle events) and expo-router screen tracking via `posthog.screen()`.
- [x] Add the API key as `EXPO_PUBLIC_POSTHOG_KEY` to the `eas.json` production (and preview) profile environment. It is a client-side key; this is safe.
- [x] Default to opted in: on app launch, call `posthog.optIn()` unless the user has previously turned off the Settings toggle (then call `posthog.optOut()`). Fresh installs send events to PostHog. (`lib/analytics/consent.ts` — Settings UI in step 0.5.)
- [x] Disable analytics in development builds so local usage does not pollute the data.

**Validated:** EAS preview build `9981603b-d43d-4019-b78f-57b351a69242` — Activity shows `$screen`, `Application Opened`, and related events on a real Android device.

### 0.4 Implement the event taxonomy

> **Status: ✅ Complete (15 August 2026)** — Custom events implemented in `lib/analytics/events.ts` and validated on EAS preview build `1c550143` on a real Android device. All custom events and `$screen` navigation events visible in PostHog **Activity**; no content (names, notes, queries) in properties.

Automatic from the SDK: app opens, sessions and duration, DAU/WAU/MAU, retention, screen views, app version, OS version, device model, country.

Custom events:

- [x] `onboarding_step_viewed` (`step`: welcome | contacts | notifications) — `hooks/useTrackOnboardingStep.ts`, onboarding screens
- [x] `onboarding_completed` — `lib/onboarding.ts`
- [x] `contacts_permission_granted` / `contacts_permission_denied` — `app/onboarding/contacts.tsx` (Allow contacts)
- [x] `contact_sync_completed` (`count_bucket`: 1–10 | 11–100 | 100+) — `app/(tabs)/people.tsx` after device sync
- [x] `person_profile_opened` — `app/person/[id].tsx`
- [x] `note_added` — `app/person/[id].tsx` (Add note modal)
- [x] `reminder_created` (`type`: birthday | checkin | followup) — birthday save, check-in toggle on, new follow-up
- [x] `feedback_sent` — `app/feedback.tsx`
- [x] `place_search_used` (once per picker session, no query text) — `components/ui/LocationPickerField.tsx`

**Validated:** EAS preview build [`1c550143`](https://expo.dev/accounts/nijatm/projects/enzuna/builds/1c550143-653f-46a6-87c7-2b8140ed8418) — all custom events confirmed in Activity (15 Aug 2026):

- [x] `onboarding_step_viewed` — reset onboarding; walk welcome → contacts → notifications
- [x] `onboarding_completed` — finish or skip notifications step
- [x] `contacts_permission_granted` or `contacts_permission_denied` — Allow contacts on onboarding
- [x] `contact_sync_completed` — People tab after contacts allowed (`count_bucket` only)
- [x] `person_profile_opened` — open any person profile
- [x] `note_added` — Add note on a profile, save
- [x] `reminder_created` with `type: followup` — + Add follow-up
- [x] `reminder_created` with `type: checkin` — Reach-out reminders on
- [x] `reminder_created` with `type: birthday` — set a birthday
- [x] `feedback_sent` — Send feedback, submit
- [x] `place_search_used` — Current location search (once per picker session)
- [x] `$screen` / **Screen** navigation events — expected from step 0.3; route paths in event properties



### 0.5 Add the opt-out toggle

> **Status: ✅ Complete (15 August 2026)** — Toggle in `app/(tabs)/settings.tsx`; consent via `lib/analytics/consent.ts`. Validated on EAS preview build [`bd162c00`](https://expo.dev/accounts/nijatm/projects/enzuna/builds/bd162c00-1415-4d67-81d9-792865b8584c): events stop when off, resume when on.

- [x] **"Share anonymous usage statistics"** switch under Settings → About & privacy (default **on**)
- [x] Off → `posthog.optOut()`; on → `posthog.optIn()`
- [x] Choice persisted in AsyncStorage and applied on app start (`AnalyticsConsentSync`)
- [x] **Validated:** fresh install sends events (toggle on by default)
- [x] **Validated:** turning toggle off stops new events in PostHog Activity
- [x] **Validated:** turning toggle on again resumes events

### 0.6 Set up Sentry

> **Status: ✅ Complete (15 August 2026)** — Sentry org/project `enzuna`; DSN in `eas.json`; `SENTRY_AUTH_TOKEN` EAS secret for source maps. Validated on EAS preview build [`7ca8fdd4`](https://expo.dev/accounts/nijatm/projects/enzuna/builds/7ca8fdd4-0295-456d-b9d2-455a28c296a9): Settings → test crash → issue in Sentry with readable stack (`lib/analytics/sentry.ts:25`, source snippet visible).

1. Create a free Sentry account and a React Native project.
2. Install `@sentry/react-native` and add its Expo config plugin to `app.json`.
3. Add the DSN via environment configuration, enabled only for preview and production builds.
4. Force a test crash in a preview build and confirm a readable JavaScript stack trace arrives in Sentry.

- [x] `@sentry/react-native` installed; `metro.config.js` uses `getSentryExpoConfig`
- [x] `app.config.js` — Sentry Expo plugin with `SENTRY_ORG` / `SENTRY_PROJECT` (source maps on EAS when org is set)
- [x] `lib/analytics/sentry-config.ts`, `lib/analytics/sentry.ts` — init in `app/_layout.tsx`, `Sentry.wrap(RootLayout)`
- [x] `EXPO_PUBLIC_SENTRY_DSN`, `SENTRY_ORG`, `SENTRY_PROJECT` in `eas.json` (preview + production) and `.env.example`
- [x] Settings → **Send Sentry test crash** (visible only when Sentry is enabled in a non-dev build)
- [x] Sentry project created; DSN and org slug in `eas.json`
- [x] `SENTRY_AUTH_TOKEN` EAS secret (org token, `org:ci` scope) for source map upload
- [x] **Validated:** readable JS stack trace in Sentry Issues (`triggerTestCrash` → `sentry.ts:25`)

### 0.7 Build the private metrics dashboard

> **Status: ✅ Complete (16 August 2026)** — Collector validated (29 rows for 2026-08-15). Daily `pg_cron` at `0 6 * * *` UTC. New Google OAuth client for Enzuna; login + allowlist for `enzunateam@gmail.com`. Charts confirmed on localhost dashboard (PostHog + Sentry).

Architecture: a scheduled Supabase Edge Function collects metrics daily into one table; a small protected web page renders that table.

1. **Table**: create `daily_metrics` in the existing Supabase project (columns: date, source, metric name, value). Enable RLS with no public access.
2. **Collector**: a Supabase scheduled Edge Function (pg_cron) runs daily and pulls:
  - PostHog query API: daily active users, new users, session count, median session duration, top screens, custom event counts, retention cohorts.
  - Sentry API: crash/issue counts for the day.
  - (Added later, see 0.8) Play installs/uninstalls and Android vitals.
   Store the PostHog and Sentry API keys as Supabase secrets, never in Git.
3. **Web page**: one page (hosted with the existing marketing site or as a small standalone app) that reads `daily_metrics` and renders: installs vs uninstalls trend, DAU/WAU/MAU, retention curve, session length, top screens, feature usage counts, crash rate.
4. **Google login**: enable the Google provider in Supabase Auth. Create a Google Cloud OAuth client (web application type), add the Supabase callback URL, and paste the client ID/secret into the Supabase Auth settings. Restrict access so only the owner's Google account can read metrics — enforce it in RLS (e.g. a policy allowing `select` on `daily_metrics` only for the owner's authenticated user ID), not just by hiding the page.
5. Verify while signed out: the page must show nothing and the Supabase REST endpoint must return no rows.

**Implemented in repo:**

- [x] `daily_metrics` + `metrics_allowed_users` tables with RLS (`supabase/migrations/20250816100000_daily_metrics.sql`)
- [x] `collect-daily-metrics` edge function — PostHog HogQL + Sentry stats → upsert rows
- [x] Dashboard UI — `marketing/metrics/` (Google OAuth via Supabase, Chart.js charts)
- [x] Edge Function secrets set; manual collect wrote 29 rows for 2026-08-15 (no warnings)
- [x] Daily cron scheduled (`collect-daily-metrics`, `0 6 * * *` UTC)
- [x] **On hold:** Google Cloud redirect URI — resolved with new OAuth client (16 Aug 2026)
- [x] Google login works on localhost dashboard (`enzunateam@gmail.com`)
- [x] Owner UUID added to `metrics_allowed_users`
- [x] Reload dashboard and confirm charts show PostHog + Sentry data
- [x] Signed-out REST returns no rows (RLS; verified via anon key)
- [x] **Validated:** dashboard loads behind Google login and shows PostHog + Sentry data


### 0.8 Wire up the Play Console feeds (during the rollout, not now)

Once the Google Play developer account and the Enzuna app record exist (sections 5–6) and the first internal build is live (section 8):

1. In Play Console, find the **Download reports / statistics export** Google Cloud Storage bucket for the account.
2. Create a Google Cloud service account with read access to that bucket and, for Android vitals, grant it access via the Play Developer Reporting API. This can be the same service account later reused for EAS Submit (section 20).
3. Store the service-account JSON key as a Supabase secret. Never commit it.
4. Extend the daily collector to parse the installs/uninstalls CSV and query the Reporting API, writing the results into `daily_metrics`.



### 0.9 Update every privacy artifact to match

The app transmits anonymous usage data by default, and always transmits crash reports in production builds. The previous "no tracking" positioning must be corrected everywhere **before** any store declaration is filled in:

- [x] Privacy policy: analytics section added at `https://enzuna.app/privacy` (`enzuna-web/src/routes/privacy.tsx` — publish enzuna-web before store submission)
- [x] `app.json` iOS `NSContactsUsageDescription`: removed "Nothing is uploaded, ever."
- [x] Settings → About & privacy: analytics disclosure, opt-out toggle (step 0.5), and **Privacy policy** link to `https://enzuna.app/privacy`
- [x] Store listing full description: canonical copy in `marketing/STORE_LISTING.md` (matches section 4.7)
- [x] Data safety form prep: worksheet in `marketing/DATA_SAFETY_PREP.md` (section 11)



### 0.10 Verify before continuing to the rollout

- [x] Events from a real Android device running a preview build appear in PostHog on a fresh install (toggle on by default)
- [x] Screen views are captured for every main screen
- [x] Disabling the Settings toggle stops all events
- [x] Re-enabling the toggle resumes events
- [x] A forced test crash appears in Sentry with a readable stack trace
- [x] The dashboard page loads behind Google login and shows PostHog and Sentry data
- [x] Signed-out access to the dashboard and its API returns nothing
- [x] Privacy policy, in-app copy, and store copy all tell the same story (publish `enzuna-web` so `/privacy` is live before Play Console submission)

Only continue to the Play Store steps below when every box is checked.

## 1. Your starting point

The project is already connected to Expo Application Services (EAS):

- App name: `Enzuna`
- Expo account owner: `nijatm`
- Expo project ID: `2eefbeb6-af63-4816-8070-8e16533e3edc`
- Android package/application ID: `com.enzuna.app`
- Public version: `1.3`
- Android version code in the repository: `23`
- EAS production builds automatically increment the version code
- Production builds already receive `EXPO_PUBLIC_FEEDBACK_API_URL`
- Expo SDK: `54`
- Google Play's required artifact: an Android App Bundle (`.aab`)

The APK files under `marketing/downloads/` are **not** the files to upload to Google Play. APK files are suitable for direct installation or website distribution. Google Play requires an AAB for a new app.

### Known release blockers to fix before building

Do not upload a production build until every item below is resolved:

- [x] Complete every step in section 0: analytics SDK, event taxonomy, opt-out toggle, Sentry, the private metrics dashboard, and the privacy-copy corrections (including removing "Nothing is uploaded, ever" from the iOS contacts permission string).
- [x] Update the Expo package from `54.0.35` to the compatible patch expected by Expo Doctor (`~54.0.36` as of this guide), then rerun Expo Doctor.
- [x] Remove the unused `android.permission.RECORD_AUDIO` permission from the final Android manifest (`android.blockedPermissions` in `app.config.js`; verify on uploaded AAB in Play Console).
- [x] Write and host a full Enzuna privacy policy at a public HTTPS URL (`https://enzuna.app/privacy` — publish enzuna-web)
- [x] Add a working **Privacy policy** link inside Enzuna's Settings screen.
- [x] Ensure the privacy policy accurately covers feedback messages, optional reply email, optional images, the generated feedback device identifier, app version/platform, IP-derived rate-limit hash, Supabase, Resend, and place searches sent to Photon/Komoot.
- [x] Remove or hide the visible `Reset onboarding (dev)` action from the production app (`__DEV__` only in Settings).
- [ ] Do not use `scripts/build-release-apk.sh` for Google Play. It builds the `preview` APK, and its version-bump logic currently assumes a three-part version even though the app uses `1.3`, which can produce an invalid `1.3.NaN` version.
- [x] Create a 1024 × 500 Play Store feature graphic (`marketing/play-store/feature-graphic-1024x500.png`).
- [x] Export Android phone screenshots in a Play-compatible aspect ratio (`marketing/play-store/screenshots/` at 1080×1920 — run `cd marketing && npm run play-store` to regenerate).
- [x] Test a production-like build on at least one real Android phone — §4.8 smoke test complete (18 Sep 2026).
- [ ] Decide and document the correct Data safety answers before opening the form. Worksheet: `marketing/DATA_SAFETY_PREP.md` (do not select “No data collected”).



### Important 2026 deadlines

- Starting **31 August 2026**, new phone apps and updates submitted to Google Play must target Android 16 / API level 36 or higher.
- Expo SDK 54 currently targets API level 36, but verify the uploaded bundle in Play Console rather than assuming it.
- Starting **28 October 2026**, Google's new Contacts Permissions policy is enforceable for apps targeting Android 17 / API level 37 or higher. Apps using broad `READ_CONTACTS` access must show that broad contact access is core functionality and that Android Contact Picker is insufficient. Enzuna's whole-address-book sync appears defensible as core functionality, but future submissions may require a declaration.



## 2. Understand the complete route to production

The recommended first-release route is:

1. Complete the analytics, dashboard, and privacy-copy work in section 0.
2. Fix the known project blockers.
3. Create and verify a Google Play developer account.
4. Create the Enzuna app record in Play Console.
5. Build a signed production AAB with EAS Build.
6. Manually upload the first AAB to an **internal testing** release.
7. Complete the store listing and every App content declaration.
8. Run internal testing and inspect the automated pre-launch report.
9. Wire up the Play Console data feeds for the metrics dashboard (section 0.8).
10. If Google requires it for your account, run a closed test with at least 12 continuously opted-in testers for 14 days.
11. Apply for production access if required.
12. Create and submit the production release.
13. Wait for review, answer any reviewer request, and verify the live listing.

Manual upload is recommended for your first release because it makes every Play Console warning visible and avoids adding Google service-account setup before you understand the release flow. EAS Submit can automate later releases.

## 3. Time, cost, and people to prepare



### Cost

- Google Play developer registration: **US$25 one-time fee**.
- EAS Build may be free or paid depending on your Expo plan and build allowance.
- A domain/website host may cost money if you do not already have one. A public static page on an existing site is sufficient for the privacy policy and support page.



### Expected timeline

Allow more than a week even if your account is not subject to mandatory closed testing. Google states that processing can take a few hours to seven days or longer in exceptional cases.

For a new personal developer account created after 13 November 2023, plan for at least:

- Account and device verification: variable
- Internal testing and fixes: 1–3 days recommended
- Mandatory closed test: at least 14 continuous days
- Production-access review: usually up to 7 days
- App review: a few hours to 7 days or longer

Do not advertise a launch date until production access is approved and the production release is accepted.

### Information and assets to gather

- [ ] A permanent Google account controlled by you or your organization
- [ ] Government-issued identity document
- [ ] A supported credit/debit card in the same legal name
- [ ] Legal name and address matching the Google Payments profile
- [ ] Public developer name
- [ ] Long-lived contact email and phone number
- [ ] Public support email
- [ ] Public support website URL
- [x] Public privacy-policy URL (`https://enzuna.app/privacy` — publish enzuna-web)
- [ ] At least 12 dependable testers with Google accounts if using a new personal account
- [x] 512 × 512 Play Store icon (`marketing/play-store/play-icon-512.png`)
- [x] 1024 × 500 feature graphic (`marketing/play-store/feature-graphic-1024x500.png`)
- [x] At least four 1080 × 1920 Android phone screenshots (`marketing/play-store/screenshots/`)
- [x] Final title, short description, full description — see `marketing/STORE_LISTING.md` (paste into Play Console)



## 4. Prepare Enzuna for review

This phase happens in the repository before you create the final AAB.

### 4.1 Fix Expo dependency health

From the repository root:

```bash
npx expo install expo@~54.0.36
npx expo install --check
npx expo-doctor
```

Only continue when Expo Doctor reports all checks passing, or every remaining warning has been investigated and deliberately accepted.

Do not perform a last-minute major Expo SDK upgrade solely for store submission. SDK 54 targets API 36 and meets the 31 August 2026 target requirement. A major upgrade should have its own full regression test.

### 4.2 Remove the unused microphone permission

The resolved Android config currently contains:

```text
android.permission.RECORD_AUDIO
```

Enzuna uses the photo picker for optional feedback images and does not record audio. Block this permission in the Expo Android configuration, for example using Expo's `android.blockedPermissions` setting, then regenerate/rebuild.

After changing the configuration, run:

```bash
npx expo config --type public
```

Confirm `RECORD_AUDIO` is absent. Also inspect the final AAB in Play Console after upload under the bundle's permissions details. Do not rely only on `app.json`.

Expected Enzuna permissions are:

- `READ_CONTACTS` — import/sync phone contacts
- `WRITE_CONTACTS` — update contact fields from Enzuna where the user asks it to
- `POST_NOTIFICATIONS` — local reminders
- `INTERNET` — feedback, online place search, anonymous usage analytics, and crash reporting
- `VIBRATE` — local notification behavior

Every permission must be tied to visible, user-initiated functionality and requested only when needed.

The gitignored local `android/` directory is a stale prebuild and is not the source of truth for EAS cloud production builds. It currently contains older version values and development/legacy permissions. Judge the release using the EAS production AAB processed by Play Console. Investigate the final bundle if Play reports permissions such as `SYSTEM_ALERT_WINDOW`, `READ_EXTERNAL_STORAGE`, or `WRITE_EXTERNAL_STORAGE`.

`expo-dev-client` being installed is not, by itself, a production blocker. EAS only produces a development build when `developmentClient` is `true`; the production profile defaults it to `false`. The final production AAB should therefore be a standalone release without development tools. Still verify that no development launcher, menu, generated development scheme, or overlay permission appears in the Play-processed artifact.

### 4.3 Create a compliant privacy policy

Google requires a privacy policy for every app. Because Enzuna accesses contacts, it must also be linked from inside the app.

The URL must be:

- Publicly accessible without login
- HTTPS
- Available worldwide and not geofenced
- A normal non-editable web page, not a PDF
- Stable and controlled by you
- Clearly named for Enzuna and the same developer/entity shown on Google Play

The policy should accurately explain:

1. Who operates Enzuna and how to contact the operator.
2. What contact data Enzuna accesses.
3. That CRM/contact notebook data is stored locally on the user's device and is not uploaded by the core notebook feature.
4. Why `READ_CONTACTS` and `WRITE_CONTACTS` are needed.
5. That notification scheduling is local.
6. The optional feedback feature and everything it transmits:
  - Feedback message
  - Optional reply email
  - Optional attached images
  - Random feedback device identifier
  - App version and platform
  - IP address used with the identifier to create a hashed rate-limit bucket
7. That feedback is processed using your Supabase Edge Function/database and Resend email service.
8. Retention periods for feedback emails, attachments, and rate-limit records.
9. The online place-search feature, including that entered place queries and normal network metadata are sent to Photon/Komoot.
10. The anonymous usage analytics from section 0: what events contain (event names, screen names, app version, platform, device model, coarse metadata), that no contact, note, or search content is ever included, that analytics are on by default with an in-app opt-out, the provider (PostHog, EU hosting), retention, and the Settings toggle.
11. Crash reporting via Sentry: crash reports include stack traces, device state, and app version, and are used only to diagnose and fix defects.
12. Security measures, including encryption in transit.
13. Whether any data is sold or used for advertising. Enzuna shows no ads and sells no data, but the anonymous usage analytics above must still be disclosed; do not describe the app as having "no tracking."
14. User choices and how users can request access, correction, or deletion of feedback data.
15. How users can erase locally stored Enzuna data (for example, app controls if provided, or uninstalling/clearing app data).
16. Children's privacy and intended age group.
17. International processing, if applicable.
18. Policy effective date and how changes will be announced.

Have a qualified privacy professional review the final policy if possible. This guide is not legal advice.

Add a row/button such as **Privacy policy** under Settings → About & privacy that opens the exact public URL. Test it in the production-like Android build.

### 4.4 Make permission disclosures clear

Before Android displays its contact permission dialog, Enzuna should clearly explain:

- The app reads the address book to build and sync the personal relationship notebook.
- It may update a phone contact only for user-requested edits.
- Contact/notebook data remains on the device.
- Feedback and place search are separate online features and are described separately.

The Play Store listing must also make contact sync a prominent core feature. This helps reviewers understand why broad contact access is necessary.

Do not claim “nothing is uploaded, ever” without qualification. The app sends anonymous usage analytics by default (with an in-app opt-out), automatically sends crash reports in production builds, and sends feedback and place-search queries when those features are used. The current Settings copy correctly gives feedback an exception, but the full policy must also cover place search, analytics, and crash reporting.

### 4.5 Remove development-only UI

The current Settings screen displays `Reset onboarding (dev)`. Hide or remove it from the production build. Reviewers should not encounter internal controls or unfinished labels.

Search the final app for:

- `dev`
- `debug`
- placeholder content
- test email addresses
- fake contacts that look like real people
- broken or unfinished screens



### 4.6 Prepare Play Store graphics



#### App icon

Google Play requires:

- 512 × 512 pixels
- 32-bit PNG with alpha
- Maximum 1 MB

The repository's `assets/images/icon.png` is 1024 × 1024 and is a suitable source. Export a dedicated 512 × 512 file. Do not add rounded corners; Google applies its own mask.

The Play listing icon is separate from the adaptive launcher icon configured in `app.json`.

#### Feature graphic

Google Play requires:

- Exactly 1024 × 500 pixels
- JPEG or 24-bit PNG without alpha
- Important content centered so cropping does not hide it
- No Play Store badges, rankings, prices, or unsupported claims

No ready 1024 × 500 feature graphic was found in the repository. **Update:** generated at `marketing/play-store/feature-graphic-1024x500.png` (regenerate with `cd marketing && npm run play-store`).

#### Phone screenshots

Google requires at least two screenshots, but provide at least four high-resolution screenshots for better placement:

- Recommended portrait size: 1080 × 1920
- JPEG or 24-bit PNG without alpha
- Each dimension between 320 and 3840 pixels
- Long dimension no more than twice the short dimension
- No real personal contact details
- No misleading features

Recommended Enzuna sequence:

1. Today view with reminders
2. People/contact sync view
3. Person profile and relationship notes
4. Family/preferences/follow-up details
5. Device-only privacy screen
6. Notification settings

The current `marketing/screenshots/*.png` files are 1170 × 2532 and exceed the 2:1 dimension ratio. **Play-ready exports:** `marketing/play-store/screenshots/` at 1080 × 1920 (regenerate with `npm run play-store` in `marketing/`).

Use fictional names, numbers, emails, birthdays, and addresses in all screenshots.

### 4.7 Prepare store copy

Character limits:

- App name: 30 characters
- Short description: 80 characters
- Full description: 4,000 characters

Suggested starting copy:

**App name**

```text
Enzuna
```

**Short description**

```text
Remember the people who matter with private notes and gentle reminders.
```

**Full description**

```text
Enzuna is a private relationship notebook that helps you remember the details that make staying in touch feel natural.

Bring in people from your phone contacts, keep thoughtful notes about the things that matter to them, and set gentle reminders for birthdays, follow-ups, and check-ins.

With Enzuna you can:

• See upcoming birthdays, follow-ups, and check-ins in one calm Today view
• Find and organize people from your phone contacts
• Remember family members, preferences, important moments, and life events
• Schedule local reminders so thoughtful follow-ups do not slip away
• Keep your relationship notebook stored on your device

Your notebook is private by design. Enzuna has no account and no ads. Contact and relationship information stays on your device. Enzuna collects only anonymous usage statistics to improve the app, and you can turn this off in Settings. If you choose to send feedback or use online place search, the information needed for that action is sent over the internet as explained in Enzuna's privacy policy.

Enzuna is built for people who want to be more thoughtful without turning relationships into a sales pipeline.
```

Check the final copy against the actual production build. Remove any claim that is not completely true.

Recommended classification:

- Type: **App**
- Category: **Productivity**
- Tags: choose only tags offered by Play Console that accurately match personal organization, contacts, or reminders
- Contains ads: **No**
- App price: likely **Free**

> [!CAUTION]
> Once an app has been offered as free, Google does not allow changing that same app to paid later. You can still add compliant in-app purchases or subscriptions in a future release, but changing the download itself from free to paid would require a new app/package.



### 4.8 Run the local release checklist

Before the cloud build:

```bash
npm install
npx expo install --check
npx expo-doctor
npx expo config --type public
```

Then create an installable preview APK for real-device testing:

```bash
npx eas-cli login
npx eas-cli whoami
npx eas-cli build --platform android --profile preview
```

Install that preview build on a real Android phone. Test from a fresh install:

> **Status: ✅ Complete (18 September 2026)** — Preview build smoke-tested on a real Android device (user confirmed).

- [x] App launches without Metro or a computer
- [x] Onboarding text is complete
- [x] Denying contacts does not crash or trap the user
- [x] Granting contacts imports expected fields
- [x] Editing supported details updates the contact only when intended
- [x] Large contact books remain responsive
- [x] Denying notifications does not break the app
- [x] Local reminders fire at the expected time
- [x] App still works after force-close and phone restart
- [x] Place search works and handles no network gracefully
- [x] Feedback works with and without optional email/images
- [x] Analytics events from a fresh install appear in PostHog (toggle on by default) — validated in step 0.3
- [x] The "Share anonymous usage statistics" toggle stops events when disabled
- [x] Re-enabling the toggle resumes events
- [x] A forced test crash appears in Sentry
- [x] Privacy-policy link opens the correct public page (`https://enzuna.app/privacy`) from Settings
- [x] There is no development-only UI (no Reset onboarding / Sentry test crash on preview build)
- [x] All text fits at larger Android font sizes
- [x] Back gesture/button works on every screen
- [x] No real personal data appears in screenshots or seeded content



## 5. Create your Google Play developer account

Go to [Google Play Console](https://play.google.com/console/).

### 5.1 Choose the account type carefully

Choose **Personal** if this is genuinely your personal/hobbyist developer identity.

Choose **Organization** if Enzuna is published by a registered business or other organization. Organization accounts require a D-U-N-S number, and obtaining one may take up to 30 days.

Enzuna is not currently a financial, health, VPN, or government service, so Google does not force an organization account on that basis.

Do not choose an account type simply to avoid testing. Enter truthful legal information.

### 5.2 Register

1. Sign in with the permanent Google account.
2. Accept the Google Play Developer Distribution Agreement.
3. Pay the one-time US$25 registration fee.
4. Create or link the correct Google Payments profile.
5. Enter your legal name and address exactly as shown on your identity/payment documents.
6. Enter your public developer name.
7. Verify the requested email addresses and phone numbers.
8. Complete identity verification using the requested documents.
9. If using an organization account, provide the organization's D-U-N-S number and matching organization information.



### 5.3 Complete Android device verification

New personal accounts may be required to verify access to a real, non-rooted Android device:

1. Install the Google Play Console mobile app from Google Play on an Android device.
2. Sign in with the same developer-account owner.
3. Follow the verification task shown in the web Play Console dashboard.
4. Keep the Play Console app installed until verification is accepted.

Do not create the production release while account-verification tasks remain incomplete.

## 6. Create Enzuna in Play Console

1. Open Play Console.
2. Select **Home** → **Create app**.
3. Default language: choose the language used by your store copy, likely **English (United States)** or your preferred English locale.
4. App name: `Enzuna`.
5. Select **App**, not Game.
6. Choose **Free** unless you have made a deliberate paid-download decision.
7. Add a support/contact email.
8. Accept the declarations shown.
9. Select **Create app**.



### Package name warning

The first uploaded AAB must use:

```text
com.enzuna.app
```

The package name is effectively permanent after publication. Never create a second Play app record with a different package unless you intentionally want a separate product.

## 7. Build the production AAB with EAS



### 7.1 Sign in and verify the Expo project

From the repository root:

```bash
npx eas-cli login
npx eas-cli whoami
npx eas-cli project:info
```

Confirm the account/project shown is `nijatm/enzuna` and the project ID matches the one at the top of this guide.

### 7.2 Start the production build

```bash
npx eas-cli build --platform android --profile production
```

Do **not** use:

```bash
scripts/build-release-apk.sh
```

That script is the existing Cloudflare/sideload workflow. It defaults to the `preview` profile and downloads an APK, not the Play Store AAB. It also currently assumes the version contains three numeric parts, while `app.json` contains `1.3`; using it unchanged can generate `1.3.NaN`.

On the first Android production build, EAS may ask to create or manage Android signing credentials. Let EAS generate and securely manage the upload keystore unless you already have a deliberate key-management plan.

Do not:

- Commit keystore files or passwords to Git
- Download a key and leave it in Downloads or cloud-synced public folders
- Create multiple unrelated upload keys for the same app
- Delete EAS credentials because a build failed

The production profile already uses `autoIncrement: true`, so EAS should increment the Android version code. Every AAB uploaded to Play must have a higher version code than every previous AAB.

### 7.3 Download and record the artifact

When the build completes:

1. Open the EAS build URL printed by the command.
2. Verify status is **Finished**.
3. Download the `.aab`, not an `.apk`.
4. Rename your local copy clearly, for example:

```text
enzuna-1.3-vc24-production.aab
```

1. Record:
  - EAS build URL/ID
  - Git commit used
  - Public version
  - Android version code
  - Build date

Do not commit the AAB to Git.

## 8. Upload the first AAB to internal testing

Using an internal test first gives you Play-delivered installation, bundle validation, and pre-launch testing without exposing the app publicly.

1. In Play Console, open Enzuna.
2. Go to **Test and release** → **Testing** → **Internal testing**.
3. Open the **Releases** tab.
4. Select **Create new release**.
5. When prompted for Play App Signing, choose **Google-generated key** and accept the Play App Signing terms.
6. Under **App bundles**, select **Upload**.
7. Upload the production `.aab`.
8. Wait for Play Console to finish processing it.
9. Confirm:
  - Package is `com.enzuna.app`
  - Target API is at least 36
  - Version code is new and unique
  - No unexpected permissions are listed, especially `RECORD_AUDIO`
10. Release name: use the suggested version/version code.
11. Add release notes, for example:

```text
Initial Enzuna testing release.

• Private, device-only relationship notebook
• Contact sync and profile details
• Birthday, follow-up, and check-in reminders
• Optional feedback and place search
```

1. Select **Next**.
2. Resolve every red error. Investigate every warning.
3. Save/roll out the internal release as the current Play Console wording instructs.



### Add internal testers

1. Open the internal testing **Testers** tab.
2. Create an email list.
3. Add your own Google account and a few trusted testers.
4. Save the changes.
5. Copy the opt-in link.
6. Open the link while signed in to an invited Google account.
7. Opt in and install Enzuna from Google Play.

The test link may take several hours to become available.

Test the Play-installed build. Do not mistake a locally installed APK for the Play-delivered test.

## 9. Complete the Main store listing

Go to **Grow users** → **Store presence** → **Main store listing**.

Complete:

- App name
- Short description
- Full description
- 512 × 512 app icon
- 1024 × 500 feature graphic
- At least four recommended phone screenshots

Review the phone and web previews. Ensure:

- All copy matches the current app
- No graphic claims “best,” “#1,” or a price/promotion
- No image includes real personal data
- The icon is not cropped
- Text in graphics remains readable on a small phone

Save the listing.

### Store settings and contact details

Go to **Store settings** and set:

- App category: **Productivity**
- Appropriate tags
- Support email: required and actively monitored
- Support website: strongly recommended
- Support phone: optional for the app listing unless your account type requires public phone information elsewhere



## 10. Complete every App content declaration

Go to **Policy and programs** → **App content**. Play Console changes labels over time, so complete every card shown on your dashboard, not only those listed here.

### 10.1 Privacy policy

1. Select **Start**.
2. Enter the public Enzuna privacy-policy URL.
3. Save.
4. Open the URL in an incognito browser to prove it requires no login.
5. Open the same URL from the production-like app.



### 10.2 Ads

Select **No, my app does not contain ads**, assuming no advertising SDK or ad content is added before release.

### 10.3 App access

Enzuna has no account or restricted login. Select the option equivalent to:

```text
All functionality is available without special access.
```

If a future build gates content behind credentials, provide a permanent reviewer account and exact instructions.

### 10.4 Target audience and content

Choose only age groups the app is intentionally designed for. For a personal CRM with contacts and relationship notes, a conservative adult audience such as **18 and over** avoids accidentally representing the app as child-directed.

Do not choose younger groups merely to broaden distribution. If any child age group is selected, additional Families policy obligations apply.

### 10.5 Content rating

1. Enter the required contact email.
2. Choose the app category that most closely represents productivity/utility.
3. Answer every content question based on all app content, including user-entered content and online features.
4. Submit the questionnaire.
5. Review the assigned regional ratings.

Do not guess answers to force a lower rating.

### 10.6 News, government, financial, health, and COVID declarations

Based on the current app:

- News or magazine app: **No**
- Government app: **No**
- Financial features: **None**
- Health app/features: **No**, unless the live questionnaire defines a feature Enzuna actually contains
- COVID-19 contact tracing/status: **No**

Google requires some “none” declarations from all apps. Complete every one shown.

### 10.7 Account deletion

Enzuna currently has no account creation or sign-in. Declare that the app does **not** allow users to create an account.

Do not provide a fake account-deletion URL. If account creation is added later, Enzuna must provide both an in-app deletion path and an external deletion-request web page.

### 10.8 Permissions declarations

Google may show permission forms after the AAB is uploaded.

For contacts, explain truthfully:

- Enzuna's primary purpose is a personal relationship notebook built on the user's address book.
- Broad read access is needed to import and keep the user's chosen contact information synchronized.
- Write access is used only for user-initiated supported edits.
- Contact and relationship data is processed/stored locally and is not sent to Enzuna's servers.
- A single-contact picker does not provide whole-address-book synchronization, which is central to the advertised app experience.

If Play Console asks for a demonstration video:

1. Record a clean Android device.
2. Show the pre-permission explanation.
3. Show the system contact permission prompt.
4. Show imported contacts powering the People list.
5. Show a user-initiated edit/sync.
6. Upload as an unlisted YouTube video and provide the URL.

Do not claim the app never uses the internet; distinguish local contact handling from feedback and place search.

## 11. Complete the Data safety form accurately

The form describes the exact build being submitted, including third-party SDKs and services. Re-audit it whenever code or providers change.

### 11.1 The key concept

Google defines “collected” broadly as data transmitted off the device. Data accessed and processed only on-device does not need to be declared as collected.

Therefore:

- Phone contacts and Enzuna notebook data that remain only on-device are not “collected” for the Data safety form.
- Analytics events, crash reports, feedback, and online place-search data are transmitted off-device and must be assessed.
- Data sent to service providers still needs to be evaluated according to Google's definitions and the exact provider relationship.



### 11.2 Current Enzuna data-flow inventory

Use this as an audit worksheet, not as a substitute for reading every live form definition:


| Feature               | Data involved                                                                                        | Destination                                 | Current purpose                      | User control                                     |
| --------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------- | ------------------------------------ | ------------------------------------------------ |
| Contact sync          | Names, phones, emails, birthdays, work/contact fields                                                | On-device only                              | Core app functionality               | Permission-based                                 |
| Relationship notebook | Notes, family, preferences, follow-ups, life events                                                  | On-device SQLite                            | Core app functionality               | User enters/edits                                |
| Notifications         | Reminder content/times                                                                               | Android device scheduler                    | Core app functionality               | Permission/settings                              |
| Feedback              | Message                                                                                              | Supabase Edge Function, then Resend/email   | Developer communications/support     | User explicitly sends                            |
| Feedback              | Optional reply email                                                                                 | Supabase Edge Function, then Resend/email   | Developer communications/support     | Optional                                         |
| Feedback              | Optional images/photos                                                                               | Supabase Edge Function, then Resend/email   | Developer communications/support     | Optional picker                                  |
| Feedback rate limit   | Random device ID plus client IP transformed into a hash                                              | Supabase database                           | Fraud/abuse prevention               | Generated on feedback use                        |
| Feedback diagnostics  | App version and platform                                                                             | Supabase Edge Function, then feedback email | Support/debugging                    | Sent with feedback                               |
| Place search          | User-entered place query and normal network metadata                                                 | Photon/Komoot                               | App functionality/search suggestions | Triggered by typing                              |
| Usage analytics       | Anonymous events, screen names, session data, app version, OS version, device model, coarse metadata | PostHog (EU hosting)                        | Analytics/app improvement            | Opt-out toggle in Settings (on by default)       |
| Crash reporting       | Crash stack traces, device state at crash, app version                                               | Sentry                                      | App stability/diagnostics            | Sent automatically on crash in production builds |




### 11.3 Likely form direction

Because analytics, crash reporting, feedback, and place search transmit data, the safe starting answer to “Does your app collect or share any required user data types?” is **Yes**, followed by an accurate classification of each transmitted type.

Potential categories to assess in the live form include:

- Personal info → Email address (optional reply email)
- App activity → App interactions for the anonymous analytics events and screen views
- App activity or Other user-generated content → feedback text and typed place query, depending on Google's current definitions
- Photos and videos → optional feedback attachments
- Device or other identifiers → generated feedback device ID, any identifier used by the final PostHog configuration, and possibly the rate-limit use of network identifiers
- App info and performance → Crash logs and Diagnostics for Sentry crash reports, plus app version/platform if the live definition applies

For the analytics types, declare collection as optional because of the in-app opt-out toggle, and verify the toggle genuinely stops transmission before declaring it.

For each declared type, assess:

- Collected, shared, or both under Google's live definitions
- Required or optional
- Ephemeral or retained
- Purpose: app functionality, developer communications, fraud prevention/security, or another listed purpose
- Whether users can request deletion

Do not call data “ephemeral” if it is stored in Supabase, retained in Resend, delivered to a mailbox, or logged by a provider.

### 11.4 Sharing and service providers

Google has specific exceptions for transfers to service providers processing data on your behalf. Whether Supabase, Resend, Photon, PostHog, and Sentry qualify depends on your contracts, provider terms, and actual use.

Before answering:

- Read the current Google definition of “sharing.”
- Review each provider's privacy terms/data-processing terms.
- Confirm retention and logging behavior.
- Confirm no provider uses data for independent advertising or profiling.
- Document your conclusion.

If uncertain, get privacy/legal review. An inaccurate “not shared” answer is riskier than a truthful disclosure.

### 11.5 Security practices

Verify before selecting:

- Data is encrypted in transit: requests use HTTPS, but confirm every production endpoint and provider path.
- Data deletion request mechanism exists for off-device feedback data.
- The app has completed any applicable independent security review only if you actually have one.

The privacy policy, in-app disclosures, and Data safety form must tell the same story.

## 12. Set pricing and country availability

Go to the Play Console area currently named **Countries/regions**, **App availability**, or **App pricing**.

1. Confirm the app is Free if that is the decision.
2. Select countries/regions deliberately.
3. Check whether privacy, consumer, export, or contact-data laws create extra obligations in selected regions.
4. For a simple first launch, choose only regions you are prepared to support rather than selecting every country automatically.
5. Save.

Enzuna has no paid products in the current project, so a merchant/payments setup for in-app products should not be necessary.

## 13. Review the automated pre-launch report

After uploading the AAB, Google normally runs automated device tests.

Go to **Test and release** → **Testing** → **Pre-launch report**.

Review:

- Stability/crashes
- Android compatibility
- Performance
- Accessibility
- Security warnings
- Screenshots from the automated crawl

Fix before production:

- Any launch crash or application-not-responding error
- Crashes after denying permissions
- Broken navigation
- Text that blocks use at larger font sizes
- Security or unsupported API errors
- Unexpected permission prompts

Investigate all warnings. Document a reason only when a warning is a known crawler limitation and real-device testing proves the flow works.

## 14. Run internal testing properly

Use at least two different Android devices/OS versions if available.

Test:

- Clean install from Google Play
- Upgrade from a prior Enzuna APK/test build where technically compatible
- Contact books with zero, a few, and many contacts
- Permission denied, allowed, and later revoked
- Offline launch
- Offline place-search error
- Feedback service failure/rate limiting
- Local notification delivery
- App data after restart
- Uninstall/reinstall behavior
- Battery/background behavior

Ask testers to report:

- Device model and Android version
- Exact steps
- Expected vs actual result
- Screenshot/screen recording
- Whether the issue reproduces

Resolve serious issues before starting the mandatory 14-day closed-test window.

## 15. Mandatory closed testing for new personal accounts

This section applies if the Play Console account is personal and was created after 13 November 2023. Follow the dashboard if Google shows a different account-specific requirement.

### 15.1 Requirement

You need at least **12 testers continuously opted in for at least 14 consecutive days** before applying for production access.

Use more than 12 invitees—ideally 15–20—because people may opt out, use the wrong Google account, or fail to complete opt-in.

### 15.2 Create the closed test

1. Go to **Test and release** → **Testing** → **Closed testing**.
2. Create a track if one is not already present.
3. Name it clearly, for example `production-readiness`.
4. Add testers using a Google Group or email list.
5. Create a release.
6. Reuse the validated AAB from the bundle library or upload a newer fixed AAB with a higher version code.
7. Add release notes.
8. Review and roll out the closed test.
9. Copy the opt-in link.



### 15.3 Give testers exact instructions

Each tester must:

1. Open the opt-in link while signed in to the exact invited Google account.
2. Select **Become a tester**.
3. Install Enzuna from the Play Store link.
4. Remain opted in continuously for at least 14 days.
5. Keep the app installed and use the main features during the test.
6. Send genuine feedback to you.

The continuous 14-day period starts only when enough testers are opted in. A tester leaving can break the threshold.

### 15.4 Keep evidence

Maintain a simple private test log:

- Test dates
- Number of opted-in testers
- Devices/Android versions
- Features exercised
- Bugs found
- Fixes released
- Feedback themes
- Why the app is production-ready

Google asks about this when you apply for production access. Do not invent testing activity.

## 16. Apply for production access

Once Play Console confirms the closed-test requirement is met:

1. Open the Enzuna dashboard.
2. Select **Apply for production access**.
3. Answer every question truthfully and specifically.

Prepare concise answers covering:

- How testers were recruited
- Whether they represented intended users
- What features they tested
- How often they used the app
- What feedback they gave
- What bugs or usability issues were found
- What you changed because of testing
- Why remaining risks are acceptable
- How you will monitor the production release

Example structure—replace every bracketed part with real evidence:

```text
We recruited [number] testers who use Android phones and regularly manage personal
contacts. During [date range], they tested onboarding, contact permissions and sync,
person profiles, local reminders, place search, feedback, offline behavior, and app
restart behavior across [devices/Android versions].

Testers reported [specific findings]. We fixed [specific fixes] in version code
[number] and verified the fixes with [number] testers. The final test had no known
crashes or data-loss issues, and the Play pre-launch report showed [result].
```

Google typically reviews the production-access application within seven days, but it can take longer.

If access is denied, read the exact reason, improve the test/evidence, continue testing, and reapply when eligible. Do not submit vague or copied answers.

## 17. Create the production release

Only proceed when:

- [ ] Account verification is complete
- [ ] Production access is enabled if required
- [ ] Store listing is complete
- [ ] Every App content card is complete
- [ ] Data safety is accurate
- [ ] Countries/regions and pricing are set
- [ ] Internal/closed testing passed
- [ ] Pre-launch report has no unexplained serious issue
- [ ] Privacy policy and support URLs work
- [ ] Final AAB has the expected package, version code, API target, and permissions



### 17.1 Consider Managed publishing

By default, approved changes may go live automatically. If you want approval first and a manual launch afterward:

1. Open **Publishing overview**.
2. Turn on **Managed publishing** before sending the production changes for review.

With Managed publishing, approval places changes in **Ready to publish** until you release them. Without it, approved changes may publish automatically.

### 17.2 Prepare the release

1. Go to **Test and release** → **Production**.
2. Select **Create new release**.
3. Add the already validated AAB from the bundle library, or upload the final AAB.
4. Confirm Play App Signing is active.
5. Confirm package, version code, target API, supported devices, and permissions.
6. Add release notes:

```text
Welcome to Enzuna.

• Remember birthdays, follow-ups, and check-ins
• Keep thoughtful details in private, device-only profiles
• Sync supported details with your phone contacts
• Schedule gentle local reminders
```

1. Select **Next**.
2. Resolve every error.
3. Recheck every warning.
4. Select the action currently labeled **Start rollout to production**, **Send for review**, or equivalent.
5. Open **Publishing overview**.
6. Confirm all intended changes are included.
7. Select **Send changes for review** if Play Console requires the separate step.

Do not submit additional changes while the app is in review unless necessary; a new change can move the review back in the queue.

## 18. During Google review

Monitor:

- Play Console inbox
- Developer-account contact email
- App support email
- Publishing overview
- Policy status

Possible statuses:

- **In review** — wait; do not repeatedly resubmit.
- **Ready to publish** — approved and waiting because Managed publishing is on.
- **Published/Available on Google Play** — live.
- **Rejected** — the release did not pass; existing availability is unaffected for updates.
- **Removed/Suspended** — more serious policy enforcement; follow the exact appeal/remediation instructions.

If Google asks for information, answer completely and promptly. If rejected:

1. Read the exact policy name and affected area.
2. Preserve the rejection message.
3. Reproduce the reviewer path.
4. Fix the underlying app, listing, declaration, or policy issue.
5. Increment the version code for any new AAB.
6. Update the privacy policy/Data safety form if behavior changed.
7. Resubmit once, with a concise explanation of what changed.

Do not submit the identical rejected artifact repeatedly.

## 19. Publish and verify

If Managed publishing is on:

1. Open **Publishing overview** after approval.
2. Review all items under **Ready to publish**.
3. Select **Publish changes** when ready.

After the listing is live:

- [ ] Open the public Play Store listing while signed out
- [ ] Verify title, developer name, descriptions, screenshots, category, privacy policy, support contact, and Data safety section
- [ ] Install the public production build on a device not enrolled in testing if possible
- [ ] Confirm the installed version/version code
- [ ] Complete onboarding and one core workflow
- [ ] Send a small feedback test and remove it according to your retention process
- [ ] Monitor crashes, Android vitals, reviews, policy status, and support email daily for the first week
- [ ] Confirm the metrics dashboard (section 0.7) shows live production data: installs, uninstalls, active users, retention, and crash rate

Public URL:

```text
https://play.google.com/store/apps/details?id=com.enzuna.app
```



## 20. Future updates

For every update:

1. Make and test changes.
2. Update the public version when appropriate.
3. Ensure Android version code increases. The current EAS production profile uses automatic incrementing.
4. Run:

```bash
npx expo install --check
npx expo-doctor
npx expo config --type public
npx eas-cli build --platform android --profile production
```

1. Test through internal testing first.
2. Review new permissions and SDK data practices.
3. Update the privacy policy/Data safety form if behavior changed.
4. Promote the tested build to production.
5. Prefer a staged production rollout for riskier updates.

After the first manual release, you may automate upload with EAS Submit.

### Optional EAS Submit setup

EAS Submit needs a Google Cloud service account with Android Publisher access and a downloaded JSON key.

High-level flow:

1. Create the service account following Expo's current guide.
2. Grant only the required Play Console app permissions.
3. Upload the JSON key to the EAS project's Android service credentials.
4. Never commit the JSON key.
5. Configure the submission track/status in `eas.json`.
6. Submit the latest build:

```bash
npx eas-cli submit --platform android --profile production
```

For automatic build plus submission:

```bash
npx eas-cli build --platform android --profile production --auto-submit
```

Keep automated submissions on an internal or draft release until you are comfortable with the process. Do not auto-release directly to production without an intentional release policy.

## 21. Credential and recovery safety

Keep secure records of:

- Google Play account owner
- Recovery email/phone and two-factor authentication
- Expo account access
- EAS project ownership
- Android upload keystore ownership and backups
- Google service-account key location and rotation date, if created
- Privacy/support domain ownership

Use a password manager and secure organization vault. Give teammates individual Play Console access rather than sharing the owner password.

With Play App Signing:

- Google protects the app-signing key used for distributed APKs.
- EAS/local builds use an upload key to authenticate uploaded bundles.
- If the upload key is lost or compromised, request an upload-key reset in Play Console.
- Never change the Android package name for an update.



## 22. One-page final checklist



### Analytics and dashboard

- [x] PostHog events verified from a real Android device on fresh install
- [x] Screen tracking covers every main screen
- [x] Analytics opt-out toggle works and persists (off → events stop; on → events resume)
- [x] Sentry receives a forced test crash with a readable stack trace
- [x] Metrics dashboard loads behind Google login and shows PostHog and Sentry data
- [x] Signed-out access to the dashboard and its data returns nothing
- [ ] Play Console data feeds wired into the dashboard once the app record exists (section 0.8)



### App and build

- [ ] Expo Doctor passes
- [ ] Production config has no `RECORD_AUDIO`
- [ ] No development-only UI
- [ ] Privacy-policy link works inside the app
- [ ] Production environment values are correct
- [ ] Real-device preview testing passed
- [ ] Production AAB built by EAS
- [ ] Package is `com.enzuna.app`
- [ ] Unique, higher version code
- [ ] Target API 36 or higher
- [ ] Permissions match actual features



### Store listing

- [ ] App name ≤ 30 characters
- [ ] Short description ≤ 80 characters
- [ ] Full description ≤ 4,000 characters
- [x] 512 × 512 icon (`marketing/play-store/play-icon-512.png`)
- [x] 1024 × 500 feature graphic (`marketing/play-store/feature-graphic-1024x500.png`)
- [x] At least four recommended 1080 × 1920 screenshots (`marketing/play-store/screenshots/`)
- [ ] No real personal data in assets
- [ ] Category and tags accurate
- [ ] Support email and website work



### Policy

- [x] Public HTTPS privacy policy covering analytics and crash reporting (`enzuna-web/src/routes/privacy.tsx`)
- [x] No remaining "no tracking" or "nothing is uploaded, ever" claim in user-facing app or website copy
- [ ] Ads declaration complete
- [ ] App access complete
- [ ] Target audience complete
- [ ] Content rating complete
- [ ] Data safety matches code and policy, including analytics and crash reporting
- [ ] Account creation/deletion answer accurate
- [ ] Financial, health, government, news, and COVID declarations complete
- [ ] Contacts permission explanation/declaration complete if requested



### Testing and release

- [ ] Internal Play-installed build tested
- [ ] Pre-launch report reviewed
- [ ] Mandatory 12 testers/14 days completed if applicable
- [ ] Production access approved if applicable
- [ ] Countries/regions and pricing configured
- [ ] Production release notes entered
- [ ] Publishing overview has no unintended changes
- [ ] Review submitted
- [ ] Live listing and production install verified



## 23. Official references

Always recheck these immediately before submission because Google and Expo can change requirements and console labels:

- [Expo SDK 56 documentation and Android/API support table](https://docs.expo.dev/versions/v56.0.0/)
- [Build a production Android app with EAS](https://docs.expo.dev/tutorial/eas/android-production-build/)
- [Manually submit an Android app for the first time](https://docs.expo.dev/submit/android-manual/)
- [Submit Android builds with EAS Submit](https://docs.expo.dev/submit/android/)
- [Google Play Console registration](https://support.google.com/googleplay/android-developer/answer/6112435)
- [Choose a developer account type](https://support.google.com/googleplay/android-developer/answer/13634885)
- [Create and set up an app](https://support.google.com/googleplay/android-developer/answer/9859152)
- [Prepare an app for review](https://support.google.com/googleplay/android-developer/answer/9859455)
- [Data safety requirements](https://support.google.com/googleplay/android-developer/answer/10787469)
- [User Data policy](https://support.google.com/googleplay/android-developer/answer/10144311)
- [Preview asset requirements](https://support.google.com/googleplay/android-developer/answer/9866151)
- [Testing tracks](https://support.google.com/googleplay/android-developer/answer/9845334)
- [New personal-account testing requirements](https://support.google.com/googleplay/android-developer/answer/14151465)
- [Target API requirements](https://support.google.com/googleplay/android-developer/answer/11926878)
- [Contacts Permissions policy preview](https://support.google.com/googleplay/android-developer/answer/16909972)
- [Pre-launch reports](https://support.google.com/googleplay/android-developer/answer/9842757)
- [Prepare and roll out a release](https://support.google.com/googleplay/android-developer/answer/9859348)
- [Control review and publishing](https://support.google.com/googleplay/android-developer/answer/9859654)
- [PostHog React Native SDK](https://posthog.com/docs/libraries/react-native)
- [Sentry for Expo/React Native](https://docs.sentry.io/platforms/react-native/manual-setup/expo/)
- [Play Developer Reporting API](https://developers.google.com/play/developer/reporting)
- [Download and export Play Console reports](https://support.google.com/googleplay/android-developer/answer/6135870)
- [Supabase Auth: Login with Google](https://supabase.com/docs/guides/auth/social-login/auth-google)
- [Supabase scheduled Edge Functions (pg_cron)](https://supabase.com/docs/guides/functions/schedule-functions)

