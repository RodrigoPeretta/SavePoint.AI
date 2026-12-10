-- public.account_preferences (F01 S5): one row per account, the first table with
-- an owner. Follows login-acesso/TD-01, the convention every table of `public`
-- repeats and tests/support/table-convention.ts checks (S6):
--   * user_id uuid not null default auth.uid(), FK to auth.users on delete cascade;
--   * RLS on, four policies only `to authenticated`, user_id = (select auth.uid());
--   * no privilege for anon.
-- No product columns yet (sound and theme come with F02).

create table public.account_preferences (
  user_id uuid primary key default auth.uid()
    references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.account_preferences is
  'Preferences of an account (one row per account). Owner + RLS: login-acesso/TD-01.';

alter table public.account_preferences enable row level security;

create policy account_preferences_select on public.account_preferences
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy account_preferences_insert on public.account_preferences
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy account_preferences_update on public.account_preferences
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy account_preferences_delete on public.account_preferences
  for delete to authenticated
  using (user_id = (select auth.uid()));

revoke all on table public.account_preferences from anon;
grant select, insert, update, delete on table public.account_preferences to authenticated;
