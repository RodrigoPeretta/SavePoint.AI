-- F05: refresh from IGDB and delays (spec 4.2). When each game was last
-- refreshed and which sources failed, where its release date came from
-- (atualizar/TD-02, R28) and whether a release change may count as a delay
-- (atualizar/TD-01, R28, R29). No new table: owner and RLS do not change.

alter table public.games
  -- last time a source answered
  add column refreshed_at timestamptz,
  -- sources that failed in the last refresh ("Atualização parcial")
  add column failed_sources text[] not null default '{}',
  -- region key of the IGDB date, ':early' for early access; null = typed by
  -- hand or no source date; 'unknown' = the origin was not recorded
  add column release_origin text,
  -- mark of the last release change, copied to the history by the trigger;
  -- false = never counts as a delay, true = counts if R14 says so
  add column release_counts_as_delay boolean not null default true;

alter table public.games
  add constraint games_failed_sources_valid
    check (failed_sources <@ array['igdb']::text[]),
  add constraint games_release_origin_format
    check (release_origin ~ '^[a-z_]+(:early)?$');

alter table public.release_history
  add column counts_as_delay boolean not null default true;

-- R13: same trigger function as in game_detail, now copying the mark.
create or replace function public.record_release_history()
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
      (user_id, game_id, release_precision, release_date, counts_as_delay)
    values (new.user_id, new.id, new.release_precision, new.release_date,
      new.release_counts_as_delay);
  end if;
  return null;
end;
$$;

-- Games registered before F05 (S19). The date of a linked game came from IGDB
-- by the old rule, whose region was not kept: the first refresh is not a delay.
update public.games
   set release_origin = 'unknown'
 where igdb_id is not null
   and release_date is not null
   and not ('release' = any (locked_fields));

-- A category created by the account is never an IGDB suggestion (R31).
update public.games
   set locked_fields = array_append(locked_fields, 'category')
 where igdb_id is not null
   and account_category_id is not null
   and not ('category' = any (locked_fields));
