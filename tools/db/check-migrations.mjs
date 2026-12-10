// npm run db:check-migrations: refuses a migration that can lose data (drop,
// truncate, delete from, a column type change) unless the file carries the line
// `-- destructive-approved: <why>`, added by the owner. Runs in CI before the
// migrations reach the cloud database.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const DIR = 'supabase/migrations';
const MARKER = /^--\s*destructive-approved:\s*\S/m;
const RISKY = [
  /\bdrop\s+(table|column|schema|function|policy|view|type|index)\b/i,
  /\btruncate\b/i,
  /\bdelete\s+from\b/i,
  /\balter\s+column\s+\S+\s+(set\s+data\s+)?type\b/i,
];

/** Statements of a migration that can lose data, without comments. */
export function riskyLines(sql) {
  return sql
    .split(/\r?\n/)
    .map((line) => line.replace(/--.*$/, ''))
    .filter((line) => RISKY.some((re) => re.test(line)))
    .map((line) => line.trim());
}

const blocked = readdirSync(DIR)
  .filter((name) => name.endsWith('.sql'))
  .flatMap((name) => {
    const sql = readFileSync(join(DIR, name), 'utf8');
    if (MARKER.test(sql)) return [];
    return riskyLines(sql).map((line) => `${name}: ${line}`);
  });

if (blocked.length > 0) {
  console.error('Migração que pode apagar dados, sem aprovação do dono:');
  for (const line of blocked) console.error(`  ${line}`);
  console.error(
    'Se for intencional, o dono acrescenta ao arquivo a linha "-- destructive-approved: <motivo>".',
  );
  process.exit(1);
}
console.log('Migrações ok: nenhuma operação que apague dados sem aprovação.');
