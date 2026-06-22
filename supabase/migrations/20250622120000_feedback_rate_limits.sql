create table public.feedback_rate_limits (
  bucket_key text primary key,
  window_start timestamptz not null default now(),
  request_count int not null default 1
);

alter table public.feedback_rate_limits enable row level security;

-- Only the service role (edge function) may access this table.
revoke all on public.feedback_rate_limits from anon, authenticated;
