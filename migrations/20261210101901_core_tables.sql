-- core tables
-- Owner columns are text (auth.uid() returns text) and cascade with the user.
-- Server code (db-js, amplify_admin) bypasses RLS and always filters by user_id itself.

create table public.connections (
  id uuid primary key default gen_random_uuid(),
  user_id text not null default auth.uid() references auth."user"(id) on delete cascade,
  toolkit text not null check (toolkit in ('gmail', 'github', 'googlecalendar', 'slack')),
  composio_account_id text,
  status text not null default 'initiated' check (status in ('initiated', 'active', 'failed', 'expired')),
  last_sync_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, toolkit)
);
create index connections_user_idx on public.connections (user_id);

create table public.action_items (
  id uuid primary key default gen_random_uuid(),
  user_id text not null default auth.uid() references auth."user"(id) on delete cascade,
  source text not null,
  external_id text not null,
  type text not null,
  title text not null,
  summary text not null,
  why text,
  priority text not null check (priority in ('urgent', 'high', 'normal', 'low')),
  due_at timestamptz,
  url text not null,
  meta jsonb not null default '{}',
  status text not null default 'open' check (status in ('open', 'snoozed', 'done', 'dismissed', 'closed')),
  snoozed_until timestamptz,
  resolved_at timestamptz,
  version int not null default 1,
  content_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, source, external_id)
);
create index action_items_user_status_idx on public.action_items (user_id, status);

-- Server-only: rendered OpenUI Lang per (item, version).
create table public.card_cache (
  item_id uuid not null references public.action_items(id) on delete cascade,
  version int not null,
  user_id text not null references auth."user"(id) on delete cascade,
  openui_lang text not null,
  model text,
  created_at timestamptz not null default now(),
  primary key (item_id, version)
);
create index card_cache_user_idx on public.card_cache (user_id);

-- Server-only: every executed card action.
create table public.action_log (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references auth."user"(id) on delete cascade,
  item_id uuid,
  action text not null,
  args jsonb,
  result jsonb,
  ok boolean not null,
  idempotency_key text unique,
  created_at timestamptz not null default now()
);
create index action_log_user_idx on public.action_log (user_id);

alter table public.connections enable row level security;
alter table public.action_items enable row level security;
alter table public.card_cache enable row level security;
alter table public.action_log enable row level security;

-- connections: owner reads; writes go through the server.
create policy "connections_select_own" on public.connections for select
  to authenticated using ((select auth.uid()) = user_id);
grant select on public.connections to authenticated;

-- action_items: owner reads and updates status (snooze/dismiss/done); inserts come from sync on the server.
create policy "items_select_own" on public.action_items for select
  to authenticated using ((select auth.uid()) = user_id);
create policy "items_update_own" on public.action_items for update
  to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
grant select on public.action_items to authenticated;
grant update (status, snoozed_until, updated_at) on public.action_items to authenticated;

-- action_log: owner may read their own history.
create policy "action_log_select_own" on public.action_log for select
  to authenticated using ((select auth.uid()) = user_id);
grant select on public.action_log to authenticated;

-- card_cache: no client grants (server only).
