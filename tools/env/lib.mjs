// Shared helpers of the local environment scripts (project-base/TD-13).
// Messages for people are in pt-BR; code and comments in English.
import { spawnSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createConnection, createServer } from 'node:net';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
);
export const LOCAL_DIR = join(ROOT, '.local');
export const WORKDIR = join(LOCAL_DIR, 'supabase');
export const ENV_FILE = join(ROOT, '.env.local');
export const PID_FILE = join(LOCAL_DIR, 'app.pid');
export const LOG_FILE = join(LOCAL_DIR, 'logs', 'app.log');

const SUPABASE_CLI = join(
  ROOT,
  'node_modules',
  'supabase',
  'dist',
  'supabase.js',
);

/** Default ports and the config.toml section that holds each one (S2). */
export const STACK_PORTS = [
  {
    key: 'SUPABASE_API_PORT',
    section: 'api',
    port: 54321,
    label: 'API do Supabase',
  },
  { key: 'SUPABASE_DB_PORT', section: 'db', port: 54322, label: 'Postgres' },
  {
    key: 'SUPABASE_STUDIO_PORT',
    section: 'studio',
    port: 54323,
    label: 'Studio',
  },
  {
    key: 'SUPABASE_MAIL_PORT',
    section: 'local_smtp',
    port: 54324,
    label: 'e-mails locais',
  },
];
export const APP_DEFAULT_PORT = 5173;

export function info(message) {
  console.log(`[env] ${message}`);
}

export function fail(message) {
  console.error(`[env] ERRO: ${message}`);
  process.exit(1);
}

/** Runs a command without a shell; returns { code, stdout, stderr }. */
export function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: ROOT,
    encoding: 'utf8',
    windowsHide: true,
    maxBuffer: 64 * 1024 * 1024,
    ...options,
  });
  return {
    code: result.status ?? 1,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
    error: result.error,
  };
}

/**
 * Supabase CLI on the generated workdir (.local/supabase), run from inside it.
 * The CLI loads `.env.local` from its working directory and treats `SUPABASE_*`
 * variables as config overrides (SUPABASE_DB_PORT -> db.port...): run from the root,
 * the ports recorded in the root `.env.local` would win over the generated config
 * (stale ports collide), and an invalid line there would abort it.
 */
export function supabase(args, { inherit = false } = {}) {
  mkdirSync(WORKDIR, { recursive: true });
  return run(process.execPath, [SUPABASE_CLI, ...args, '--workdir', WORKDIR], {
    cwd: WORKDIR,
    stdio: inherit ? ['ignore', 'inherit', 'inherit'] : 'pipe',
  });
}

/** Status of the project stack, or null when it is not running. */
export function stackStatus() {
  // Before the first env:start the generated workdir does not exist: ask with the
  // versioned config (same project_id), e.g. a stack started by `npx supabase start` in CI.
  const workdir = existsSync(join(WORKDIR, 'supabase', 'config.toml'))
    ? WORKDIR
    : ROOT;
  const result = run(
    process.execPath,
    [SUPABASE_CLI, 'status', '-o', 'json', '--workdir', workdir],
    { cwd: workdir },
  );
  if (result.code !== 0) return null;
  const start = result.stdout.indexOf('{');
  if (start === -1) return null;
  try {
    const status = JSON.parse(result.stdout.slice(start));
    return typeof status.API_URL === 'string' ? status : null;
  } catch {
    return null;
  }
}

export function dockerRunning() {
  const result = run('docker', ['info', '--format', '{{.ServerVersion}}'], {
    timeout: 30_000,
  });
  return result.code === 0 && result.stdout.trim() !== '';
}

export function currentBranch() {
  const branch = run('git', [
    'rev-parse',
    '--abbrev-ref',
    'HEAD',
  ]).stdout.trim();
  if (branch !== '' && branch !== 'HEAD') return branch;
  const sha = run('git', ['rev-parse', '--short', 'HEAD']).stdout.trim();
  return `detached-${sha || 'unknown'}`;
}

const BRANCH_VALUE = /^[\w./-]+$/;
export function validBranchValue(value) {
  return typeof value === 'string' && BRANCH_VALUE.test(value);
}

// ------------------------------------------------------------------ .env.local

const LINE = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/;

