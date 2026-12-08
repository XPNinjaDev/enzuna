import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, x-metrics-collector-secret',
};

const CUSTOM_EVENTS = [
  'onboarding_step_viewed',
  'onboarding_completed',
  'walkthrough_choice',
  'walkthrough_checklist_shown',
  'walkthrough_task_completed',
  'walkthrough_skipped',
  'walkthrough_finished',
  'contacts_permission_granted',
  'contacts_permission_denied',
  'contact_sync_completed',
  'person_profile_opened',
  'note_added',
  'reminder_created',
  'return_notification_opened',
  'feedback_sent',
  'place_search_used',
] as const;

type MetricRow = {
  metric_date: string;
  source: 'posthog' | 'sentry' | 'play';
  metric_name: string;
  metric_value: number;
  metadata?: Record<string, unknown> | null;
};

function jsonResponse(body: Record<string, unknown>, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function isAuthorized(req: Request): boolean {
  const collectorSecret = Deno.env.get('METRICS_COLLECTOR_SECRET');
  if (collectorSecret) {
    const headerSecret = req.headers.get('x-metrics-collector-secret');
    if (headerSecret === collectorSecret) return true;
  }

  const authHeader = req.headers.get('authorization') ?? '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (serviceRoleKey && authHeader === `Bearer ${serviceRoleKey}`) return true;

  return false;
}

function parseMetricDate(req: Request): string {
  const url = new URL(req.url);
  const dateParam = url.searchParams.get('date');
  if (dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
    return dateParam;
  }

  const yesterday = new Date();
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  return yesterday.toISOString().slice(0, 10);
}

function hogqlEscape(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "''");
}

/**
 * Current person property, so a device marked internal leaves every growth
 * count, including events captured before the mark.
 */
const EXCLUDE_INTERNAL_USERS = [
  "person_id NOT IN (SELECT id FROM persons WHERE coalesce(toString(properties.$internal_or_test_user), '') IN ('true', '1'))",
  "coalesce(properties.$device_name, '') NOT IN ('Pixel 10 Pro', 'sdk_gphone64_arm64')",
].join(' AND ');

function excludeInternalUsers(where: string): string {
  if (!where.trim()) return EXCLUDE_INTERNAL_USERS;
  return `${where} AND ${EXCLUDE_INTERNAL_USERS}`;
}

function firstNumericResult(results: unknown[][]): number {
  const value = results[0]?.[0];
  if (typeof value === 'number') return value;
  if (typeof value === 'string') return Number(value) || 0;
  return 0;
}

function shiftDate(isoDate: string, dayOffset: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + dayOffset);
  return date.toISOString().slice(0, 10);
}

async function runPostHogQuery(
  host: string,
  projectId: string,
  apiKey: string,
  query: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const response = await fetch(`${host}/api/projects/${projectId}/query/`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      query,
      name: 'enzuna_daily_metrics_collector',
    }),
  });

  const payload = await response.json();
  if (!response.ok) {
    const detail =
      typeof payload.detail === 'string'
        ? payload.detail
        : JSON.stringify(payload.detail ?? payload);
    throw new Error(`PostHog query failed (${response.status}): ${detail}`);
  }

  return payload;
}

async function hogqlScalar(
  host: string,
  projectId: string,
  apiKey: string,
  whereClause: string,
): Promise<number> {
  const candidates = [
    `SELECT count(DISTINCT person.id) FROM events WHERE ${whereClause}`,
    `SELECT count(DISTINCT distinct_id) FROM events WHERE ${whereClause}`,
  ];

  let lastError: Error | undefined;
  for (const sql of candidates) {
    try {
      const payload = await runPostHogQuery(host, projectId, apiKey, {
        kind: 'HogQLQuery',
        query: sql,
      });
      return firstNumericResult((payload.results as unknown[][]) ?? []);
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
    }
  }

  throw lastError ?? new Error('hogql_scalar_failed');
}

