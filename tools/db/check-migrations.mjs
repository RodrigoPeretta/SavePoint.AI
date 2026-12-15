// npm run db:check-migrations: refuses a migration that can lose data (drop,
// truncate, delete from, a column type change) unless the file carries the line
// `-- destructive-approved: <why>`, added by the owner. Runs in CI before the
// migrations reach the cloud database. It reads the whole file, not line by
// line: a statement split over lines or with a comment in the middle counts.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const DIR = 'supabase/migrations';
const MARKER = /^--[ \t]*destructive-approved:[ \t]*\S/m;
const RISKY = [
  /\bdrop\s+(table|column|schema|function|policy|view|type|index)\b/gi,
  /\btruncate\b/gi,
  /\bdelete\s+from\b/gi,
  /\balter\s+column\s+\S+\s+(set\s+data\s+)?type\b/gi,
];
// Texts first, so that a `--` inside one is not taken for a comment.
const TEXT_OR_COMMENT = /'(?:[^']|'')*'|--[^\n]*|\/\*[\s\S]*?\*\//g;

/** The SQL without comments; line breaks stay, so line numbers still match. */
function withoutComments(sql) {
  return sql.replace(TEXT_OR_COMMENT, (part) =>
    part.startsWith("'") ? part : ` ${part.replace(/[^\n]/g, '')}`,
  );
}

/** Statements of a migration that can lose data, as `<line>: <statement>`. */
function riskyStatements(sql) {
  const code = withoutComments(sql);
  return RISKY.flatMap((risky) =>
    [...code.matchAll(risky)].map((match) => {
      const line = code.slice(0, match.index).split('\n').length;
      return `${line}: ${match[0].replace(/\s+/g, ' ')}`;
    }),
  );
}

const blocked = readdirSync(DIR)
  .filter((name) => name.endsWith('.sql'))
  .flatMap((name) => {
    const sql = readFileSync(join(DIR, name), 'utf8');
    if (MARKER.test(sql)) return [];
    return riskyStatements(sql).map((found) => `${name}:${found}`);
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
