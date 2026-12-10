import { randomBytes } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import pg from 'pg';
import { databaseUrl } from './local-env';

export interface ScratchDb {
  name: string;
  /** Runs SQL as the owner role (superuser of the local stack). */
  query: (sql: string, params?: unknown[]) => Promise<pg.QueryResult>;
  /** Runs `fn` inside a transaction as role `authenticated` with the given user id (S19). */
  asAuthenticated: <T>(
    userId: string,
    fn: (run: ScratchDb['query']) => Promise<T>,
  ) => Promise<T>;
  /** Runs `fn` inside a transaction as role `anon`. */
  asAnon: <T>(fn: (run: ScratchDb['query']) => Promise<T>) => Promise<T>;
  /** Applies one migration file of supabase/migrations/ (F04: upgrade a database with data). */
  applyMigration: (file: string) => Promise<void>;
  /** Drops the database. Safe to call more than once. */
  drop: () => Promise<void>;
}

export interface ScratchDbOptions {
  /** Migration files this database leaves out (apply them later with `applyMigration`). */
  exclude?: (file: string) => boolean;
}

/** The file of supabase/migrations/ whose name ends with `suffix`; throws when there is none. */
export function migrationFile(suffix: string): string {
  const file = readdirSync(MIGRATIONS_DIR).find((name) =>
    name.endsWith(suffix),
  );
  if (file === undefined) {
    throw new Error(`no migration ending with ${suffix} in ${MIGRATIONS_DIR}`);
  }
  return file;
}

const MIGRATIONS_DIR = resolve(process.cwd(), 'supabase', 'migrations');

/**
 * A fresh database has none of what Supabase provides: the `auth` schema and the
 * default grants of `public`. This minimal stand-in (same names, same behavior
 * the migrations rely on) lets migrations that reference `auth.users` and
 * `auth.uid()` run in a disposable database (F01). The roles `anon`,
 * `authenticated` and `supabase_auth_admin` are cluster-wide and already exist.
 */
const SUPABASE_SHIM = `
  create schema if not exists auth;
  create table if not exists auth.users (
    id uuid primary key,
    email text
  );
  create or replace function auth.uid() returns uuid
  language sql stable as $$
    select nullif(
      coalesce(
        nullif(current_setting('request.jwt.claim.sub', true), ''),
        nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'
      ),
      ''
    )::uuid
  $$;
  grant usage on schema auth to anon, authenticated, supabase_auth_admin;
  grant execute on function auth.uid() to anon, authenticated;
  alter default privileges in schema public
    grant all on tables to anon, authenticated, service_role;
`;

/**
 * Creates `test_<random>` in the local Postgres and applies every migration of
 * supabase/migrations/ (S19). The caller must call `drop()` in a finally block.
 */
export async function createScratchDb(
  options: ScratchDbOptions = {},
): Promise<ScratchDb> {
  const name = `test_${randomBytes(6).toString('hex')}`;
  const admin = new pg.Client({ connectionString: databaseUrl('postgres') });
  await admin.connect();
  await admin.query(`create database ${name}`);

  const db = new pg.Client({ connectionString: databaseUrl(name) });
  let dropped = false;
  try {
    await db.connect();
    await db.query(SUPABASE_SHIM);
    const files = readdirSync(MIGRATIONS_DIR)
      .filter((file) => file.endsWith('.sql'))
      .filter((file) => options.exclude?.(file) !== true)
      .sort((a, b) => a.localeCompare(b));
    for (const file of files) {
      await db.query(readFileSync(join(MIGRATIONS_DIR, file), 'utf8'));
    }
  } catch (error) {
    await db.end().catch(() => undefined);
    await admin.query(`drop database if exists ${name} with (force)`);
    await admin.end();
    throw error;
  }

  const query: ScratchDb['query'] = (sql, params) => db.query(sql, params);

  const inRole = async <T>(
    role: string,
    claims: Record<string, unknown>,
    fn: (run: ScratchDb['query']) => Promise<T>,
  ): Promise<T> => {
    await db.query('begin');
    try {
      await db.query(`set local role ${role}`);
      await db.query(`select set_config('request.jwt.claims', $1, true)`, [
        JSON.stringify(claims),
      ]);
      return await fn(query);
    } finally {
      await db.query('rollback');
    }
  };

  return {
    name,
    query,
    asAuthenticated: (userId, fn) =>
      inRole('authenticated', { sub: userId, role: 'authenticated' }, fn),
    asAnon: (fn) => inRole('anon', { role: 'anon' }, fn),
    applyMigration: async (file) => {
      await db.query(readFileSync(join(MIGRATIONS_DIR, file), 'utf8'));
    },
    drop: async () => {
      if (dropped) return;
      dropped = true;
      await db.end().catch(() => undefined);
      await admin.query(`drop database if exists ${name} with (force)`);
      await admin.end();
    },
  };
}

/** Names of the `test_*` databases that exist right now in the local Postgres. */
export async function listScratchDatabases(): Promise<string[]> {
  const admin = new pg.Client({ connectionString: databaseUrl('postgres') });
  await admin.connect();
  try {
    const result = await admin.query<{ datname: string }>(
      `select datname from pg_database where datname like 'test\\_%'`,
    );
    return result.rows.map((row) => row.datname);
  } finally {
    await admin.end();
  }
}
