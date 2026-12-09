// npm run db:types: regenerates src/data/database.types.ts from the local database
// (run after every new migration).
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, fail, info, stackStatus, supabase } from './lib.mjs';

if (stackStatus() === null) {
  fail('a pilha Supabase local não está rodando: rode `npm run env:start`.');
}

const result = supabase(['gen', 'types', 'typescript', '--schema', 'public']);
if (result.code !== 0 || !result.stdout.includes('export type')) {
  fail(`não consegui gerar os tipos do banco.\n${result.stderr}`);
}

const target = join(ROOT, 'src', 'data', 'database.types.ts');
writeFileSync(
  target,
  result.stdout.slice(result.stdout.indexOf('export type')),
);
info('Tipos gerados em src/data/database.types.ts.');
