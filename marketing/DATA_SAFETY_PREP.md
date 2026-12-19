# Data safety form prep (Play Console)

Worksheet for filling in **Policy and programs → Data safety** when submitting the production AAB. Align answers with [ANDROID_PLAY_STORE_PUBLISHING_GUIDE.md](../ANDROID_PLAY_STORE_PUBLISHING_GUIDE.md) section 11 and the live [Google Play Data safety form](https://support.google.com/googleplay/android-developer/answer/10787469).

**Privacy policy URL:** https://enzuna.app/privacy

## Starting answer

**Does your app collect or share any of the required user data types?** → **Yes**

On-device-only contact and notebook data is **not** “collected” under Google’s definition because it is not transmitted off the device. A user-initiated export writes a backup file on the device; if they share it, they choose the destination via the system share sheet. That is not app collection.

## Rows to declare (current build)

| Data type (Play Console category) | Feature | Collected | Shared | Required / optional | Purpose | User control |
| --------------------------------- | ------- | --------- | ------ | ------------------- | ------- | ------------ |
| App interactions | PostHog anonymous events (screen views, feature usage, Play install referrer and link UTM) | Yes | Evaluate per provider terms | Optional (opt-out in Settings) | Analytics | Settings toggle |
| Crash logs / Diagnostics | Sentry crash reports | Yes | Evaluate per provider terms | Required for stability telemetry | App functionality / diagnostics | Automatic in production builds |
| Email address | Optional feedback reply email and optional release-note updates signup | Yes | No (unless Google defines email delivery differently) | Optional | Developer communications | User chooses to provide (unsubscribe link in every update email) |
| Photos and videos | Optional feedback attachments | Yes | Evaluate per provider terms | Optional | Developer communications | User chooses to attach |
| App info and performance | App version / platform in feedback and crash reports | Yes | Evaluate per provider terms | Varies by field | Support / diagnostics | Sent with feedback or crashes |
| Device or other IDs | Random feedback device ID; PostHog anonymous ID | Yes | Evaluate per provider terms | Varies | Fraud prevention / analytics | Feedback ID on feedback use; analytics opt-out |
| Other user-generated content | Feedback message text | Yes | Evaluate per provider terms | Optional | Developer communications | User sends explicitly |
| Other (verify live form) | Place-search query sent to Photon/Komoot | Yes | Evaluate per Komoot/Photon terms | Optional | App functionality | Triggered by typing in location picker |

## Security practices (verify before selecting)

- [ ] Data encrypted in transit (HTTPS for feedback, place search, PostHog, Sentry)
- [ ] Users can request deletion of off-device feedback data (email enzunateam@gmail.com)
- [ ] Do **not** mark analytics as “ephemeral” if PostHog retains events
- [ ] Do **not** select “No data collected”

## Provider review checklist

Before final submission, confirm contracts/terms for:

- PostHog (EU) — analytics, no advertising use
- Sentry — crash diagnostics
- Supabase: feedback and update-signup edge functions + rate-limit table
- Resend: feedback email delivery and optional release-note email contacts/broadcasts
- Photon/Komoot — place search queries

Document whether each qualifies as a **service provider** under Google’s current “sharing” definition.

## Consistency check

The privacy policy, in-app Settings copy, store listing, and this form must describe the same data flows. Re-audit whenever SDKs or providers change.
