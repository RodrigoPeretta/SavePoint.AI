-- F03: the games of an account and the categories it creates
-- (adicionar-jogo/TD-02, TD-03; architecture/TD-08, TD-09). Both tables follow
-- the owner + RLS convention of login-acesso/TD-01 (checked by
-- tests/support/table-convention.ts):
--   * user_id uuid not null default auth.uid(), FK to auth.users on delete cascade;
--   * RLS on, four policies only `to authenticated`, user_id = (select auth.uid());
--   * no privilege for anon.
-- Translated IGDB genres live in the code (src/domain/games/genres.ts); a game
-- points either to a genre key or to a category of its own account.

-- account_categories ---------------------------------------------------------

create table public.account_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  name text not null,
  -- normalized by the app (no case, accents or repeated spaces), R12
  name_key text not null,
  created_at timestamptz not null default now(),
  constraint account_categories_name_length
    check (char_length(btrim(name)) between 1 and 40),
  constraint account_categories_name_key_unique unique (user_id, name_key),
  -- target of the composite FK of games: a game only points to its own account's
  constraint account_categories_id_user_unique unique (id, user_id)
);

comment on table public.account_categories is
  'Categories created by an account (R12). Owner + RLS: login-acesso/TD-01.';

alter table public.account_categories enable row level security;

create policy account_categories_select on public.account_categories
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy account_categories_insert on public.account_categories
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy account_categories_update on public.account_categories
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy account_categories_delete on public.account_categories
  for delete to authenticated
  using (user_id = (select auth.uid()));

revoke all on table public.account_categories from anon;
grant select, insert, update, delete on table public.account_categories to authenticated;

-- games ------------------------------------------------------------------------

create table public.games (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  title text not null,
  -- key of the platform catalog (src/domain/platforms/catalog.ts), checked by the app
  platform text not null,
  igdb_id integer,
  cover_url text,
  release_precision text not null,
  -- first day of the period; null when TBD (architecture/TD-08)
  release_date date,
  ownership text not null,
  subscription_service text,
  subscription_service_name text,
  watch_year smallint,
  purchase_planned boolean,
  purchased_on date,
  -- null = not in the backlog
  backlog_status text,
  backlog_added_at timestamptz,
  category_genre text,
  account_category_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint games_title_length
    check (char_length(btrim(title)) between 1 and 200),
  constraint games_release_precision_valid
    check (release_precision in ('day', 'month', 'quarter', 'year', 'tbd')),
  constraint games_release_date_aligned check (
    case release_precision
      when 'tbd' then release_date is null
      when 'day' then release_date is not null
      when 'month' then release_date is not null
        and extract(day from release_date) = 1
      when 'quarter' then release_date is not null
        and extract(day from release_date) = 1
        and extract(month from release_date) in (1, 4, 7, 10)
      when 'year' then release_date is not null
        and extract(day from release_date) = 1
        and extract(month from release_date) = 1
      else false
    end
  ),
  constraint games_ownership_valid
    check (ownership in ('DE_OLHO', 'COMPRADO', 'ASSINATURA', 'NAO_TENHO')),
  constraint games_subscription_service_valid
    check (subscription_service in ('PS_PLUS', 'GAME_PASS', 'NSO', 'OUTRO')),
  -- R9: a subscription has a service, and only a subscription has one
  constraint games_subscription_service_required
    check ((ownership = 'ASSINATURA') = (subscription_service is not null)),
  -- R9: Outro has a name of 1 to 40 characters, and only Outro has a name
  constraint games_subscription_service_name check (
    case
      when subscription_service = 'OUTRO' then subscription_service_name is not null
        and char_length(btrim(subscription_service_name)) between 1 and 40
      else subscription_service_name is null
    end
  ),
  -- R7: De olho has a watch-list year; it is kept after a purchase (F07 counts it)
  constraint games_watch_year_required
    check (ownership <> 'DE_OLHO' or watch_year is not null),
  constraint games_backlog_status_valid
    check (backlog_status in ('NA_FILA', 'JOGANDO', 'ZERADO', 'ABANDONADO')),
  constraint games_single_category
    check (num_nonnulls(category_genre, account_category_id) <= 1),
  constraint games_account_category_fk
    foreign key (account_category_id, user_id)
    references public.account_categories (id, user_id)
);

comment on table public.games is
  'Games of an account: one row per title on a platform (adicionar-jogo/TD-03). Owner + RLS: login-acesso/TD-01.';

create index games_user_platform_idx on public.games (user_id, platform);

alter table public.games enable row level security;

create policy games_select on public.games
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy games_insert on public.games
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy games_update on public.games
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy games_delete on public.games
  for delete to authenticated
  using (user_id = (select auth.uid()));

revoke all on table public.games from anon;
grant select, insert, update, delete on table public.games to authenticated;
