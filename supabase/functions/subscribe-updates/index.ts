import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;
const ALLOWED_SOURCES = new Set(['whats_new', 'feedback', 'settings']);
const RESEND_API = 'https://api.resend.com';

type SubscribeRequest = {
  email?: string;
  deviceId?: string;
  source?: string;
};

function jsonResponse(body: Record<string, unknown>, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

async function hashBucket(deviceId: string, ip: string): Promise<string> {
  const data = new TextEncoder().encode(`subscribe:${deviceId}:${ip}`);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

function getClientIp(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0]?.trim() ?? 'unknown';
  }
  return req.headers.get('x-real-ip') ?? 'unknown';
}

async function checkRateLimit(
  supabase: ReturnType<typeof createClient>,
  bucketKey: string,
): Promise<boolean> {
  const now = new Date();
  const windowStart = new Date(now.getTime() - RATE_LIMIT_WINDOW_MS);

  const { data: existing, error: selectError } = await supabase
    .from('feedback_rate_limits')
    .select('window_start, request_count')
    .eq('bucket_key', bucketKey)
    .maybeSingle();

  if (selectError) {
    console.error('Rate limit select failed:', selectError.message);
    throw new Error('rate_limit_check_failed');
  }

  if (!existing || new Date(existing.window_start) < windowStart) {
    const { error: upsertError } = await supabase.from('feedback_rate_limits').upsert({
      bucket_key: bucketKey,
      window_start: now.toISOString(),
      request_count: 1,
    });
    if (upsertError) {
      console.error('Rate limit upsert failed:', upsertError.message);
      throw new Error('rate_limit_check_failed');
    }
    return true;
  }

  if (existing.request_count >= RATE_LIMIT_MAX) {
    return false;
  }

  const { error: updateError } = await supabase
    .from('feedback_rate_limits')
    .update({ request_count: existing.request_count + 1 })
    .eq('bucket_key', bucketKey);

  if (updateError) {
    console.error('Rate limit update failed:', updateError.message);
    throw new Error('rate_limit_check_failed');
  }

  return true;
}

function validateBody(body: SubscribeRequest):
  | { ok: true; data: { email: string; deviceId: string; source: string } }
  | { ok: false; error: string } {
  const email = body.email?.trim().toLowerCase() ?? '';
  const deviceId = body.deviceId?.trim() ?? '';
  const rawSource = body.source?.trim() ?? 'whats_new';
  const source = ALLOWED_SOURCES.has(rawSource) ? rawSource : 'whats_new';

  if (!deviceId) {
    return { ok: false, error: 'deviceId is required' };
  }

  if (!email || !isValidEmail(email) || email.length > 254) {
    return { ok: false, error: 'email is invalid' };
  }

  return {
    ok: true,
    data: { email, deviceId, source },
  };
}

function getUpdatesSegmentId(): string | undefined {
  return (
    Deno.env.get('RESEND_UPDATES_SEGMENT_ID')?.trim() ||
    Deno.env.get('RESEND_UPDATES_AUDIENCE_ID')?.trim() ||
    undefined
  );
}