async function trendsUniqueUsers(
  host: string,
  projectId: string,
  apiKey: string,
  dateFrom: string,
  dateTo: string,
): Promise<number> {
  const payload = await runPostHogQuery(host, projectId, apiKey, {
    kind: 'TrendsQuery',
    series: [
      {
        kind: 'EventsNode',
        event: null,
        math: 'dau',
        name: 'All events',
      },
    ],
    interval: 'day',
    dateRange: {
      date_from: dateFrom,
      date_to: dateTo,
    },
    filterTestAccounts: true,
    trendsFilter: {},
  });

  const results = payload.results as Array<{ count?: number; data?: number[] }> | undefined;
  const series = results?.[0];
  if (!series) return 0;
  if (typeof series.count === 'number') return series.count;
  if (Array.isArray(series.data) && series.data.length > 0) {
    return series.data.reduce((sum, value) => sum + Number(value ?? 0), 0);
  }
  return 0;
}

async function queryUniqueUsers(
  host: string,
  projectId: string,
  apiKey: string,
  whereClause: string,
  dateFrom: string,
  dateTo: string,
): Promise<number> {
  try {
    return await hogqlScalar(host, projectId, apiKey, whereClause);
  } catch {
    return await trendsUniqueUsers(host, projectId, apiKey, dateFrom, dateTo);
  }
}

