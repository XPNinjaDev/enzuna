# Enzuna private metrics dashboard (section 0.7)

Architecture: a Supabase Edge Function collects PostHog + Sentry metrics daily into `daily_metrics`; a static web page reads that table behind Google login + RLS.

**Project ref:** `lpzbeccbzcnchaxebfwt`

## What was added

| Piece | Path |
| ----- | ---- |
| Database tables | `supabase/migrations/20250816100000_daily_metrics.sql` |
| Daily collector | `supabase/functions/collect-daily-metrics/index.ts` |
| Dashboard UI | `marketing/metrics/index.html`, `dashboard.js`, `dashboard.css` |

## One-time setup

### 1. Apply the migration

`supabase db push` may fail if remote migration history differs from this repo. If so, paste the SQL from `supabase/migrations/20250816100000_daily_metrics.sql` into **Supabase Dashboard → SQL** and run it.

Otherwise:

```bash
npx supabase db push --project-ref lpzbeccbzcnchaxebfwt
```

### 2. Edge Function secrets

In **Supabase Dashboard → Edge Functions → Secrets**, add:

| Secret | Value |
| ------ | ----- |
| `POSTHOG_PERSONAL_API_KEY` | PostHog **Personal API Key** with `query:read` ([PostHog user settings](https://eu.posthog.com/settings/user-api-keys)) |
| `POSTHOG_PROJECT_ID` | Numeric project ID from PostHog project settings |
| `POSTHOG_HOST` | `https://eu.posthog.com` |
| `SENTRY_API_TOKEN` | Sentry **User Auth Token** with `event:read`, `project:read`, `org:read` ([Sentry auth tokens](https://de.sentry.io/settings/account/api/auth-tokens/)) — not the org CI token |
| `SENTRY_API_HOST` | `https://de.sentry.io` |
| `SENTRY_ORG` | `enzuna` |
| `SENTRY_PROJECT` | `enzuna` |
| `SENTRY_PROJECT_ID` | Optional; auto-resolved from org slug if omitted |
| `METRICS_COLLECTOR_SECRET` | Random string for manual/cron invocations |

`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are injected automatically.

### 3. Deploy the collector

```bash
npx supabase functions deploy collect-daily-metrics --no-verify-jwt --project-ref lpzbeccbzcnchaxebfwt
```

*(Already deployed from this repo on 16 Aug 2026.)*

### 4. Run the collector once (backfill yesterday)

```bash
curl -X POST "https://lpzbeccbzcnchaxebfwt.supabase.co/functions/v1/collect-daily-metrics" \
  -H "x-metrics-collector-secret: YOUR_METRICS_COLLECTOR_SECRET"
```

Optional backfill for a specific date:

```bash
curl -X POST "https://lpzbeccbzcnchaxebfwt.supabase.co/functions/v1/collect-daily-metrics?date=2026-08-15" \
  -H "x-metrics-collector-secret: YOUR_METRICS_COLLECTOR_SECRET"
```

### 5. Schedule daily collection

In **Supabase Dashboard → Edge Functions → collect-daily-metrics → Schedules**:

- Cron: `0 6 * * *` (06:00 UTC daily)
- Method: `POST`
- Header: `x-metrics-collector-secret: YOUR_METRICS_COLLECTOR_SECRET`

### 6. Enable Google login

1. **Supabase Dashboard → Authentication → Providers → Google** — enable and paste OAuth client ID/secret.
2. Create a **Google Cloud OAuth client** (Web application).
3. Authorized redirect URI: `https://lpzbeccbzcnchaxebfwt.supabase.co/auth/v1/callback`
4. **Authentication → URL configuration** — add your dashboard URL to redirect allow list, e.g. `http://localhost:8787/metrics/` and your production URL.

### 7. Allowlist your account

1. Open the dashboard locally and sign in with Google once.
2. In **Supabase Dashboard → Authentication → Users**, copy your user UUID.
3. Run in SQL editor:

```sql
insert into public.metrics_allowed_users (user_id, note)
values ('YOUR_AUTH_USER_UUID', 'owner')
on conflict (user_id) do nothing;
```

Only allowlisted users can `select` from `daily_metrics` (enforced by RLS).

### 8. Dashboard config + local preview

```bash
cp marketing/metrics/config.example.js marketing/metrics/config.js
```

Fill in `supabaseAnonKey` with the Supabase **publishable/anon** key (Dashboard → Project Settings → API).

Serve locally:

```bash
cd marketing/metrics
python3 -m http.server 8787
```

Open `http://localhost:8787/` — sign in with Google, verify charts populate.

Deploy `marketing/metrics/` to your static host (e.g. `metrics.enzuna.app` or a private path on the marketing site).

## Verification checklist (step 0.7)

- [ ] Migration applied; `daily_metrics` and `metrics_allowed_users` exist
- [ ] Collector secrets set; manual `curl` returns `{ "ok": true, "rowsWritten": ... }`
- [ ] Rows visible in **Table Editor → daily_metrics**
- [ ] Google login works on the dashboard page
- [ ] Allowlisted owner sees DAU / screens / events / crashes
- [ ] Signed-out REST call returns no rows (`apikey` + no JWT → empty or error; authenticated non-allowlisted → empty)
- [ ] Daily schedule configured

## Security notes

- Never put PostHog personal keys, Sentry API tokens, or collector secrets in the mobile app or Git.
- The dashboard uses the **anon/publishable** key only; RLS blocks everyone except allowlisted users.
- Play Console metrics (step 0.8) will add `source = 'play'` rows later.
