// npm run env:status: branch of the database, ports, and whether the stack and the
// app are up (S4).
import {
  STACK_PORTS,
  currentBranch,
  healthStatus,
  processAlive,
  readEnvFile,
  readPid,
  stackStatus,
} from './lib.mjs';

const { values: env } = readEnvFile();
const branch = currentBranch();
const dbBranch = env.get('SAVEPOINT_DB_BRANCH') ?? '(nenhuma)';
const appUrl =
  env.get('APP_URL') ?? `http://127.0.0.1:${env.get('APP_PORT') ?? '5173'}`;

const stack = stackStatus();
const pid = readPid();
const appAlive = pid !== null && processAlive(pid);
const health = appAlive ? await healthStatus(appUrl) : null;

console.log(`Branch atual:        ${branch}`);
console.log(
  `Banco da branch:     ${dbBranch}${dbBranch === branch ? '' : '  (diferente: o próximo env:start recria o banco)'}`,
);
console.log(
  `App:                 ${appUrl}  ${appAlive ? `no ar (pid ${pid}, saúde ${health ?? 'sem resposta'})` : 'parado'}`,
);
console.log(
  `Pilha Supabase:      ${stack === null ? 'parada' : `no ar (${stack.API_URL})`}`,
);
for (const { key, port, label } of STACK_PORTS) {
  console.log(`  Porta ${label.padEnd(16)} ${env.get(key) ?? String(port)}`);
}