async function collectPostHogMetrics(
  metricDate: string,
): Promise<{ rows: MetricRow[]; warnings: string[] }> {
  const host = Deno.env.get('POSTHOG_HOST') ?? 'https://eu.posthog.com';
  const projectId = Deno.env.get('POSTHOG_PROJECT_ID');
  const apiKey = Deno.env.get('POSTHOG_PERSONAL_API_KEY');

  if (!projectId || !apiKey) {
    throw new Error('posthog_not_configured');
  }

  const date = hogqlEscape(metricDate);
  const rows: MetricRow[] = [];
  const warnings: string[] = [];

  async function addMetric(
    metricName: string,
    collect: () => Promise<number>,
  ): Promise<void> {
    try {
      rows.push({
        metric_date: metricDate,
        source: 'posthog',
        metric_name: metricName,
        metric_value: await collect(),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      warnings.push(`${metricName}: ${message}`);
    }
  }

  await addMetric('dau', () =>
    queryUniqueUsers(
      host,
      projectId,
      apiKey,
      excludeInternalUsers(`toDate(timestamp) = toDate('${date}')`),
      metricDate,
      metricDate,
    ));

  await addMetric('wau', () =>
    queryUniqueUsers(
      host,
      projectId,
      apiKey,
      excludeInternalUsers(
        `timestamp >= toDate('${date}') - interval 6 day AND timestamp < toDate('${date}') + interval 1 day`,
      ),
      shiftDate(metricDate, -6),
      metricDate,
    ));

  await addMetric('mau', () =>
    queryUniqueUsers(
      host,
      projectId,
      apiKey,
      excludeInternalUsers(
        `timestamp >= toDate('${date}') - interval 29 day AND timestamp < toDate('${date}') + interval 1 day`,
      ),
      shiftDate(metricDate, -29),
      metricDate,
    ));

  await addMetric('sessions', async () => {
    const payload = await runPostHogQuery(host, projectId, apiKey, {
      kind: 'HogQLQuery',
      query: `SELECT count(DISTINCT properties.$session_id) FROM events WHERE ${excludeInternalUsers(`toDate(timestamp) = toDate('${date}') AND properties.$session_id IS NOT NULL`)}`,
    });
    return firstNumericResult((payload.results as unknown[][]) ?? []);
  });

  await addMetric('median_session_duration_seconds', async () => {
    const payload = await runPostHogQuery(host, projectId, apiKey, {
      kind: 'HogQLQuery',
      query: `SELECT median(toFloat(properties.$session_duration)) FROM events WHERE ${excludeInternalUsers(`toDate(timestamp) = toDate('${date}') AND properties.$session_duration IS NOT NULL`)}`,
    });
    return firstNumericResult((payload.results as unknown[][]) ?? []);
  });

  try {
    const topScreens = await runPostHogQuery(host, projectId, apiKey, {
      kind: 'HogQLQuery',
      query: `SELECT coalesce(properties.$pathname, properties.$screen_name, event) AS screen, count() AS views FROM events WHERE ${excludeInternalUsers(`toDate(timestamp) = toDate('${date}') AND event IN ('$screen', 'Screen')`)} GROUP BY screen ORDER BY views DESC LIMIT 10`,
    });

    ((topScreens.results as unknown[][]) ?? []).forEach((result, index) => {
      const screen = String(result[0] ?? 'unknown');
      const views = Number(result[1] ?? 0);
      rows.push({
        metric_date: metricDate,
        source: 'posthog',
        metric_name: `top_screen:${screen}`,
        metric_value: views,
        metadata: { rank: index + 1, screen },
      });
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    warnings.push(`top_screens: ${message}`);
  }

  for (const eventName of CUSTOM_EVENTS) {
    const escapedEvent = hogqlEscape(eventName);
    await addMetric(`event:${eventName}`, async () => {
      const payload = await runPostHogQuery(host, projectId, apiKey, {
        kind: 'HogQLQuery',
        query: `SELECT count() FROM events WHERE ${excludeInternalUsers(`toDate(timestamp) = toDate('${date}') AND event = '${escapedEvent}'`)}`,
      });
      return firstNumericResult((payload.results as unknown[][]) ?? []);
    });
  }

  async function retentionPct(
    returningFrom: string,
    returningTo: string,
    cohortFrom: string,
    cohortTo: string,
  ): Promise<number> {
    const userFields = ['person.id', 'distinct_id'];
    let lastError: Error | undefined;

    for (const field of userFields) {
      try {
        const payload = await runPostHogQuery(host, projectId, apiKey, {
          kind: 'HogQLQuery',
          query: `SELECT round(100 * uniqIf(${field}, ${returningFrom} AND ${returningTo}) / nullIf(uniqIf(${field}, ${cohortFrom} AND ${cohortTo}), 0), 2) FROM events WHERE ${EXCLUDE_INTERNAL_USERS}`,
        });
        return firstNumericResult((payload.results as unknown[][]) ?? []);
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
      }
    }

    throw lastError ?? new Error('retention_query_failed');
  }

  await addMetric('retention_d1_pct', () =>
    retentionPct(
      `timestamp >= toDate('${date}') - interval 1 day`,
      `timestamp < toDate('${date}')`,
      `timestamp >= toDate('${date}') - interval 2 day`,
      `timestamp < toDate('${date}') - interval 1 day`,
    ));

  await addMetric('retention_d7_pct', () =>
    retentionPct(
      `timestamp >= toDate('${date}') - interval 7 day`,
      `timestamp < toDate('${date}') - interval 6 day`,
      `timestamp >= toDate('${date}') - interval 8 day`,
      `timestamp < toDate('${date}') - interval 7 day`,
    ));

  return { rows, warnings };
}

async function resolveSentryProjectId(
  apiHost: string,
  org: string,
  projectSlug: string,
  token: string,
): Promise<string> {
  const configured = Deno.env.get('SENTRY_PROJECT_ID');
  if (configured) return configured;

  const response = await fetch(`${apiHost}/api/0/organizations/${org}/projects/`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!response.ok) {
    throw new Error(`Sentry project lookup failed (${response.status})`);
  }

  const projects = (await response.json()) as Array<{ slug: string; id: string }>;
  const match = projects.find((project) => project.slug === projectSlug);
  if (!match) {
    throw new Error(`Sentry project not found: ${projectSlug}`);
  }

  return match.id;
}

async function collectSentryMetrics(metricDate: string): Promise<MetricRow[]> {
  const apiHost = Deno.env.get('SENTRY_API_HOST') ?? 'https://de.sentry.io';
  const org = Deno.env.get('SENTRY_ORG') ?? 'enzuna';
  const projectSlug = Deno.env.get('SENTRY_PROJECT') ?? 'enzuna';
  const token = Deno.env.get('SENTRY_API_TOKEN');

  if (!token) {
    throw new Error('sentry_not_configured');
  }

  const projectId = await resolveSentryProjectId(apiHost, org, projectSlug, token);
  const start = `${metricDate}T00:00:00`;
  const endDate = new Date(`${metricDate}T00:00:00Z`);
  endDate.setUTCDate(endDate.getUTCDate() + 1);
  const end = endDate.toISOString();

  const statsUrl = new URL(`${apiHost}/api/0/organizations/${org}/stats_v2/`);
  statsUrl.searchParams.set('field', 'sum(quantity)');
  statsUrl.searchParams.set('category', 'error');
  statsUrl.searchParams.set('project', projectId);
  statsUrl.searchParams.set('start', start);
  statsUrl.searchParams.set('end', end);
  statsUrl.searchParams.set('interval', '1d');

  const statsResponse = await fetch(statsUrl, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!statsResponse.ok) {
    throw new Error(`Sentry stats failed (${statsResponse.status})`);
  }

  const statsPayload = await statsResponse.json();
  const crashEvents = Array.isArray(statsPayload.groups?.[0]?.series?.['sum(quantity)'])
    ? Number(statsPayload.groups[0].series['sum(quantity)'][0] ?? 0)
    : 0;

  const issuesUrl = new URL(`${apiHost}/api/0/organizations/${org}/issues/`);
  issuesUrl.searchParams.set('project', projectId);
  issuesUrl.searchParams.set('query', `firstSeen:>${metricDate}`);
  issuesUrl.searchParams.set('limit', '1');

  const issuesResponse = await fetch(issuesUrl, {
    headers: { Authorization: `Bearer ${token}` },
  });

  let newIssues = 0;
  if (issuesResponse.ok) {
    const linkHeader = issuesResponse.headers.get('link') ?? '';
    const totalMatch = linkHeader.match(/results="(\d+)"/);
    if (totalMatch) {
      newIssues = Number(totalMatch[1]);
    } else {
      const issuesPayload = await issuesResponse.json();
      newIssues = Array.isArray(issuesPayload) ? issuesPayload.length : 0;
    }
  }

  return [
    {
      metric_date: metricDate,
      source: 'sentry',
      metric_name: 'crash_events',
      metric_value: crashEvents,
    },
    {
      metric_date: metricDate,
      source: 'sentry',
      metric_name: 'issues_new',
      metric_value: newIssues,
    },
  ];
}

async function persistMetrics(
  supabase: ReturnType<typeof createClient>,
  rows: MetricRow[],
): Promise<number> {
  if (rows.length === 0) return 0;

  const { error } = await supabase.from('daily_metrics').upsert(rows, {
    onConflict: 'metric_date,source,metric_name',
  });

  if (error) {
    throw new Error(`metrics_persist_failed: ${error.message}`);
  }

  return rows.length;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'method_not_allowed' }, 405);
  }

  if (!isAuthorized(req)) {
    return jsonResponse({ error: 'unauthorized' }, 401);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ error: 'server_misconfigured' }, 500);
  }

  const metricDate = parseMetricDate(req);
  const supabase = createClient(supabaseUrl, serviceRoleKey);
  const errors: string[] = [];
  let rowsWritten = 0;

  try {
    const { rows: posthogRows, warnings: posthogWarnings } = await collectPostHogMetrics(metricDate);
    rowsWritten += await persistMetrics(supabase, posthogRows);
    errors.push(...posthogWarnings);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'posthog_collect_failed';
    console.error(message);
    errors.push(message);
  }

  try {
    const sentryRows = await collectSentryMetrics(metricDate);
    rowsWritten += await persistMetrics(supabase, sentryRows);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'sentry_collect_failed';
    console.error(message);
    errors.push(message);
  }

  if (rowsWritten === 0 && errors.length > 0) {
    return jsonResponse({ error: 'collect_failed', metricDate, details: errors }, 502);
  }

  return jsonResponse(
    {
      ok: true,
      metricDate,
      rowsWritten,
      warnings: errors.length > 0 ? errors : undefined,
    },
    200,
  );
});
