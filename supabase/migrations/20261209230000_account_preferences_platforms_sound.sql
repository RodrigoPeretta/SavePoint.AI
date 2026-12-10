-- F02: Minhas plataformas and Som on public.account_preferences
-- (estrutura-app/TD-01, architecture/TD-07). The platform catalog lives in the
-- code (src/domain/platforms/); the account stores only the selected keys.
--   * my_platforms: null = the account never chose, the domain default applies (R4);
--   * sound_enabled: off by default (R4);
--   * the list is never empty (R6).
-- Owner, RLS and policies of the F01 migration stay as they are.

alter table public.account_preferences
  add column my_platforms text[],
  add column sound_enabled boolean not null default false;

alter table public.account_preferences
  add constraint account_preferences_my_platforms_not_empty
  check (my_platforms is null or cardinality(my_platforms) >= 1);

comment on column public.account_preferences.my_platforms is
  'Keys of Minhas plataformas (catalog in src/domain/platforms). Null = default (R4); never empty (R6).';
comment on column public.account_preferences.sound_enabled is
  'Sound preference (R4: off by default). Sounds themselves arrive in F16.';
