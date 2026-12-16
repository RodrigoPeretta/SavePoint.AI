-- Local seed (S6): runs after the migrations on every database recreation
-- (`env:start` on a new branch, `env:reset`). Never runs in the cloud.
--
-- Test user, local only: dev@savepoint.local / savepoint-dev (email and password
-- sign-in is enabled only in supabase/config.toml), with a name and no photo (F17).
--
-- The list of authorized accounts holds only this user locally (F01 S3). The
-- direct insert into auth.users below does not go through the auth hook.
insert into private.authorized_emails (email) values ('dev@savepoint.local');

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, email_change, email_change_token_new, recovery_token
) values (
  '00000000-0000-0000-0000-000000000000',
  'a0000000-0000-4000-8000-000000000001',
  'authenticated',
  'authenticated',
  'dev@savepoint.local',
  extensions.crypt('savepoint-dev', extensions.gen_salt('bf')),
  now(),
  '{"provider": "email", "providers": ["email"]}',
  '{"full_name": "Dev SavePoint"}',
  now(),
  now(),
  '', '', '', ''
);

insert into auth.identities (
  id, user_id, provider_id, identity_data, provider,
  last_sign_in_at, created_at, updated_at
) values (
  'a0000000-0000-4000-8000-000000000002',
  'a0000000-0000-4000-8000-000000000001',
  'a0000000-0000-4000-8000-000000000001',
  jsonb_build_object(
    'sub', 'a0000000-0000-4000-8000-000000000001',
    'email', 'dev@savepoint.local',
    'email_verified', true
  ),
  'email',
  now(),
  now(),
  now()
);
