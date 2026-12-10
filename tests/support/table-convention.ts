/** Anything that can run SQL: a `pg.Client` or a `ScratchDb`. */
interface Queryable {
  query: (sql: string, params?: unknown[]) => Promise<{ rows: unknown[] }>;
}

export interface ConventionReport {
  /** Names of every table found in `public`. */
  tables: string[];
  /** One line per violation, each starting with the table name. */
  violations: string[];
}

interface TableRow {
  table_name: string;
  rls: boolean;
  anon_privilege: boolean;
  has_user_id: boolean;
  user_id_uuid: boolean;
  user_id_not_null: boolean;
  user_id_default_uid: boolean;
  user_id_fk_cascade: boolean;
}

interface PolicyRow {
  table_name: string;
  policy: string;
  roles: string[];
}

const TABLES_SQL = `
  select
    c.relname as table_name,
    c.relrowsecurity as rls,
    has_table_privilege(
      'anon', c.oid, 'select,insert,update,delete,truncate,references,trigger'
    ) as anon_privilege,
    a.attname is not null as has_user_id,
    coalesce(a.atttypid = 'uuid'::regtype, false) as user_id_uuid,
    coalesce(a.attnotnull, false) as user_id_not_null,
    coalesce(pg_get_expr(d.adbin, d.adrelid) ~ 'auth\\.uid\\(\\)', false)
      as user_id_default_uid,
    exists (
      select 1 from pg_constraint k
      where k.conrelid = c.oid
        and k.contype = 'f'
        and k.confrelid = 'auth.users'::regclass
        and k.confdeltype = 'c'
        and a.attnum is not null
        and k.conkey = array[a.attnum]
    ) as user_id_fk_cascade
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  left join pg_attribute a
    on a.attrelid = c.oid and a.attname = 'user_id' and not a.attisdropped
  left join pg_attrdef d on d.adrelid = c.oid and d.adnum = a.attnum
  where n.nspname = 'public' and c.relkind in ('r', 'p')
  order by c.relname
`;

const POLICIES_SQL = `
  select tablename as table_name, policyname as policy, roles::text[] as roles
  from pg_policies
  where schemaname = 'public'
`;

/**
 * Structural check of login-acesso/TD-01 on every table of `public` (F01 S6):
 * RLS on; `user_id uuid not null default auth.uid()` with FK to `auth.users` on
 * delete cascade; policies only `to authenticated`; no table privilege for `anon`.
 */
export async function checkTableConvention(
  db: Queryable,
): Promise<ConventionReport> {
  const tables = (await db.query(TABLES_SQL)).rows as TableRow[];
  const policies = (await db.query(POLICIES_SQL)).rows as PolicyRow[];
  const violations: string[] = [];

  for (const table of tables) {
    const name = table.table_name;
    if (!table.rls) violations.push(`${name}: RLS is off`);
    if (!table.has_user_id) {
      violations.push(`${name}: no user_id column`);
    } else {
      if (!table.user_id_uuid) violations.push(`${name}: user_id is not uuid`);
      if (!table.user_id_not_null)
        violations.push(`${name}: user_id is nullable`);
      if (!table.user_id_default_uid) {
        violations.push(`${name}: user_id has no default auth.uid()`);
      }
      if (!table.user_id_fk_cascade) {
        violations.push(
          `${name}: user_id has no FK to auth.users on delete cascade`,
        );
      }
    }
    if (table.anon_privilege)
      violations.push(`${name}: anon has table privileges`);
    for (const policy of policies.filter((p) => p.table_name === name)) {
      const onlyAuthenticated =
        policy.roles.length === 1 && policy.roles[0] === 'authenticated';
      if (!onlyAuthenticated) {
        violations.push(
          `${name}: policy "${policy.policy}" is not only to authenticated`,
        );
      }
    }
  }

  return { tables: tables.map((t) => t.table_name), violations };
}
