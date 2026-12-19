import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const MIN_MESSAGE_LENGTH = 10;
const MAX_MESSAGE_LENGTH = 2000;
const MAX_TOPIC_LENGTH = 100;
const RATE_LIMIT_MAX = 3;
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;
const MAX_FEEDBACK_ATTACHMENTS = 3;
const MAX_ATTACHMENT_BYTES = 2 * 1024 * 1024;
const MAX_TOTAL_ATTACHMENT_BYTES = 5 * 1024 * 1024;

const ALLOWED_ATTACHMENT_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/heic',
  'image/heif',
  'image/webp',
]);

type FeedbackAttachment = {
  fileName?: string;
  mimeType?: string;
  content?: string;
};

type FeedbackRequest = {
  message?: string;
  replyEmail?: string;
  topic?: string;
  attachments?: FeedbackAttachment[];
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

function base64SizeBytes(base64: string): number {
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.floor((base64.length * 3) / 4) - padding;
}

function sanitizeAttachmentFileName(fileName: string, mimeType: string): string {
  const fallbackExt = mimeType.includes('png')
    ? 'png'
    : mimeType.includes('webp')
      ? 'webp'
      : 'jpg';
  const trimmed = fileName.trim().replace(/[^\w.\- ]+/g, '_');
  if (trimmed) return trimmed;
  return `feedback-${Date.now()}.${fallbackExt}`;
}

function validateAttachments(
  attachments: FeedbackAttachment[] | undefined,
):
  | { ok: true; data: Array<{ fileName: string; mimeType: string; content: string }> }
  | { ok: false; error: string } {
  if (!attachments?.length) {
    return { ok: true, data: [] };
  }

  if (attachments.length > MAX_FEEDBACK_ATTACHMENTS) {
    return { ok: false, error: `attachments must be at most ${MAX_FEEDBACK_ATTACHMENTS}` };
  }

  let totalBytes = 0;
  const data: Array<{ fileName: string; mimeType: string; content: string }> = [];

  for (const attachment of attachments) {
    const mimeType = attachment.mimeType?.trim().toLowerCase() ?? '';
    const content = attachment.content?.trim() ?? '';

    if (!ALLOWED_ATTACHMENT_MIME_TYPES.has(mimeType)) {
      return { ok: false, error: 'attachment mimeType is invalid' };
    }

    if (!content) {
      return { ok: false, error: 'attachment content is required' };
    }

    const sizeBytes = base64SizeBytes(content);
    if (sizeBytes <= 0 || sizeBytes > MAX_ATTACHMENT_BYTES) {
      return { ok: false, error: 'attachment exceeds size limit' };
    }

    totalBytes += sizeBytes;
    data.push({
      fileName: sanitizeAttachmentFileName(attachment.fileName ?? 'attachment.jpg', mimeType),
      mimeType,
      content,
    });
  }

  if (totalBytes > MAX_TOTAL_ATTACHMENT_BYTES) {
    return { ok: false, error: 'attachments exceed total size limit' };
  }

  return { ok: true, data };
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

function validateBody(body: FeedbackRequest):
  | {
      ok: true;
      data: Required<Pick<FeedbackRequest, 'message' | 'deviceId'>> &
        FeedbackRequest & {
          attachments: Array<{ fileName: string; mimeType: string; content: string }>;
        };
    }
  | { ok: false; error: string } {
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

  const attachments = validateAttachments(body.attachments);
  if (!attachments.ok) {
    return attachments;
  }

  const rawTopic = typeof body.topic === 'string' ? body.topic.replace(/\s+/g, ' ').trim() : '';
  const topic = rawTopic ? rawTopic.slice(0, MAX_TOPIC_LENGTH) : undefined;

  return {
    ok: true,
    data: {
      message,
      deviceId,
      replyEmail: replyEmail || undefined,
      topic,
      appVersion: body.appVersion?.trim() || undefined,
      platform: body.platform?.trim() || undefined,
      attachments: attachments.data,
    },
  };
}

async function sendEmail(payload: {
  message: string;
  replyEmail?: string;
  topic?: string;
  appVersion?: string;
  platform?: string;
  deviceId: string;
  attachments: Array<{ fileName: string; mimeType: string; content: string }>;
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
  const subjectBase = payload.topic ? `Enzuna feedback · ${payload.topic}` : 'Enzuna feedback';
  const subject = meta ? `${subjectBase} (${meta})` : subjectBase;

  const footerLines = [
    '',
    '---',
    ...(payload.topic ? [`Topic: ${payload.topic}`] : []),
    `App version: ${payload.appVersion ?? 'unknown'}`,
    `Platform: ${payload.platform ?? 'unknown'}`,
    `Device ID: ${payload.deviceId}`,
    payload.attachments.length > 0
      ? `Attachments: ${payload.attachments.length}`
      : 'Attachments: 0',
  ];
  const footer = footerLines.join('\n');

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
      attachments:
        payload.attachments.length > 0
          ? payload.attachments.map((attachment) => ({
              filename: attachment.fileName,
              content: attachment.content,
            }))
          : undefined,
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
