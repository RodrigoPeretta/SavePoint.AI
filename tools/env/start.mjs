// npm run env:start: local Supabase stack of the current branch + the app in the
// background, then waits for the health URL and prints the app URL (S1-S5).
import { spawn } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import {
  APP_DEFAULT_PORT,
  LOG_FILE,
  PID_FILE,
  ROOT,
  STACK_PORTS,
  currentBranch,
  dockerRunning,
  fail,
  freePort,
  healthStatus,
  info,
  processAlive,
  readEnvFile,
  readPid,
  run,
  sleep,
  stackStatus,
  stopApp,
  supabase,
  validBranchValue,
  writeEnvFile,
  writeWorkdir,
} from './lib.mjs';

const HEALTH_TIMEOUT_MS = 120_000;

// 1. Docker first: without it nothing is written or started (S5).
if (!dockerRunning()) {
  fail(
    'o Docker precisa estar rodando para subir o Supabase local. Abra o Docker Desktop, espere ele ficar pronto e rode `npm run env:start` de novo.',
  );
}

// 2. Git hooks (S5, TD-10): a clone where `prepare` did not run commits without gates.
const hooksPath = run('git', ['config', 'core.hooksPath']).stdout.trim();
if (hooksPath !== '.husky/_') {
  const husky = run(process.execPath, [
    join(ROOT, 'node_modules', 'husky', 'bin.js'),
  ]);
  if (husky.code !== 0)
    fail(`não consegui ativar os git hooks: ${husky.stderr.trim()}`);
  info('Git hooks ativados (core.hooksPath = .husky/_).');
}

// 3. Playwright Chromium (S5, TD-08).
const { chromium } = await import('@playwright/test');
if (!existsSync(chromium.executablePath())) {
  info('Instalando o Chromium do Playwright (só na primeira vez)...');
  const install = run('npx', ['playwright', 'install', 'chromium'], {
    shell: true,
    stdio: ['ignore', 'inherit', 'inherit'],
  });
  if (install.code !== 0)
    fail('não consegui instalar o Chromium do Playwright.');
}

// Invalid lines are dropped from the file right away (S3), before any Supabase CLI
// call: with a workdir at the root the CLI parses .env.local and aborts on them.
const { values: env, dropped } = readEnvFile();
if (dropped > 0) {
  writeEnvFile(env);
  info(`${dropped} linha(s) inválida(s) do .env.local descartada(s).`);
}
const branch = currentBranch();

// 4. Ports: a running stack keeps its ports; otherwise defaults, or the next free one (S2).
let status = stackStatus();
const ports = {};
const taken = new Set();
for (const { key, port: preferred, label } of STACK_PORTS) {
  const recorded = Number(env.get(key));
  if (status !== null && Number.isInteger(recorded) && recorded > 0) {
    ports[key] = recorded;
  } else if (status !== null) {
    ports[key] = preferred;
  } else {
    ports[key] = await freePort(preferred, taken);
    if (ports[key] !== preferred) {
      info(
        `Porta ${preferred} (${label}) ocupada: usando a porta ${ports[key]}.`,
      );
    }
  }
  taken.add(ports[key]);
}

// App port: reuse the running app, else 5173 or the next free one.
const pid = readPid();
const recordedAppPort = Number(env.get('APP_PORT'));
let appPort;
let appRunning = false;
if (pid !== null && processAlive(pid) && Number.isInteger(recordedAppPort)) {
  appPort = recordedAppPort;
  appRunning = true;
} else {
  stopApp();
  appPort = await freePort(APP_DEFAULT_PORT, taken);
  if (appPort !== APP_DEFAULT_PORT) {
    info(`Porta ${APP_DEFAULT_PORT} (app) ocupada: usando a porta ${appPort}.`);
  }
}
ports.APP_PORT = appPort;

// 5. Generated Supabase config (.local/supabase) and the stack.
writeWorkdir(ports);
if (status === null) {
  info('Subindo a pilha Supabase local (savepoint)...');
  const started = supabase(['start'], { inherit: true });
  if (started.code !== 0)
    fail('o Supabase local não subiu; veja a saída acima.');
  status = stackStatus();
  if (status === null)
    fail('o Supabase local subiu mas não respondeu ao status.');
}

// 6. Database per branch (S3): recreate on a new, missing or invalid branch value.
const recordedBranch = env.get('SAVEPOINT_DB_BRANCH');
if (!validBranchValue(recordedBranch) || recordedBranch !== branch) {
  info(`Recriando o banco local para a branch ${branch} (migrações + seed)...`);
  const reset = supabase(['db', 'reset'], { inherit: true });
  if (reset.code !== 0)
    fail('não consegui recriar o banco local; veja a saída acima.');
  info(`Banco recriado para a branch ${branch}.`);
} else {
  const up = supabase(['migration', 'up'], { inherit: true });
  if (up.code !== 0)
    fail('não consegui aplicar as migrações pendentes; veja a saída acima.');
}

// 7. .env.local (S1, S2, S8).
const apiUrl = status.API_URL;
const appUrl = `http://127.0.0.1:${appPort}`;
env.set('APP_PORT', String(appPort));
env.set('APP_URL', appUrl);
env.set('SUPABASE_URL', apiUrl);
env.set('SUPABASE_ANON_KEY', status.ANON_KEY);
env.set('VITE_SUPABASE_URL', apiUrl);
env.set('VITE_SUPABASE_ANON_KEY', status.ANON_KEY);
// E-mail and password form on the entry screen: local only (F01 S10, login-acesso/TD-02).
env.set('VITE_LOCAL_PASSWORD_LOGIN', 'true');
for (const { key } of STACK_PORTS) env.set(key, String(ports[key]));
env.set('LOCAL_ADMIN_KEY', status.SERVICE_ROLE_KEY);
env.set('SAVEPOINT_DB_BRANCH', branch);
writeEnvFile(env);

// 8. The app (Vite + local /api) in the background, log and pid in .local/.
// A running app is reused: Vite reloads .env.local by itself.
if (!appRunning) {
  mkdirSync(dirname(LOG_FILE), { recursive: true });
  const log = openSync(LOG_FILE, 'a');
  const child = spawn(
    process.execPath,
    [
      join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js'),
      '--port',
      String(appPort),
      '--strictPort',
    ],
    {
      cwd: ROOT,
      detached: true,
      stdio: ['ignore', log, log],
      windowsHide: true,
    },
  );
  child.unref();
  writeFileSync(PID_FILE, String(child.pid));
  info(
    `App iniciado em segundo plano (pid ${child.pid}, log em .local/logs/app.log).`,
  );
}

// 9. Wait for health.
const deadline = Date.now() + HEALTH_TIMEOUT_MS;
let health = null;
while (Date.now() < deadline) {
  health = await healthStatus(appUrl);
  if (health === 200) break;
  await sleep(1_000);
}
if (health !== 200) {
  const tail = existsSync(LOG_FILE)
    ? readFileSync(LOG_FILE, 'utf8').split('\n').slice(-20).join('\n')
    : '';
  stopApp();
  fail(
    `a saúde ${appUrl}/api/health não respondeu 200 (última resposta: ${health ?? 'nenhuma'}).\n${tail}`,
  );
}

info(`Supabase: ${apiUrl} | banco da branch ${branch}`);
console.log(`App: ${appUrl}`);
