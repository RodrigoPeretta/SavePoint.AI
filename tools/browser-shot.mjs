// npm run browser:shot -- <path>: opens a page of the running app in Playwright's
// Chromium and saves a screenshot in .local/shots/ (S21, project-base/TD-08).
import { chromium } from '@playwright/test';
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, readEnvFile } from './env/lib.mjs';

/** Git Bash (MSYS) rewrites "/x" into "C:/Program Files/Git/x": convert it back. */
function appPath(arg) {
  if (arg === undefined) return '/';
  if (process.env.MSYSTEM === undefined || !/^[A-Za-z]:[\\/]/.test(arg))
    return arg;
  const result = spawnSync('cygpath', ['-u', arg], { encoding: 'utf8' });
  const converted = result.stdout.trim();
  return result.status === 0 && converted.startsWith('/') ? converted : arg;
}

const target = appPath(process.argv[2]);
const { values: env } = readEnvFile();
const appUrl =
  env.get('APP_URL') ?? `http://127.0.0.1:${env.get('APP_PORT') ?? '5173'}`;
const url = new URL(target, appUrl).toString();

const dir = join(ROOT, '.local', 'shots');
mkdirSync(dir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const slug =
  target.replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '') || 'home';
const file = join(dir, `${stamp}-${slug}.png`);

const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
  });
  const response = await page.goto(url, { waitUntil: 'networkidle' });
  if (response === null || !response.ok()) {
    throw new Error(`${url} respondeu ${response?.status() ?? 'sem resposta'}`);
  }
  await page.screenshot({ path: file, fullPage: true });
} finally {
  await browser.close();
}

console.log(file);
