-- F04: game detail (spec 4.2). New columns of games (lock per field, start
-- date, abandon month, status before Zerei, subscription end), the release
-- history written by a trigger (detalhe-jogo/TD-01, R13), the completions of a
-- game (detalhe-jogo/TD-03, R20, R21) and the two functions that write a
-- completion together with the game status. New tables follow the owner + RLS
-- convention of login-acesso/TD-01 (tests/support/table-convention.ts).

-- games: new columns ---------------------------------------------------------

alter table public.games
  -- detalhe-jogo/TD-02: fields edited by hand that the external sources must not overwrite (R17)
  add column locked_fields text[] not null default '{}',
  -- local date of the last Começar a jogar / Jogar de novo (R19)
  add column started_on date,
  -- first day of the month the game was abandoned (R22)
  add column abandoned_month date,
  -- backlog status before Zerei, FORA = out of the backlog (R20, R21)
  add column pre_completion_status text,
  -- manual "leaves the catalog on" of a subscription (R23)
  add column subscription_ends_on date;

alter table public.games
  add constraint games_locked_fields_valid
    check (locked_fields <@ array['release', 'cover', 'category']::text[]),
  add constraint games_abandoned_month_first_day
    check (abandoned_month is null or extract(day from abandoned_month) = 1),
  add constraint games_abandoned_has_month
    check (backlog_status is distinct from 'ABANDONADO' or abandoned_month is not null),
  add constraint games_pre_completion_status_valid
    check (pre_completion_status in ('FORA', 'NA_FILA', 'JOGANDO', 'ABANDONADO')),
  -- Zerado always knows where it came from, and only Zerado does (R20, R21)
  add constraint games_pre_completion_only_when_done
    check ((backlog_status is not distinct from 'ZERADO') = (pre_completion_status is not null)),
  add constraint games_subscription_ends_only_subscribed
    check (subscription_ends_on is null or ownership = 'ASSINATURA'),
  -- target of the composite FKs of release_history and game_completions
  add constraint games_id_user_unique unique (id, user_id);

-- release_history ----------------------------------------------------------------

create table public.release_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  game_id uuid not null,
  release_precision text not null,
  release_date date,
  recorded_at timestamptz not null default now(),

  constraint release_history_precision_valid
    check (release_precision in ('day', 'month', 'quarter', 'year', 'tbd')),
  constraint release_history_date_aligned check (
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
  constraint release_history_game_fk
    foreign key (game_id, user_id)
    references public.games (id, user_id) on delete cascade
);

comment on table public.release_history is
  'Every release (precision + date) a game had, written by trigger (R13, detalhe-jogo/TD-01). Owner + RLS: login-acesso/TD-01.';

create index release_history_game_idx
  on public.release_history (game_id, recorded_at);

alter table public.release_history enable row level security;

create policy release_history_select on public.release_history
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy release_history_insert on public.release_history
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy release_history_update on public.release_history
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy release_history_delete on public.release_history
  for delete to authenticated
  using (user_id = (select auth.uid()));

revoke all on table public.release_history from anon;
grant select, insert, update, delete on table public.release_history to authenticated;

-- Games registered before this migration: the registration is the first entry.
insert into public.release_history
  (user_id, game_id, release_precision, release_date, recorded_at)
select user_id, id, release_precision, release_date, created_at
from public.games;

-- R13: the registration and every change of precision or date, by any path,
-- add an entry; other columns do not. Runs under the caller's RLS.
create function public.record_release_history()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_op = 'INSERT'
    or (old.release_precision, old.release_date)
      is distinct from (new.release_precision, new.release_date)
  then
    insert into public.release_history
      (user_id, game_id, release_precision, release_date)
    values (new.user_id, new.id, new.release_precision, new.release_date);
  end if;
  return null;
end;
$$;

revoke all on function public.record_release_history() from public, anon;

create trigger games_record_release_history
  after insert or update of release_precision, release_date on public.games
  for each row execute function public.record_release_history();

-- game_completions -----------------------------------------------------------------

create table public.game_completions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  game_id uuid not null,
  -- first day of the month the game was completed (architecture/TD-08)
  completed_month date not null,
  rating smallint,
  comment text,
  created_at timestamptz not null default now(),

  constraint game_completions_month_valid
    check (extract(day from completed_month) = 1 and completed_month >= date '1970-01-01'),
  constraint game_completions_rating_range
    check (rating between 0 and 10),
  constraint game_completions_comment_length
    check (char_length(btrim(comment)) between 1 and 140),
  constraint game_completions_game_fk
    foreign key (game_id, user_id)
    references public.games (id, user_id) on delete cascade
);

comment on table public.game_completions is
  'Each time a game was completed, with month, rating and comment (R20, detalhe-jogo/TD-03). Owner + RLS: login-acesso/TD-01.';

create index game_completions_game_idx
  on public.game_completions (game_id, created_at);

alter table public.game_completions enable row level security;

create policy game_completions_select on public.game_completions
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy game_completions_insert on public.game_completions
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy game_completions_update on public.game_completions
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy game_completions_delete on public.game_completions
  for delete to authenticated
  using (user_id = (select auth.uid()));

revoke all on table public.game_completions from anon;
grant select, insert, update, delete on table public.game_completions to authenticated;

-- complete_game / undo_completion ---------------------------------------------------

-- R20: Zerei writes the completion and the Zerado status together, keeping the
-- status before it (FORA when out of the backlog). Returns the completion id.
create function public.complete_game(
  p_game_id uuid,
  p_month date,
  p_rating smallint,
  p_comment text
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user uuid;
  v_status text;
  v_id uuid;
begin
  select g.user_id, g.backlog_status
    into v_user, v_status
    from public.games g
   where g.id = p_game_id
     for update;
  if not found then
    raise exception 'game not found' using errcode = 'P0002';
  end if;
  if v_status = 'ZERADO' then
    raise exception 'already completed' using errcode = 'P0001';
  end if;

  update public.games
     set pre_completion_status = coalesce(v_status, 'FORA'),
         backlog_status = 'ZERADO',
         updated_at = now()
   where id = p_game_id;

  insert into public.game_completions
    (user_id, game_id, completed_month, rating, comment)
  values (v_user, p_game_id, p_month, p_rating, p_comment)
  returning id into v_id;

  return v_id;
end;
$$;

-- R21: Desfazer Zerei removes the latest completion of the game (runtime, one
-- row, by the owner) and goes back to the status before Zerei.
create function public.undo_completion(p_game_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_status text;
  v_previous text;
begin
  select g.backlog_status, g.pre_completion_status
    into v_status, v_previous
    from public.games g
   where g.id = p_game_id
     for update;
  if not found then
    raise exception 'game not found' using errcode = 'P0002';
  end if;
  if v_status is distinct from 'ZERADO' then
    raise exception 'not completed' using errcode = 'P0001';
  end if;

-- destructive-approved: desfazer Zerei apaga só a última zerada
  delete
    from public.game_completions c
   where c.id = (
     select latest.id
       from public.game_completions latest
      where latest.game_id = p_game_id
      order by latest.created_at desc, latest.id desc
      limit 1
   );

  update public.games
     set backlog_status = nullif(v_previous, 'FORA'),
         pre_completion_status = null,
         updated_at = now()
   where id = p_game_id;
end;
$$;

revoke all on function public.complete_game(uuid, date, smallint, text) from public, anon;
revoke all on function public.undo_completion(uuid) from public, anon;
grant execute on function public.complete_game(uuid, date, smallint, text) to authenticated;
grant execute on function public.undo_completion(uuid) to authenticated;
