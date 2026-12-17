-- F06: critic score and play time (spec 4.2). Only additive: new nullable
-- columns, nothing filled in (S18), and two checks replaced by wider ones that
-- accept everything the old ones accepted, so the app already published keeps
-- working. No new table: owner and RLS do not change.

alter table public.games
  -- Metacritic score, or the one typed by hand (R35, R38)
  add column critic_score smallint,
  -- 'platform' = of the game's platform, 'overall' = of the page;
  -- null = typed by hand or no score
  add column critic_score_origin text,
  -- address of the game's page on Metacritic (R37)
  add column metacritic_slug text,
  -- hours, with one decimal place (R36)
  add column playtime_main numeric(5, 1),
  add column playtime_main_extra numeric(5, 1),
  -- source of both times; null = typed by hand or no time
  add column playtime_origin text,
  -- id of the game's page on HowLongToBeat (R37)
  add column hltb_id integer;

alter table public.games
  add constraint games_critic_score_range
    check (critic_score between 0 and 100),
  add constraint games_critic_score_origin_valid
    check (critic_score_origin in ('platform', 'overall')),
  add constraint games_critic_score_origin_needs_score
    check (critic_score_origin is null or critic_score is not null),
  add constraint games_metacritic_slug_format
    check (metacritic_slug ~ '^[a-z0-9!-]{1,200}$'),
  add constraint games_playtime_main_positive
    check (playtime_main > 0),
  add constraint games_playtime_main_extra_positive
    check (playtime_main_extra > 0),
  add constraint games_playtime_origin_valid
    check (playtime_origin in ('hltb', 'igdb')),
  add constraint games_playtime_origin_needs_time
    check (playtime_origin is null
      or playtime_main is not null
      or playtime_main_extra is not null),
  add constraint games_hltb_id_positive
    check (hltb_id > 0);

-- The same two checks as before, accepting the new values too.
alter table public.games
  drop constraint games_locked_fields_valid,
  add constraint games_locked_fields_valid
    check (locked_fields
      <@ array['release', 'cover', 'category', 'score', 'playtime']::text[]),
  drop constraint games_failed_sources_valid,
  add constraint games_failed_sources_valid
    check (failed_sources <@ array['igdb', 'metacritic', 'hltb']::text[]);