/** Reads .env.local keeping only valid KEY=VALUE lines (invalid lines are dropped, S3). */
export function readEnvFile() {
  const values = new Map();
  let dropped = 0;
  if (!existsSync(ENV_FILE)) return { values, dropped };
  for (const raw of readFileSync(ENV_FILE, 'utf8').split(/\r?\n/)) {
    if (raw.trim() === '' || raw.trimStart().startsWith('#')) continue;
    const match = LINE.exec(raw);
    if (match === null) {
      dropped += 1;
      continue;
    }
    values.set(match[1], match[2].replace(/^(['"])(.*)\1$/, '$2'));
  }
  return { values, dropped };
}

const MANAGED_ORDER = [
  'APP_PORT',
  'APP_URL',
  'SUPABASE_URL',
  'SUPABASE_ANON_KEY',
  'VITE_SUPABASE_URL',
  'VITE_SUPABASE_ANON_KEY',
  'SUPABASE_API_PORT',
  'SUPABASE_DB_PORT',
  'SUPABASE_STUDIO_PORT',
  'SUPABASE_MAIL_PORT',
  'LOCAL_ADMIN_KEY',
  'SAVEPOINT_DB_BRANCH',
];

/** Writes .env.local: managed keys first, then any other valid key the person added. */
export function writeEnvFile(values) {
  const lines = [
    '# Generated by `npm run env:start` (not versioned). Defaults: .env.example.',
    '# LOCAL_ADMIN_KEY is the admin key of the LOCAL stack: read only by tests/support/.',
  ];
  for (const key of MANAGED_ORDER) {
    if (values.has(key)) lines.push(`${key}=${values.get(key)}`);
  }
  for (const [key, value] of values) {
    if (!MANAGED_ORDER.includes(key)) lines.push(`${key}=${value}`);
  }
  writeFileSync(ENV_FILE, `${lines.join('\n')}\n`);
}

// ------------------------------------------------------------------ ports

function canConnect(port) {
  return new Promise((done) => {
    const socket = createConnection({ host: '127.0.0.1', port });
    socket.setTimeout(500);
    socket.once('connect', () => {
      socket.destroy();
      done(true);
    });
    socket.once('timeout', () => {
      socket.destroy();
      done(false);
    });
    socket.once('error', () => done(false));
  });
}

function canListen(port) {
  return new Promise((done) => {
    const server = createServer();
    server.once('error', () => done(false));
    server.listen({ host: '127.0.0.1', port, exclusive: true }, () => {
      server.close(() => done(true));
    });
  });
}

export async function portFree(port) {
  return !(await canConnect(port)) && (await canListen(port));
}

/** First free port from `preferred` up, skipping the ones in `taken`. */
export async function freePort(preferred, taken = new Set()) {
  for (let port = preferred; port < preferred + 200; port += 1) {
    if (!taken.has(port) && (await portFree(port))) return port;
  }
  throw new Error(`nenhuma porta livre a partir de ${preferred}`);
}

// ------------------------------------------------------------------ workdir

/**
 * Copies supabase/ to .local/supabase/supabase/ with the chosen ports (S2): the
 * versioned config keeps the defaults; the CLI runs on the generated copy.
 */
export function writeWorkdir(ports) {
  const target = join(WORKDIR, 'supabase');
  mkdirSync(target, { recursive: true });
  rmSync(join(target, 'migrations'), { recursive: true, force: true });
  cpSync(join(ROOT, 'supabase', 'migrations'), join(target, 'migrations'), {
    recursive: true,
  });
  cpSync(join(ROOT, 'supabase', 'seed.sql'), join(target, 'seed.sql'));

  const bySection = new Map(STACK_PORTS.map((p) => [p.section, ports[p.key]]));
  let section = '';
  const config = readFileSync(join(ROOT, 'supabase', 'config.toml'), 'utf8')
    .split(/\r?\n/)
    .map((line) => {
      const header = /^\s*\[([^\]]+)\]\s*$/.exec(line);
      if (header !== null) section = header[1];
      if (bySection.has(section) && /^\s*port\s*=/.test(line)) {
        return `port = ${bySection.get(section)}`;
      }
      if (section === 'auth') {
        return line.replaceAll(':5173', `:${ports.APP_PORT}`);
      }
      return line;
    })
    .join('\n');
  writeFileSync(
    join(target, 'config.toml'),
    `# Generated by \`npm run env:start\` from supabase/config.toml. Do not edit.\n${config}`,
  );
}

// ------------------------------------------------------------------ app process

export function readPid() {
  if (!existsSync(PID_FILE)) return null;
  const pid = Number(readFileSync(PID_FILE, 'utf8').trim());
  return Number.isInteger(pid) && pid > 0 ? pid : null;
}

export function processAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === 'EPERM';
  }
}

/** Stops the app process tree started by env:start and removes the pid file. */
export function stopApp() {
  const pid = readPid();
  if (pid !== null && processAlive(pid)) {
    if (process.platform === 'win32') {
      run('taskkill', ['/PID', String(pid), '/T', '/F']);
    } else {
      try {
        process.kill(-pid, 'SIGTERM');
      } catch {
        process.kill(pid, 'SIGTERM');
      }
    }
  }
  rmSync(PID_FILE, { force: true });
  return pid;
}

export async function healthStatus(appUrl) {
  try {
    const response = await fetch(`${appUrl}/api/health`, {
      signal: AbortSignal.timeout(3_000),
    });
    return response.status;
  } catch {
    return null;
  }
}

export function sleep(ms) {
  return new Promise((done) => setTimeout(done, ms));
}
