# Plan: F00 Base do projeto

Ordem: primeiro o que os gates precisam (ferramentas e hooks), depois UI, ambiente, API e testes, e por fim CI e documentação. Cada fase termina num commit com `check:commit` verde e os testes do que construiu passando. Rodar o Vitest com a letra do drive maiúscula (`D:\...`).

## Fase 1: Ferramentas e esqueleto do app
- Passos: criar `package.json` (Node 24, `packageManager`, scripts de gate), `.nvmrc`, `.npmrc`; instalar as dependências das TDs; configurar os tsconfigs com references e alias (`@/`, `@shared/`); ESLint (flat, strictTypeChecked + stylistic, react-hooks, jsx-a11y, eslint-config-prettier, `--max-warnings 0`, override sem regras de tipo para testes no `check:commit`); Prettier; dependency-cruiser com a tabela de camadas e sem ciclos; knip; Vite com React e Tailwind; `src/main.tsx` e `src/app/` mínimos; scripts `check:commit` e `check:fast`.
- Arquivos: `package.json`, `package-lock.json`, `.nvmrc`, `.npmrc`, `tsconfig*.json`, `eslint.config.js`, `.prettierrc`, `.prettierignore`, `.dependency-cruiser.cjs`, `knip.json`, `vite.config.ts`, `index.html`, `src/main.tsx`, `src/app/*`, `.gitignore`.
- Reutiliza: proposta, itens 1 a 6 e 15.
- Pronto quando: `npm run check:commit` e `npm run check:fast` passam; uma violação de camada inserida de propósito é rejeitada (e removida).

## Fase 2: Regras de lint do projeto e git hooks
- Passos: regras `no-restricted-syntax`/`no-restricted-properties`/`no-console` por pasta (cor crua fora de `theme.css`, `service_role`, `export default`, `process.env`/`import.meta.env` fora dos arquivos de env, `.sort()`/`.reverse()`); regra do dependency-cruiser para `@supabase/supabase-js` em `api/` só em `health` e `keepalive`; husky via `prepare`, `.husky/pre-commit` e `.husky/commit-msg`.
- Arquivos: `eslint.config.js`, `.dependency-cruiser.cjs`, `.husky/pre-commit`, `.husky/commit-msg`, `package.json`.
- Reutiliza: `.claude/hooks/commit-msg.js`.
- Pronto quando: o commit da fase passa pelos dois hooks; cada regra rejeita um exemplo de violação (conferido e descartado).

## Fase 3: Tokens e componentes base
- Passos: `src/ui/theme.css` com `@theme` e paleta padrão desligada, tokens da proposta (item 9); `Button`, `TextField`, `PageShell`, `Message`, `Card`, `Badge` com exports nomeados, só tokens; Vitest projeto `unit` (jsdom, Testing Library) e `Button.test.tsx`.
- Arquivos: `src/ui/*`, `vitest.config.ts`, `tests/support/setup-unit.ts`.
- Reutiliza: guideline, Componentes e `reference/react.md`.
- Pronto quando: `Button.test.tsx` passa; `check:fast` verde.

## Fase 4: Supabase local e scripts de ambiente
- Passos: `supabase/config.toml` (`project_id = savepoint`, e-mail e senha só local), migração `health` (`npx supabase migration new health`), `seed.sql` com o usuário de teste; `tools/env/` com start (Docker, hooks, Chromium, branch × `SAVEPOINT_DB_BRANCH`, portas livres, configuração gerada em `.local/supabase/` usada com `--workdir`, recriar ou migrar, `.env.local`, Vite em segundo plano com log e pid, espera a saúde), stop, reset e status; `.env.example`; `npm run db:types` e `src/data/database.types.ts`.
- Arquivos: `supabase/*`, `tools/env/*.mjs`, `.env.example`, `package.json`, `src/data/database.types.ts`.
- Reutiliza: proposta, item 14.
- Pronto quando: `env:start` sobe do zero e imprime a URL; trocar de branch recria o banco; porta 5173 ocupada leva à 5174 com aviso; `env:stop` para tudo.

## Fase 5: `/api`, dados e página inicial
- Passos: `api/_lib/env.ts` (Zod), `api/_lib/http.ts` (resposta JSON), `api/health.ts` e `api/keepalive.ts` (`GET`, `public.health()` com a chave pública, 200/503); testes unit dos dois; `tools/vite-api.ts` ligado no `vite.config.ts`; `src/data/env.ts`, `supabase.ts`, `api-client.ts`, `health.ts` (`useHealth`); `HomePage` com "SavePoint" e os estados carregando / ok / banco fora; `vercel.json` (cron diário em `/api/keepalive`, rewrite da SPA sem `/api`).
- Arquivos: `api/*`, `tools/vite-api.ts`, `vite.config.ts`, `src/data/*`, `src/pages/home/HomePage.tsx`, `src/app/*`, `vercel.json`.
- Reutiliza: guideline `reference/node.md` (N1–N10), `reference/react.md`; componentes da fase 3.
- Pronto quando: `curl /api/health` responde 200 com a pilha no ar e 503 com ela parada; a página mostra os dois estados; testes unit verdes.

## Fase 6: Integração, e2e e navegador
- Passos: projeto Vitest `integration` (serial); `tests/support/` (cliente admin local, criação e remoção de banco descartável, setup MSW com `onUnhandledRequest: 'error'`); factory `createTestUser`; `tests/integration/health.test.ts` e `rls-harness.test.ts`; Playwright (Chromium, serial, usa ou sobe o app do `env:start`) e `tests/e2e/home.spec.ts`; `tools/browser-shot.mjs` e script `browser:shot`; script `check` completo.
- Arquivos: `tests/**`, `playwright.config.ts`, `vitest.config.ts`, `tools/browser-shot.mjs`, `package.json`.
- Reutiliza: proposta, itens 7 e 8.
- Pronto quando: `npm run check` passa; nenhum banco `test_*` nem usuário de teste sobra depois da execução.

## Fase 7: CI, check do kit e documentação
- Passos: `node .claude/check.mjs` (cria `.claude/check.json` com `npm run check`); `node .claude/check.mjs --github` e ajuste do workflow (install, `npx supabase start`, Chromium, gatilhos em push para `develop`/`main` e em PR); preencher as seções `[STACK]` e os gotchas do `AGENTS.md`; conferir a coluna "Copiar de" da guideline; alinhar `stack/skills/project-guideline/` e `stack/permissions.json` com o construído (se mudarem, avisar o usuário para reinstalar).
- Arquivos: `.claude/check.json`, `.github/workflows/check.yml`, `AGENTS.md`, `stack/**` (se preciso).
- Reutiliza: proposta, itens 12, 16, 17 e 18.
- Pronto quando: `node .claude/check.mjs` passa; `AGENTS.md` sem marcadores `<...>`; os arquivos de referência existem.