async function resendFetch(
  apiKey: string,
  path: string,
  init?: RequestInit,
): Promise<Response> {
  return fetch(`${RESEND_API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      ...init?.headers,
    },
  });
}

function isAlreadyExists(status: number, body: string): boolean {
  return status === 409 || status === 422 || /already exists|duplicate/i.test(body);
}

function sourceLabel(source: string): string {
  if (source === 'feedback') return 'Feedback';
  if (source === 'settings') return 'Settings';
  if (source === 'whats_new') return "What's new";
  return 'Unknown';
}

type PriorSubscription = 'subscribed' | 'not_subscribed' | 'unknown';

async function contactIsOnUpdatesSegment(
  apiKey: string,
  email: string,
  segmentId: string,
): Promise<boolean | null> {
  let after: string | undefined;

  for (let page = 0; page < 10; page += 1) {
    const query = new URLSearchParams({ limit: '100' });
    if (after) query.set('after', after);

    const segmentsRes = await resendFetch(
      apiKey,
      `/contacts/${encodeURIComponent(email)}/segments?${query.toString()}`,
    );
    if (!segmentsRes.ok) {
      console.error('Resend contact segments lookup failed:', segmentsRes.status);
      return null;
    }

    const payload = (await segmentsRes.json()) as {
      data?: Array<{ id?: string }>;
      has_more?: boolean;
    };
    const segments = payload.data ?? [];
    if (segments.some((segment) => segment.id === segmentId)) {
      return true;
    }
    if (!payload.has_more || segments.length === 0) {
      return false;
    }
    after = segments[segments.length - 1]?.id;
    if (!after) {
      return false;
    }
  }

  return null;
}

async function lookupPriorSubscription(email: string): Promise<PriorSubscription> {
  const resendApiKey = Deno.env.get('RESEND_API_KEY');
  const segmentId = getUpdatesSegmentId();
  if (!resendApiKey || !segmentId) {
    return 'unknown';
  }

  const contactRes = await resendFetch(
    resendApiKey,
    `/contacts/${encodeURIComponent(email)}`,
  );
  if (contactRes.status === 404) {
    return 'not_subscribed';
  }
  if (!contactRes.ok) {
    console.error('Resend contact lookup failed:', contactRes.status);
    return 'unknown';
  }

  const contact = (await contactRes.json()) as { unsubscribed?: boolean };
  if (contact.unsubscribed) {
    return 'not_subscribed';
  }

  const onSegment = await contactIsOnUpdatesSegment(resendApiKey, email, segmentId);
  if (onSegment === null) {
    return 'unknown';
  }
  return onSegment ? 'subscribed' : 'not_subscribed';
}

async function addResendContact(email: string): Promise<'created' | 'existing'> {
  const resendApiKey = Deno.env.get('RESEND_API_KEY');
  const segmentId = getUpdatesSegmentId();

  if (!resendApiKey || !segmentId) {
    throw new Error('updates_not_configured');
  }

  const createRes = await resendFetch(resendApiKey, '/contacts', {
    method: 'POST',
    body: JSON.stringify({
      email,
      unsubscribed: false,
      properties: {
        list: 'in_app_updates',
        signed_up_at: new Date().toISOString(),
      },
      segments: [{ id: segmentId }],
    }),
  });

  if (createRes.ok) {
    return 'created';
  }

  const createBody = await createRes.text();
  if (!isAlreadyExists(createRes.status, createBody)) {
    console.error('Resend contacts API error:', createRes.status, createBody);
    throw new Error('subscribe_failed');
  }

  // Existing contact: re-subscribe and add to the updates segment.
  // Always return the same success path so membership is never leaked.
  const patchRes = await resendFetch(
    resendApiKey,
    `/contacts/${encodeURIComponent(email)}`,
    {
      method: 'PATCH',
      body: JSON.stringify({
        unsubscribed: false,
        properties: {
          list: 'in_app_updates',
        },
      }),
    },
  );
  if (!patchRes.ok) {
    const patchBody = await patchRes.text();
    console.error('Resend contact update error:', patchRes.status, patchBody);
    throw new Error('subscribe_failed');
  }

  const segmentRes = await resendFetch(
    resendApiKey,
    `/contacts/${encodeURIComponent(email)}/segments/${encodeURIComponent(segmentId)}`,
    { method: 'POST' },
  );
  if (!segmentRes.ok && segmentRes.status !== 409) {
    const segmentBody = await segmentRes.text();
    if (!isAlreadyExists(segmentRes.status, segmentBody)) {
      console.error('Resend segment add error:', segmentRes.status, segmentBody);
      throw new Error('subscribe_failed');
    }
  }

  return 'existing';
}

async function notifyTeamOfNewSubscribe(email: string, source: string): Promise<void> {
  const resendApiKey = Deno.env.get('RESEND_API_KEY');
  const fromEmail = Deno.env.get('FEEDBACK_FROM_EMAIL')?.trim();
  const toEmail = Deno.env.get('FEEDBACK_TO_EMAIL')?.trim() || 'enzunateam@gmail.com';

  if (!resendApiKey || !fromEmail) {
    console.error('Subscribe notification skipped: email is not configured');
    return;
  }

  const response = await fetch(`${RESEND_API}/emails`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${resendApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: fromEmail,
      to: [toEmail],
      subject: 'Enzuna update signup',
      text: [
        'Someone left an email for Enzuna update notes.',
        '',
        `Email: ${email}`,
        `Source: ${sourceLabel(source)}`,
      ].join('\n'),
      reply_to: email,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error('Subscribe notification send failed:', response.status, errorText);
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'method_not_allowed' }, 405);
  }

  let body: SubscribeRequest;
  try {
    body = (await req.json()) as SubscribeRequest;
  } catch {
    return jsonResponse({ error: 'invalid_json' }, 400);
  }

  const validated = validateBody(body);
  if (!validated.ok) {
    return jsonResponse({ error: validated.error }, 400);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

  if (!supabaseUrl || !serviceRoleKey) {
    console.error('Missing Supabase environment variables');
    return jsonResponse({ error: 'server_misconfigured' }, 500);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey);
  const bucketKey = await hashBucket(validated.data.deviceId, getClientIp(req));

  try {
    const allowed = await checkRateLimit(supabase, bucketKey);
    if (!allowed) {
      return jsonResponse({ error: 'rate_limited' }, 429);
    }
  } catch {
    return jsonResponse({ error: 'server_error' }, 500);
  }

  const priorSubscription = await lookupPriorSubscription(validated.data.email);

  let saveResult: 'created' | 'existing';
  try {
    saveResult = await addResendContact(validated.data.email);
  } catch (error) {
    if (error instanceof Error && error.message === 'updates_not_configured') {
      return jsonResponse({ error: 'server_misconfigured' }, 500);
    }
    return jsonResponse({ error: 'subscribe_failed' }, 502);
  }

  const isNewSubscribe =
    priorSubscription === 'not_subscribed' ||
    (priorSubscription === 'unknown' && saveResult === 'created');

  if (isNewSubscribe) {
    try {
      await notifyTeamOfNewSubscribe(validated.data.email, validated.data.source);
    } catch (error) {
      console.error(
        'Subscribe notification send failed:',
        error instanceof Error ? error.message : 'unknown_error',
      );
    }
  }

  return jsonResponse({ ok: true }, 200);
});
