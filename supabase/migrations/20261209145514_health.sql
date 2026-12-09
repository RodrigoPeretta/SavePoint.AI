-- public.health(): database health probe used by GET /api/health and GET /api/keepalive
-- (S22, S23; architecture/TD-17). Self-contained: no table, no extension.
create or replace function public.health()
returns text
language sql
stable
security invoker
set search_path = ''
as $$
  select 'ok'::text;
$$;

comment on function public.health() is
  'Health probe: returns ''ok'' when the database answers. Public by design.';

revoke all on function public.health() from public;
grant execute on function public.health() to anon, authenticated;
