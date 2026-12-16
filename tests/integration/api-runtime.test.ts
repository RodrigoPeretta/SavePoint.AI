import { execFileSync } from 'node:child_process';
import {
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/**
 * Vercel compiles each file of the functions on its own, without a bundler, and
 * Node loads the result. Vite and Vitest accept imports that Node refuses (no
 * extension), so only this test sees a function that would crash once published.
 */
const ROOT = path.resolve(import.meta.dirname, '../..');
const OUT = path.join(ROOT, 'node_modules/.tmp/api-runtime');

function sources(folder: string): string[] {
  return readdirSync(path.join(ROOT, folder), { recursive: true })
    .map((file) => path.posix.join(folder, String(file).replaceAll('\\', '/')))
    .filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'));
}

const functions = readdirSync(path.join(ROOT, 'api')).filter(
  (file) => file.endsWith('.ts') && !file.endsWith('.test.ts'),
);

describe('funções /api como a Vercel as executa', () => {
  beforeAll(() => {
    rmSync(OUT, { recursive: true, force: true });
    for (const file of ['api', 'shared', 'src/domain'].flatMap(sources)) {
      const { outputText } = ts.transpileModule(
        readFileSync(path.join(ROOT, file), 'utf8'),
        {
          compilerOptions: {
            module: ts.ModuleKind.ESNext,
            target: ts.ScriptTarget.ES2024,
            verbatimModuleSyntax: true,
          },
        },
      );
      const target = path.join(OUT, file.replace(/\.ts$/, '.js'));
      mkdirSync(path.dirname(target), { recursive: true });
      writeFileSync(target, outputText);
    }
    writeFileSync(path.join(OUT, 'package.json'), '{ "type": "module" }');
  });

  afterAll(() => {
    rmSync(OUT, { recursive: true, force: true });
  });

  it('há funções para conferir', () => {
    expect(functions).toContain('health.ts');
  });

  it.each(functions)('%s carrega no Node e exporta GET', (file) => {
    const output = execFileSync(
      process.execPath,
      [
        '--input-type=module',
        '-e',
        `const m = await import('./api/${file.replace(/\.ts$/, '.js')}'); console.log(typeof m.GET);`,
      ],
      {
        cwd: OUT,
        encoding: 'utf8',
        stdio: 'pipe',
        env: {
          ...process.env,
          SUPABASE_URL: 'http://127.0.0.1:1',
          SUPABASE_ANON_KEY: 'test-key',
        },
      },
    );
    expect(output.trim()).toBe('function');
  });
});
