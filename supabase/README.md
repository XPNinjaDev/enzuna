# Enzuna feedback API (Supabase + Resend)

**Project ref:** `lpzbeccbzcnchaxebfwt`  
**Endpoint:** `https://lpzbeccbzcnchaxebfwt.supabase.co/functions/v1/send-feedback`

In-app feedback is delivered by a Supabase Edge Function that sends email via Resend to `enzunateam@gmail.com`.

In-app update signups are stored as Resend contacts. After a successful new subscribe, `subscribe-updates` also emails `FEEDBACK_TO_EMAIL` (default `enzunateam@gmail.com`) with the address and the signup source. Repeat signups from an address that is already on the updates segment do not send another email.

## Data API grants

On 30 Oct 2026, new tables in `public` no longer get automatic Data API grants. Existing tables are unaffected. The same applies when migrations recreate the schema (new projects, preview branches, local `supabase db reset`).

Any migration that creates a table in `public` must include, in that same migration:

```sql
grant select on public.<table> to anon; -- only if anon should read it, consistent with RLS
grant select, insert, update, delete on public.<table> to authenticated;
grant select, insert, update, delete on public.<table> to service_role;
```

Keep RLS policies as they are. See `.cursor/rules/supabase-grants.mdc`.

## Status

- `feedback_rate_limits` table: applied
- `send-feedback` edge function: deployed (`verify_jwt: false`)
- `subscribe-updates` edge function: deployed (`verify_jwt: false`). Redeploy after changing `supabase/functions/subscribe-updates/index.ts`.
- Secrets: `RESEND_API_KEY`, `FEEDBACK_TO_EMAIL`, `FEEDBACK_FROM_EMAIL`, `RESEND_UPDATES_SEGMENT_ID` configured
- Mobile app: set `EXPO_PUBLIC_FEEDBACK_API_URL` and `EXPO_PUBLIC_UPDATES_SUBSCRIBE_URL` (see `.env.example`)

## One-time setup (already done for Enzuna)

### 1. Supabase project

1. Create a project at [supabase.com](https://supabase.com).
2. Install the CLI: https://supabase.com/docs/guides/cli/getting-started
3. From the repo root:

```bash
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
```

### 2. Resend

1. Create an account at [resend.com](https://resend.com).
2. Add and verify your sending domain (e.g. `enzuna.app`).
3. Create an API key.

For local/dev testing only, Resend’s `onboarding@resend.dev` sender works but only delivers to your own verified email address.

### 3. Edge Function secrets

Set these in **Supabase Dashboard → Edge Functions → Secrets** (or via CLI):

| Secret | Value |
|--------|-------|
| `RESEND_API_KEY` | Your Resend API key |
| `FEEDBACK_TO_EMAIL` | `enzunateam@gmail.com` |
| `FEEDBACK_FROM_EMAIL` | Verified sender, e.g. `Enzuna <feedback@enzuna.app>` |

`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are injected automatically in the Edge Function runtime.

### 4. Deploy the function

After changing `supabase/functions/send-feedback/index.ts` or `supabase/functions/subscribe-updates/index.ts`, redeploy so production picks up the change.

**Option A — Supabase MCP (Cursor)**

Ask the agent to run `deploy_edge_function` for project `lpzbeccbzcnchaxebfwt` with `verify_jwt: false`. The Supabase MCP server must be in **write** mode (not read-only).

**Option B — Supabase CLI**

```bash
supabase login
supabase functions deploy send-feedback --no-verify-jwt --project-ref lpzbeccbzcnchaxebfwt
```

Or without a global install:

```bash
npx supabase functions deploy send-feedback --no-verify-jwt --project-ref lpzbeccbzcnchaxebfwt
npx supabase functions deploy subscribe-updates --no-verify-jwt --project-ref lpzbeccbzcnchaxebfwt
```

Your endpoint will be:

```
https://YOUR_PROJECT_REF.supabase.co/functions/v1/send-feedback
```

Verify the live function includes attachment handling (footer line `Attachments: N` and Resend `attachments` in `sendEmail`). The pre-attachment version ignores the `attachments` field entirely.

### 5. Mobile app env

Add to a local `.env` file (not committed):

```
EXPO_PUBLIC_FEEDBACK_API_URL=https://YOUR_PROJECT_REF.supabase.co/functions/v1/send-feedback
```

For EAS builds, set the same variable in **EAS Dashboard → Project → Environment variables** for `preview` and `production` profiles, or add to `eas.json`:

```json
"preview": {
  "env": {
    "EXPO_PUBLIC_FEEDBACK_API_URL": "https://YOUR_PROJECT_REF.supabase.co/functions/v1/send-feedback"
  }
}
```

Restart Expo after changing env vars.

## Manual test (curl)

Text-only:

```bash
curl -X POST "https://lpzbeccbzcnchaxebfwt.supabase.co/functions/v1/send-feedback" \
  -H "Content-Type: application/json" \
  -d '{
    "message": "Test feedback from curl — please ignore.",
    "deviceId": "00000000-0000-4000-8000-000000000001",
    "appVersion": "1.2.1",
    "platform": "ios"
  }'
```

With a PNG attachment (1×1 pixel test image):

```bash
curl -X POST "https://lpzbeccbzcnchaxebfwt.supabase.co/functions/v1/send-feedback" \
  -H "Content-Type: application/json" \
  -d '{
    "message": "Test feedback with attachment from curl — please ignore.",
    "deviceId": "00000000-0000-4000-8000-000000000002",
    "appVersion": "1.2.1",
    "platform": "ios",
    "attachments": [
      {
        "fileName": "test-attachment.png",
        "mimeType": "image/png",
        "content": "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
      }
    ]
  }'
```

Or run both tests:

```bash
./supabase/test-feedback.sh
```

Expected: `{"ok":true}` and an email at `enzunateam@gmail.com`. The attachment test email footer should include `Attachments: 1`, and Gmail should show `test-attachment.png` attached.

Send the same request 4 times within an hour to verify rate limiting (`429` on the 4th).

## Rate limiting

- 3 submissions per hour per hashed `(deviceId + client IP)` bucket
- Stored in `public.feedback_rate_limits` (RLS enabled, no public access)

## Security notes

- Never put `RESEND_API_KEY` or `SUPABASE_SERVICE_ROLE_KEY` in the mobile app.
- The app sends the user’s message, optional reply email, optional image attachments (base64), anonymous device ID, app version, and platform.
- Notebook/contacts data is never included in the payload.
