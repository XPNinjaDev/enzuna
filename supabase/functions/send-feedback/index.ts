import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const MIN_MESSAGE_LENGTH = 10;
const MAX_MESSAGE_LENGTH = 2000;
const RATE_LIMIT_MAX = 3;
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;

type FeedbackRequest = {
  message?: string;
  replyEmail?: string;
  deviceId?: string;
  appVersion?: string;
  platform?: string;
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
  const data = new TextEncoder().encode(`${deviceId}:${ip}`);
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

function validateBody(body: FeedbackRequest): { ok: true; data: Required<Pick<FeedbackRequest, 'message' | 'deviceId'>> & FeedbackRequest } | { ok: false; error: string } {
  const message = body.message?.trim() ?? '';
  const deviceId = body.deviceId?.trim() ?? '';
  const replyEmail = body.replyEmail?.trim() ?? '';

  if (!deviceId) {
    return { ok: false, error: 'deviceId is required' };
  }

  if (message.length < MIN_MESSAGE_LENGTH) {
    return { ok: false, error: `message must be at least ${MIN_MESSAGE_LENGTH} characters` };
  }

  if (message.length > MAX_MESSAGE_LENGTH) {
    return { ok: false, error: `message must be at most ${MAX_MESSAGE_LENGTH} characters` };
  }

  if (replyEmail && !isValidEmail(replyEmail)) {
    return { ok: false, error: 'replyEmail is invalid' };
  }

  return {
    ok: true,
    data: {
      message,
      deviceId,
      replyEmail: replyEmail || undefined,
      appVersion: body.appVersion?.trim() || undefined,
      platform: body.platform?.trim() || undefined,
    },
  };
}

async function sendEmail(payload: {
  message: string;
  replyEmail?: string;
  appVersion?: string;
  platform?: string;
  deviceId: string;
}): Promise<void> {
  const resendApiKey = Deno.env.get('RESEND_API_KEY');
  const toEmail = Deno.env.get('FEEDBACK_TO_EMAIL') ?? 'enzunateam@gmail.com';
  const fromEmail = Deno.env.get('FEEDBACK_FROM_EMAIL');

  if (!resendApiKey || !fromEmail) {
    throw new Error('email_not_configured');
  }

  const versionPart = payload.appVersion ? `v${payload.appVersion}` : null;
  const platformPart = payload.platform ?? null;
  const meta = [versionPart, platformPart].filter(Boolean).join(', ');
  const subject = meta ? `Enzuna feedback (${meta})` : 'Enzuna feedback';

  const footer = [
    '',
    '---',
    `App version: ${payload.appVersion ?? 'unknown'}`,
    `Platform: ${payload.platform ?? 'unknown'}`,
    `Device ID: ${payload.deviceId}`,
  ].join('\n');

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${resendApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: fromEmail,
      to: [toEmail],
      subject,
      text: `${payload.message}${footer}`,
      reply_to: payload.replyEmail,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error('Resend API error:', response.status, errorText);
    throw new Error('email_send_failed');
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'method_not_allowed' }, 405);
  }

  let body: FeedbackRequest;
  try {
    body = (await req.json()) as FeedbackRequest;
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

  try {
    await sendEmail(validated.data);
  } catch (error) {
    if (error instanceof Error && error.message === 'email_not_configured') {
      return jsonResponse({ error: 'server_misconfigured' }, 500);
    }
    return jsonResponse({ error: 'email_send_failed' }, 502);
  }

  return jsonResponse({ ok: true }, 200);
});
