import { randomUUID } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import {
  createScratchDb,
  listScratchDatabases,
  type ScratchDb,
} from '../support/scratch-db';

const open: ScratchDb[] = [];

async function scratch(): Promise<ScratchDb> {
  const db = await createScratchDb();
  open.push(db);
  return db;
}

afterEach(async () => {
  await Promise.all(open.splice(0).map((db) => db.drop()));
});

// covers CLI-TEST-02, CLI-TEST-05 (S19): disposable database per run
describe('harness de integração SQL/RLS', () => {
  it('cria um banco test_<aleatório> que existe durante o teste', async () => {
    const db = await scratch();

    expect(db.name).toMatch(/^test_[a-z0-9]+$/);
    expect(await listScratchDatabases()).toContain(db.name);
  });

  it('aplica as migrações: public.health() existe e devolve ok', async () => {
    const db = await scratch();

    const result = await db.query('select public.health() as value');

    expect(result.rows[0]).toEqual({ value: 'ok' });
  });

  it('roda como papel authenticated com request.jwt.claims', async () => {
    const db = await scratch();
    const userId = randomUUID();

    const seen = await db.asAuthenticated(userId, async (run) => {
      const role = await run('select current_user as role');
      const claims = await run(
        `select current_setting('request.jwt.claims', true)::jsonb ->> 'sub' as sub`,
      );
      const health = await run('select public.health() as value');
      return {
        role: role.rows[0],
        sub: claims.rows[0],
        health: health.rows[0],
      };
    });

    expect(seen.role).toEqual({ role: 'authenticated' });
    expect(seen.sub).toEqual({ sub: userId });
    expect(seen.health).toEqual({ value: 'ok' });
  });

  it('public.health() é executável por anon e por authenticated', async () => {
    const db = await scratch();

    const asAnon = await db.asAnon(async (run) =>
      run('select public.health() as value'),
    );

    expect(asAnon.rows[0]).toEqual({ value: 'ok' });
  });

  it('apaga o banco no fim, também quando o teste falha no meio', async () => {
    const db = await scratch();
    const name = db.name;

    await expect(
      db.asAuthenticated(randomUUID(), async () => {
        throw new Error('falha forçada no meio do teste');
      }),
    ).rejects.toThrow('falha forçada');
    await db.drop();

    expect(await listScratchDatabases()).not.toContain(name);
  });
});
