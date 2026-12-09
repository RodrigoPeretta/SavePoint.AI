import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Static checks of the repository (no Docker needed). Run from the project root.
const root = process.cwd();

function read(path: string): string {
  return readFileSync(join(root, path), 'utf8');
}

function readJson<T>(path: string): T {
  return JSON.parse(read(path)) as T;
}

function listFiles(dir: string): string[] {
  return readdirSync(join(root, dir), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name));
}

interface PackageJson {
  scripts?: Record<string, string>;
  engines?: Record<string, string>;
}

const packageJson = (): PackageJson => readJson<PackageJson>('package.json');

const GUIDELINE = '.claude/skills/project-guideline/SKILL.md';

describe('CLI-REPO-01: arquivos de referência da guideline existem', () => {
  it('todo arquivo citado com (F00) na coluna "Copiar de" existe', () => {
    const referenced = read(GUIDELINE)
      .split('\n')
      .filter((line) => line.startsWith('|') && line.includes('(F00)'))
      .flatMap((line) => line.split('|')[3] ?? '')
      .flatMap((cell) =>
        [...cell.matchAll(/`([^`]+)`/g)].map((m) => m[1] ?? ''),
      )
      .filter((path) => path.includes('/'));

    expect(referenced.length).toBeGreaterThanOrEqual(14);
    const missing = referenced.filter((path) => {
      if (path.includes('<ts>')) {
        const [dir, pattern] = path.split('<ts>_');
        return !readdirSync(join(root, dir ?? '')).some((file) =>
          file.endsWith(`_${pattern ?? ''}`),
        );
      }
      return !existsSync(join(root, path));
    });
    expect(missing).toEqual([]);
  });

  it('os arquivos prometidos pelo contrato existem', () => {
    const expected = [
      'src/pages/home/HomePage.tsx',
      'src/ui/Button.tsx',
      'src/data/health.ts',
      'src/data/api-client.ts',
      'src/data/supabase.ts',
      'api/health.ts',
      'api/keepalive.ts',
      'api/_lib/http.ts',
      'src/ui/Button.test.tsx',
      'api/health.test.ts',
      'tests/integration/health.test.ts',
      'tests/integration/rls-harness.test.ts',
      'tests/e2e/home.spec.ts',
      'tests/factories/user.ts',
    ];

    expect(expected.filter((path) => !existsSync(join(root, path)))).toEqual(
      [],
    );
    expect(
      readdirSync(join(root, 'supabase/migrations')).some((f) =>
        f.endsWith('_health.sql'),
      ),
    ).toBe(true);
  });
});

describe('CLI-REPO-02: stack/ bate com o construído e o instalado', () => {
  it('os arquivos da guideline em stack/ são idênticos aos instalados', () => {
    const source = 'stack/skills/project-guideline';
    const installed = '.claude/skills/project-guideline';
    const files = listFiles(source).map((file) =>
      file.slice(join(root, source).length + 1),
    );

    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      expect(read(join(installed, file)), file).toBe(read(join(source, file)));
    }
  });

  it('toda permissão (allow e deny) de stack/permissions.json está no settings.json', () => {
    const wanted = readJson<{ allow: string[]; deny: string[] }>(
      'stack/permissions.json',
    );
    const settings = readJson<{
      permissions: { allow: string[]; deny: string[] };
    }>('.claude/settings.json');

    expect(
      wanted.allow.filter((p) => !settings.permissions.allow.includes(p)),
    ).toEqual([]);
    expect(
      wanted.deny.filter((p) => !settings.permissions.deny.includes(p)),
    ).toEqual([]);
  });

  it('toda pasta ou arquivo do projeto citado na guideline existe (sem modelos <...>)', () => {
    const cited = [...read(GUIDELINE).matchAll(/`([^`\s]+)`/g)]
      .map((m) => m[1] ?? '')
      .filter(
        (path) =>
          /^(src|api|shared|tests|supabase|tools)(\/|$)/.test(path) &&
          !path.includes('<'),
      );

    expect(cited).toEqual(
      expect.arrayContaining(['src/domain', 'shared/', 'tests/fixtures/']),
    );
    expect(cited.filter((path) => !existsSync(join(root, path)))).toEqual([]);
  });

  it('todo script npm citado na guideline existe no package.json', () => {
    const scripts = Object.keys(packageJson().scripts ?? {});
    const cited = [
      ...read(GUIDELINE).matchAll(/npm run ([a-z][a-z0-9:-]*)/g),
    ].map((m) => m[1] ?? '');

    expect(cited.length).toBeGreaterThan(0);
    expect(cited.filter((name) => !scripts.includes(name))).toEqual([]);
  });
});

describe('CLI-REPO-03: AGENTS.md preenchido', () => {
  const sections = ['Environment', 'Quality gates', 'Code', 'Tests'];

  function section(title: string): string {
    const text = read('AGENTS.md');
    const start = text.indexOf(`## ${title}`);
    expect(start, `seção ${title}`).toBeGreaterThanOrEqual(0);
    const next = text.indexOf('\n## ', start + 1);
    return text.slice(start, next === -1 ? undefined : next);
  }

  it('as seções de stack não têm [STACK] nem marcadores <...>', () => {
    for (const title of sections) {
      const body = section(title);
      expect(body, title).not.toContain('[STACK]');
      expect(body, title).not.toMatch(/`<[^`>]+>`/);
    }
  });

  it('os comandos npm citados existem em package.json', () => {
    const scripts = Object.keys(packageJson().scripts ?? {});
    const body = sections.map(section).join('\n');
    const cited = [...body.matchAll(/npm run ([a-z][a-z0-9:-]*)/g)].map(
      (m) => m[1] ?? '',
    );

    expect(cited.length).toBeGreaterThan(0);
    expect(cited.filter((name) => !scripts.includes(name))).toEqual([]);
  });

  it('## Gotchas tem os itens da proposta', () => {
    const body = section('Gotchas').toLowerCase();

    expect(body).toMatch(/letra do drive|drive letter/);
    expect(body).toContain('lf');
    expect(body).toContain('env:start');
    expect(body).toMatch(/hooks/);
  });
});

describe('CLI-REPO-04: workflow de CI', () => {
  it('dispara em push para develop e main e em pull_request, e prepara o ambiente antes do check', () => {
    const workflow = read('.github/workflows/check.yml');

    expect(workflow).toMatch(/push:[\s\S]*branches:[\s\S]*develop/);
    expect(workflow).toMatch(/push:[\s\S]*branches:[\s\S]*main/);
    expect(workflow).toContain('pull_request');
    const install = workflow.indexOf('npm ci');
    const supabase = workflow.search(/supabase(@[^\s]+)?\s+start/);
    const chromium = workflow.search(/playwright install[^\n]*chromium/);
    const check = workflow.indexOf('node .claude/check.mjs --ci');
    expect(install).toBeGreaterThanOrEqual(0);
    expect(supabase).toBeGreaterThan(install);
    expect(chromium).toBeGreaterThanOrEqual(0);
    expect(check).toBeGreaterThan(Math.max(supabase, chromium));
  });
});

describe('CLI-REPO-05: arquivos versionados e de deploy', () => {
  it('.gitignore ignora .env.local e .local/, e .env.example existe sem segredos', () => {
    const ignore = read('.gitignore').split(/\r?\n/);

    expect(ignore).toContain('.env.local');
    expect(ignore.some((line) => /^\/?\.local\/?$/.test(line))).toBe(true);
    expect(ignore).toContain('node_modules');
    const example = read('.env.example');
    expect(example).not.toMatch(/LOCAL_ADMIN_KEY\s*=\s*\S/);
    expect(example).toMatch(/SAVEPOINT_DB_BRANCH|SUPABASE_URL/);
  });

  it('vercel.json tem cron diário para /api/keepalive e rewrite da SPA sem capturar /api', () => {
    const vercel = readJson<{
      crons?: { path: string; schedule: string }[];
      rewrites?: { source: string; destination: string }[];
    }>('vercel.json');

    const cron = vercel.crons?.find((c) => c.path === '/api/keepalive');
    expect(cron).toBeDefined();
    expect(cron?.schedule.split(' ')).toHaveLength(5);
    expect(cron?.schedule.split(' ').slice(2)).toEqual(['*', '*', '*']);
    const spa = vercel.rewrites?.find((r) => r.destination === '/index.html');
    expect(spa).toBeDefined();
    expect(new RegExp(`^${spa?.source ?? ''}$`).test('/api/health')).toBe(
      false,
    );
    expect(new RegExp(`^${spa?.source ?? ''}$`).test('/jogos/abc')).toBe(true);
  });

  it('vercel.json manda headers de segurança em todas as rotas (R-SEC-01)', () => {
    const vercel = readJson<{
      headers?: {
        source: string;
        headers: { key: string; value: string }[];
      }[];
    }>('vercel.json');

    const all = vercel.headers?.find((h) => h.source === '/(.*)');
    expect(all).toBeDefined();
    const byKey = new Map(
      (all?.headers ?? []).map((h) => [h.key.toLowerCase(), h.value]),
    );
    expect(byKey.get('x-content-type-options')).toBe('nosniff');
    expect(byKey.get('referrer-policy')).toBe(
      'strict-origin-when-cross-origin',
    );
    expect(byKey.get('x-frame-options')).toBe('DENY');
    const csp = byKey.get('content-security-policy') ?? '';
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toMatch(/connect-src [^;]*https:\/\/\*\.supabase\.co/);
  });
});

describe('CLI-REPO-06: página inicial só com componentes base', () => {
  it('HomePage importa de @/ui/* e não tem style nem classes Tailwind de cor, fonte, espaço ou raio', () => {
    const page = read('src/pages/home/HomePage.tsx');

    expect(page).toMatch(/from '@\/ui\/[A-Za-z]+'/);
    expect(page).not.toMatch(/\bstyle=/);
    expect(page).not.toMatch(
      /className=[^>]*\b(?:bg|text|border|font|p[xytblr]?|m[xytblr]?|gap|space-[xy]|rounded|shadow)-/,
    );
  });

  it('existem Button, TextField, PageShell, Message, Card, Badge em src/ui com export nomeado', () => {
    for (const name of [
      'Button',
      'TextField',
      'PageShell',
      'Message',
      'Card',
      'Badge',
    ]) {
      const source = read(`src/ui/${name}.tsx`);
      expect(source, name).toMatch(
        new RegExp(`export (?:function|const) ${name}\\b`),
      );
      expect(source, name).not.toMatch(/export default/);
    }
  });
});

describe('CLI-REPO-07: tokens e paleta padrão desligada', () => {
  it('theme.css desliga a paleta padrão e define os tokens', () => {
    const theme = read('src/ui/theme.css');

    expect(theme).toContain('@theme');
    expect(theme).toMatch(/--color-\*:\s*initial/);
    for (const platform of ['switch', 'switch2', 'ps5', 'pc', '3ds']) {
      expect(theme, platform).toMatch(
        new RegExp(`--color-(?:platform-)?${platform}\\s*:`),
      );
    }
    expect(theme).toMatch(/--color-(?:success|sucesso)\s*:/);
    expect(theme).toMatch(/--color-(?:warning|alerta)\s*:/);
    expect(theme).toMatch(/--color-(?:error|erro|danger)\s*:/);
    expect(theme).toMatch(/--font-/);
    expect(theme).toMatch(/--spacing/);
    expect(theme).toMatch(/--radius-/);
    expect(theme).toMatch(/--shadow-/);
  });
});

describe('CLI-REPO-08: check do kit', () => {
  it('.claude/check.json existe e roda npm run check', () => {
    expect(existsSync(join(root, '.claude/check.json'))).toBe(true);
    expect(read('.claude/check.json')).toContain('npm run check');
  });
});

describe('CLI-HOOK-03: hooks ativos após instalar', () => {
  it('prepare instala o husky e os dois hooks rodam os comandos do kit', () => {
    expect(packageJson().scripts?.prepare).toContain('husky');
    expect(read('.husky/pre-commit')).toContain('npm run check:commit');
    expect(read('.husky/commit-msg')).toContain(
      'node .claude/hooks/commit-msg.js',
    );
  });
});

describe('CLI-GATE-01/02/03: conteúdo dos gates e scripts de ambiente', () => {
  it('check:commit roda tsc, dependency-cruiser, ESLint e Prettier', () => {
    const script = packageJson().scripts?.['check:commit'] ?? '';

    expect(script).toMatch(/tsc/);
    expect(script).toMatch(/depcruise|dependency-cruiser/);
    expect(script).toMatch(/eslint/);
    expect(script).toMatch(/prettier/);
    expect(script).toMatch(/max-warnings[ =]0/);
  });

  it('check:fast acrescenta knip e typecheck dos testes; check acrescenta testes e build', () => {
    const scripts = packageJson().scripts ?? {};

    expect(scripts['check:fast']).toBeDefined();
    expect(scripts['check:fast']).toMatch(/knip/);
    expect(scripts.check).toMatch(/check:fast/);
    expect(scripts.check).toMatch(/test:unit/);
    expect(scripts.check).toMatch(/test:integration/);
    expect(scripts.check).toMatch(/test:e2e/);
    expect(scripts.check).toMatch(/build/);
  });

  it('existem os scripts de ambiente, navegador e tipos, e o Node 24 está fixado', () => {
    const pkg = packageJson();
    for (const name of [
      'env:start',
      'env:stop',
      'env:reset',
      'env:status',
      'browser:shot',
      'db:types',
      'build',
    ]) {
      expect(pkg.scripts?.[name], name).toBeDefined();
    }
    expect(pkg.engines?.node).toBe('>=24 <25');
    expect(read('.nvmrc').trim()).toMatch(/^24/);
    expect(read('.npmrc')).toMatch(/engine-strict\s*=\s*true/);
  });
});

describe('CLI-ENV-11: login por senha só local', () => {
  it('supabase/config.toml usa project_id savepoint e marca o login por e-mail e senha como local', () => {
    const config = read('supabase/config.toml');

    expect(config).toMatch(/project_id\s*=\s*"savepoint"/);
    expect(config).toMatch(/\[auth\.email\]/);
    expect(config).toMatch(/enable_signup\s*=\s*true/);
    expect(config.toLowerCase()).toMatch(/local/);
  });

  it('o seed cria o usuário de teste', () => {
    const seed = read('supabase/seed.sql');

    expect(seed).toContain('dev@savepoint.local');
  });
});
