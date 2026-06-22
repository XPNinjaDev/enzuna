# Enzuna feedback API (Supabase + Resend)

**Project ref:** `lpzbeccbzcnchaxebfwt`  
**Endpoint:** `https://lpzbeccbzcnchaxebfwt.supabase.co/functions/v1/send-feedback`

In-app feedback is delivered by a Supabase Edge Function that sends email via Resend to `enzunateam@gmail.com`.

## Status

- `feedback_rate_limits` table — applied
- `send-feedback` edge function — deployed (`verify_jwt: false`)
- Secrets — `RESEND_API_KEY`, `FEEDBACK_TO_EMAIL`, `FEEDBACK_FROM_EMAIL` configured
- Mobile app — set `EXPO_PUBLIC_FEEDBACK_API_URL` (see `.env.example`)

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

```bash
supabase functions deploy send-feedback --no-verify-jwt
```

Your endpoint will be:

```
https://YOUR_PROJECT_REF.supabase.co/functions/v1/send-feedback
```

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

```bash
curl -X POST "https://YOUR_PROJECT_REF.supabase.co/functions/v1/send-feedback" \
  -H "Content-Type: application/json" \
  -d '{
    "message": "Test feedback from curl — please ignore.",
    "deviceId": "00000000-0000-4000-8000-000000000001",
    "appVersion": "1.0.10",
    "platform": "ios"
  }'
```

Expected: `{"ok":true}` and an email at `enzunateam@gmail.com`.

Send the same request 4 times within an hour to verify rate limiting (`429` on the 4th).

## Rate limiting

- 3 submissions per hour per hashed `(deviceId + client IP)` bucket
- Stored in `public.feedback_rate_limits` (RLS enabled, no public access)

## Security notes

- Never put `RESEND_API_KEY` or `SUPABASE_SERVICE_ROLE_KEY` in the mobile app.
- The app only sends the user’s message, optional reply email, anonymous device ID, app version, and platform.
- Notebook/contacts data is never included in the payload.
