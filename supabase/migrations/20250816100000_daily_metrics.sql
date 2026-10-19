-- Daily metrics store for the private Enzuna dashboard (section 0.7).
-- Populated by the collect-daily-metrics edge function (service role).
-- Readable only by users listed in metrics_allowed_users.

create table public.daily_metrics (
  id bigint generated always as identity primary key,
  metric_date date not null,
  source text not null check (source in ('posthog', 'sentry', 'play')),
  metric_name text not null,
  metric_value numeric not null,
  metadata jsonb,
  collected_at timestamptz not null default now(),
  constraint daily_metrics_unique_metric unique (metric_date, source, metric_name)
);

create index daily_metrics_metric_date_idx on public.daily_metrics (metric_date desc);
create index daily_metrics_source_idx on public.daily_metrics (source, metric_date desc);

comment on table public.daily_metrics is
  'Aggregated product metrics (PostHog, Sentry, Play). One row per date/source/metric_name.';

-- Allowlist: only these auth.users may SELECT daily_metrics via RLS.
create table public.metrics_allowed_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  note text,
  created_at timestamptz not null default now()
);

comment on table public.metrics_allowed_users is
  'Google/OAuth users allowed to read daily_metrics. Insert rows via SQL after first sign-in.';

alter table public.daily_metrics enable row level security;
alter table public.metrics_allowed_users enable row level security;

-- Allowlisted dashboard users can read metrics.
create policy "metrics_allowed_users_select_daily_metrics"
  on public.daily_metrics
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.metrics_allowed_users allowed
      where allowed.user_id = (select auth.uid())
    )
  );

-- Users can see whether their own account is allowlisted (needed for EXISTS subquery above).
create policy "metrics_users_read_own_allowlist_row"
  on public.metrics_allowed_users
  for select
  to authenticated
  using (user_id = (select auth.uid()));

revoke insert, update, delete on public.daily_metrics from anon, authenticated;
revoke all on public.metrics_allowed_users from anon, authenticated;
grant select on public.daily_metrics to authenticated;
grant select on public.metrics_allowed_users to authenticated;
