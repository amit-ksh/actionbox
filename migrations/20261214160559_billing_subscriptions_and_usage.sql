-- billing: one Paddle subscription per user, and a usage ledger for the monthly plan limits.
-- Writes come only from the server (the Paddle webhook and the metered routes); owners may read their own rows.

create table public.billing_subscriptions (
  user_id text primary key references auth."user"(id) on delete cascade,
  paddle_subscription_id text not null unique,
  paddle_customer_id text not null,
  status text not null check (status in ('active', 'trialing', 'past_due', 'paused', 'canceled')),
  price_id text,
  billing_interval text check (billing_interval in ('month', 'year')),
  current_period_end timestamptz,
  cancel_at timestamptz, -- set while a cancellation is scheduled for the end of the period
  event_occurred_at timestamptz not null, -- newest Paddle event applied; older retries are ignored
  updated_at timestamptz not null default now()
);
create index billing_subscriptions_customer_idx on public.billing_subscriptions (paddle_customer_id);

-- One row per metered use (Ask answer, composed action). Action items are counted from action_items.created_at.
create table public.usage_events (
  id bigint generated always as identity primary key,
  user_id text not null references auth."user"(id) on delete cascade,
  metric text not null check (metric in ('ask', 'compose')),
  created_at timestamptz not null default now()
);
create index usage_events_user_metric_idx on public.usage_events (user_id, metric, created_at);

alter table public.billing_subscriptions enable row level security;
alter table public.usage_events enable row level security;

create policy "billing_select_own" on public.billing_subscriptions for select
  to authenticated using ((select auth.uid()) = user_id);
grant select on public.billing_subscriptions to authenticated;

create policy "usage_select_own" on public.usage_events for select
  to authenticated using ((select auth.uid()) = user_id);
grant select on public.usage_events to authenticated;
