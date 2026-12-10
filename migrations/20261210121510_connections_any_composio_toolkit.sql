-- connections any composio toolkit
-- Any Composio toolkit slug may be connected (the server validates it against the live catalogue).
-- Sync and card actions still only run for gmail / github / googlecalendar.
alter table public.connections drop constraint if exists connections_toolkit_check;
alter table public.connections add constraint connections_toolkit_slug_check
  check (toolkit ~ '^[a-z0-9_]{2,60}$');

-- Activity page: per-user history by day.
create index if not exists action_log_user_created_idx on public.action_log (user_id, created_at desc);
create index if not exists action_items_user_updated_idx on public.action_items (user_id, updated_at desc);

-- Access is unchanged and restated so this file does not depend on the first one:
-- owners read their own rows; all writes go through the server (db-js, filters by user_id).
alter table public.connections enable row level security;
alter table public.action_log enable row level security;
drop policy if exists "connections_select_own" on public.connections;
create policy "connections_select_own" on public.connections for select
  to authenticated using ((select auth.uid()) = user_id);
grant select on public.connections to authenticated;
drop policy if exists "action_log_select_own" on public.action_log;
create policy "action_log_select_own" on public.action_log for select
  to authenticated using ((select auth.uid()) = user_id);
grant select on public.action_log to authenticated;
