// npm run env:stop: stops the app started by env:start and the project's Supabase
// stack only (containers of other projects are never touched) (S4).
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { WORKDIR, info, stopApp, supabase } from './lib.mjs';

const pid = stopApp();
info(pid === null ? 'App não estava rodando.' : `App parado (pid ${pid}).`);

if (existsSync(join(WORKDIR, 'supabase', 'config.toml'))) {
  const stopped = supabase(['stop'], { inherit: true });
  if (stopped.code !== 0) {
    console.error('[env] ERRO: não consegui parar a pilha Supabase local.');
    process.exit(1);
  }
  info('Pilha Supabase local (savepoint) parada; os dados ficam no volume.');
} else {
  info('Pilha Supabase local nunca foi iniciada por aqui.');
}
