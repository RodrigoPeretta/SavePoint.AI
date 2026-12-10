-- Authorized accounts (F01 S1, S2; architecture/TD-11).
--
-- The list lives in the `private` schema, which the Supabase API does not expose,
-- so it stays out of the "every table of public has an owner" rule
-- (login-acesso/TD-01) and is unreachable by `anon` and `authenticated`.
-- The migration creates the list EMPTY (S3): the local seed adds
-- dev@savepoint.local; in the cloud the owner's e-mail goes in by SQL in the
-- dashboard (docs/F01-login-acesso/cloud-setup.md), never in a versioned file.

create schema private;

revoke all on schema private from public;
revoke all on schema private from anon, authenticated;

create table private.authorized_emails (
  email text primary key check (email = lower(email)),
  created_at timestamptz not null default now()
);

comment on table private.authorized_emails is
  'E-mails allowed to create an account (lower case). Checked by the before_user_created auth hook.';

revoke all on table private.authorized_emails from public;
revoke all on table private.authorized_emails from anon, authenticated;

-- Auth hook "before user created" (S2). Receives the Supabase Auth event and
-- returns `{}` (allowed) when the e-mail, lower-cased and trimmed, is in the list;
-- otherwise an HTTP 403 error whose message `not_authorized` is the marker the
-- app looks for on the way back from the OAuth provider (S9).
create function private.before_user_created_hook(event jsonb)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  candidate text := lower(trim(coalesce(event -> 'user' ->> 'email', '')));
begin
  if candidate <> '' and exists (
    select 1 from private.authorized_emails where email = candidate
  ) then
    return '{}'::jsonb;
  end if;

  return jsonb_build_object(
    'error', jsonb_build_object('http_code', 403, 'message', 'not_authorized')
  );
end;
$$;

comment on function private.before_user_created_hook(jsonb) is
  'Supabase Auth before_user_created hook: allows only e-mails in private.authorized_emails.';

revoke all on function private.before_user_created_hook(jsonb) from public;
revoke all on function private.before_user_created_hook(jsonb) from anon, authenticated;

-- Only the Auth service runs the hook and reads the list.
grant usage on schema private to supabase_auth_admin;
grant select on table private.authorized_emails to supabase_auth_admin;
grant execute on function private.before_user_created_hook(jsonb) to supabase_auth_admin;
