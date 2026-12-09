// npm run env:reset: recreates the LOCAL database of the current branch with its
// migrations and seed (S4). Only the project's local stack; never a remote project.
import {
  currentBranch,
  fail,
  info,
  readEnvFile,
  stackStatus,
  supabase,
  writeEnvFile,
  writeWorkdir,
} from './lib.mjs';

if (stackStatus() === null) {
  fail('a pilha Supabase local não está rodando: rode `npm run env:start`.');
}

const { values: env } = readEnvFile();
const ports = Object.fromEntries(env);
writeWorkdir({ ...ports, APP_PORT: env.get('APP_PORT') ?? '5173' });

const branch = currentBranch();
info(`Recriando o banco local para a branch ${branch} (migrações + seed)...`);
const reset = supabase(['db', 'reset'], { inherit: true });
if (reset.code !== 0)
  fail('não consegui recriar o banco local; veja a saída acima.');

env.set('SAVEPOINT_DB_BRANCH', branch);
writeEnvFile(env);
info(`Banco recriado para a branch ${branch}.`);
