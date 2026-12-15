import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

// The guard reads supabase/migrations of the folder it runs in (no Docker needed).
const script = join(process.cwd(), 'tools/db/check-migrations.mjs');
let dir = '';

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'savepoint-migrations-'));
  mkdirSync(join(dir, 'supabase/migrations'), { recursive: true });
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

function check(sql: string) {
  writeFileSync(join(dir, 'supabase/migrations/1_x.sql'), sql);
  const run = spawnSync(process.execPath, [script], {
    cwd: dir,
    encoding: 'utf8',
  });
  return { status: run.status, output: run.stdout + run.stderr };
}

describe('db:check-migrations recusa migração que pode apagar dados', () => {
  it.each([
    ['numa linha', 'delete from public.games;'],
    ['quebrada em duas linhas', 'delete\n    from public.games;'],
    ['com Windows e tabulação', 'DROP\r\n\tTABLE public.games;'],
    ['com comentário de bloco no meio', 'delete /* x */ from public.games;'],
    ['com comentário de linha no meio', 'drop -- x\n table public.games;'],
    ['depois de um texto com --', "select '--'; delete from public.games;"],
    ['truncate', 'truncate public.games;'],
    [
      'troca de tipo em várias linhas',
      'alter table public.games\n  alter column year\n  set data\n  type smallint;',
    ],
  ])('%s', (_name, sql) => {
    const { status, output } = check(sql);

    expect(status).toBe(1);
    expect(output).toContain('1_x.sql');
  });

  it('mostra a linha do comando', () => {
    expect(check('select 1;\n\ndelete\n  from public.games;').output).toContain(
      '1_x.sql:3: delete from',
    );
  });
});

describe('db:check-migrations aceita', () => {
  it.each([
    [
      'criação com on delete cascade',
      'create table a (b int references c on delete cascade);',
    ],
    [
      'comando só em comentário',
      '-- drop table a\n/* delete from b */\nselect 1;',
    ],
    [
      'comando com a aprovação do dono',
      '-- destructive-approved: motivo\ndelete\n  from public.games;',
    ],
  ])('%s', (_name, sql) => {
    expect(check(sql).status).toBe(0);
  });

  it('aprovação sem motivo não vale', () => {
    expect(
      check('-- destructive-approved:\ndelete from public.games;').status,
    ).toBe(1);
  });
});
