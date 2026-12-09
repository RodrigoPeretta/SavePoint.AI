# Spec: F00 Base do projeto

_PRD: docs/PRD.md#f00. Decisões: project-base/TD-01 a TD-16 (escopo, detalhe em `docs/project-base-proposal.md`); architecture/TD-02, TD-03, TD-05, TD-10, TD-13, TD-16, TD-17. Depende de: —._

## 1. Visão geral

A F00 constrói a fundação do repositório: ferramentas, regras de camada, gates, git hooks, CI, infraestrutura de testes, ambiente local com Supabase em containers e app nativo, e um app mínimo e real (saúde do app e do banco, keep-alive, página inicial com os componentes base). Todo arquivo criado é usado pelo app ou pelos gates e serve de referência ("Copiar de") para as próximas features. Nenhuma regra de negócio do produto entra aqui.

## 2. Escopo

**Incluído:**
- Layout em camadas (`src/app|pages|ui|data|domain|lib`, `api/` + `api/_lib/`, `shared/`, `supabase/`, `tests/`, `tools/`) com as regras de import da proposta (item 1).
- npm 11 + Node 24 fixado; TypeScript ~6.0 strict com project references e alias; ESLint 10 + typescript-eslint + react-hooks + jsx-a11y; Prettier 3; dependency-cruiser; knip.
- Vitest (projetos `unit` e `integration`), Testing Library + jsdom, MSW 3, Playwright 1.65 (Chromium), `npm run browser:shot`.
- Gates `check:commit`, `check:fast`, `check`; `.claude/check.json` criado pelo `check.mjs`; husky (pre-commit, commit-msg); `.github/workflows/check.yml`.
- Ambiente local `env:start|stop|reset|status`, banco por branch (uma pilha, recriada na troca), portas com fallback, `.env.local` gerado, `.env.example`, seed com usuário de teste, plugin do Vite para a `/api` local.
- Migração `public.health()`; `GET /api/health`; `GET /api/keepalive`; `vercel.json` com cron diário do keep-alive e rewrite da SPA.
- Tokens em `src/ui/theme.css`; componentes `Button`, `TextField`, `PageShell`, `Message`, `Card`, `Badge`; página inicial.
- Arquivos de referência da guideline; seções `[STACK]` e gotchas do `AGENTS.md`; `stack/` sincronizado com o construído.

**Excluído:**
- PWA e instalação, navegação, identidade visual final (F02).
- Login, tabela com dono e RLS de produto (F01); como o e2e entra no app (F01).
- Regras de domínio, contratos Zod app↔api, adaptadores de fonte externa (F03 em diante).
- Deploy: projeto na Vercel, Supabase na nuvem e integração Vercel–GitHub são configurados pelo usuário fora do repositório (architecture/TD-16).

## 3. Requisitos

**Regras de negócio:** nenhuma (feature técnica; `docs/rules.md` não é criado).

**Outros requisitos:**

Ambiente local
- **S1** De um clone novo, `npm ci` seguido de `npm run env:start` sobe a pilha Supabase (`project_id = savepoint`) e o app em segundo plano, espera a URL de saúde responder e imprime `http://127.0.0.1:<porta>`; o comando retorna (não fica preso).
- **S2** Porta padrão ocupada (Vite 5173; Supabase 54321–54324): o `env:start` escolhe a próxima livre, grava na configuração gerada em `.local/supabase/` e no `.env.local`, e informa no terminal qual porta usou. Nunca para container ou processo de outro projeto.
- **S3** Banco por branch: o `env:start` compara a branch atual com `SAVEPOINT_DB_BRANCH` do `.env.local`. Diferente, ausente ou inválido: recria o banco com as migrações e o seed da branch atual e grava a branch nova. Igual: só aplica migrações pendentes, mantendo os dados. Linhas inválidas do `.env.local` são descartadas.
- **S4** `env:stop` para o app (pid em `.local/app.pid`) e a pilha do projeto; `env:reset` recria o banco da branch atual com migrações e seed (só a pilha local do projeto); `env:status` mostra branch, portas, estado da pilha e do app.
- **S5** O `env:start` confere o Docker (sem Docker rodando: mensagem clara em pt-BR e código de saída diferente de 0, sem estado parcial), confere os git hooks (`core.hooksPath`; roda `npx husky` se não estiverem ativos) e instala o Chromium do Playwright se faltar.
- **S6** O seed cria o usuário `dev@savepoint.local` / `savepoint-dev`. Login por e-mail e senha fica ligado só na configuração local (`supabase/config.toml`).
- **S7** `/api` local: um plugin do Vite (`tools/vite-api.ts`) encaminha `/api/<nome>` para `api/<nome>.ts`, chamando o handler exportado (`GET`/`POST`) com um `Request` e devolvendo o `Response`, como as Vercel Functions.
- **S8** `.env.local` e `.local/` não são versionados; `.env.example` é versionado com os padrões e sem segredos.

Gates, hooks e CI
- **S9** `check:commit`: `tsc -b` de `tsconfig.app.json` e `tsconfig.api.json`, dependency-cruiser, ESLint (arquivos de teste sem regras que dependem de tipo), Prettier `--check`. `check:fast`: typecheck de tudo (testes incluídos), ESLint completo, Prettier, dependency-cruiser, knip. `check`: `check:fast` + testes unit, integração, e2e + `vite build`. Todos com zero warnings.
- **S10** Um teste vermelho que importa um módulo inexistente passa no `check:commit` e falha no `check:fast`.
- **S11** Regras de camada (dependency-cruiser): a tabela da proposta (item 1), sem ciclos, `api/` sem `@supabase/supabase-js` exceto `api/health.ts` e `api/keepalive.ts`.
- **S12** Regras de lint do projeto: cor crua fora de `src/ui/theme.css` (hexadecimal, `rgb(`, `hsl(`, `oklch(`, classe Tailwind de cor arbitrária como `bg-[#...]`); texto `service_role`/`SERVICE_ROLE` em `src/` e `api/`; `console` em `src/` (em `api/` só `warn`/`error`); `export default` fora de arquivos de configuração; `process.env` fora de `api/_lib/env.ts` e `import.meta.env` fora de `src/data/env.ts`; `.sort()`/`.reverse()`.
- **S13** knip acusa arquivo, export e dependência sem uso.
- **S14** husky 9 instalado pelo `prepare`: `.husky/pre-commit` roda `npm run check:commit`; `.husky/commit-msg` roda `node .claude/hooks/commit-msg.js "$1"`.
- **S15** `.claude/check.json` criado pelo `node .claude/check.mjs` e rodando `npm run check`; `node .claude/check.mjs` passa.
- **S16** `.github/workflows/check.yml` gerado por `check.mjs --github`, ajustado para instalar dependências, subir o Supabase local e instalar o Chromium antes de `check.mjs --ci`; roda em push para `develop` e `main` e em pull requests.

Testes
- **S17** Vitest com projetos `unit` (jsdom; `src/**/*.test.ts(x)`, `api/**/*.test.ts`) e `integration` (serial, `tests/integration/`); MSW no setup com `onUnhandledRequest: 'error'`; Playwright em `tests/e2e/`, Chromium, serial, usando o app do `env:start` (e subindo-o se a saúde não responder).
- **S18** Testes de exemplo passam: `src/ui/Button.test.tsx` e `api/health.test.ts` (unit), `tests/integration/health.test.ts` e `tests/integration/rls-harness.test.ts` (integração), `tests/e2e/home.spec.ts` (e2e).
- **S19** Integração SQL/RLS: cada execução cria um banco `test_<aleatório>` no Postgres local, aplica as migrações, roda como papel `authenticated` com `request.jwt.claims` e apaga o banco no fim (também em falha).
- **S20** Factory `createTestUser` (`tests/factories/user.ts`) cria conta na pilha local e a apaga no fim do teste; a chave de admin da pilha local só existe em `tests/support/`.
- **S21** `npm run browser:shot -- <caminho>` abre a página do app no Chromium e salva a captura em `.local/shots/`, imprimindo o caminho do arquivo.

App mínimo
- **S22** `GET /api/health` responde 200 com `{ "app": "ok", "db": "ok" }` chamando `public.health()` com a chave pública; com o banco fora, 503 com `{ "app": "ok", "db": "down" }`. Sem token (pública).
- **S23** `GET /api/keepalive` chama `public.health()` com a chave pública: 200 `{ "db": "ok" }` com o banco no ar, 503 `{ "db": "down" }` fora. Sem token. `vercel.json` agenda uma chamada diária e tem o rewrite da SPA para `index.html`, sem capturar `/api/*`.
- **S24** Tokens em `src/ui/theme.css` (`@theme`) com a paleta padrão do Tailwind desligada (`--color-*: initial`); tokens de fundo e superfícies (escuro), texto, destaque, sucesso, alerta, erro, cor por plataforma (switch, switch2, ps5, pc, 3ds), degradê por aba (variáveis), tipografia, espaçamento, raio, sombra.
- **S25** Componentes base em `src/ui/` (`Button`, `TextField`, `PageShell`, `Message`, `Card`, `Badge`), exports nomeados, estilizados só por tokens.
- **S26** A página inicial (`src/pages/home/HomePage.tsx`, rota `/`) usa só componentes de `src/ui/` (sem classes de cor nem `style` próprios) e mostra "SavePoint" e o estado do ambiente (via `useHealth`): app e banco ok; com o banco fora, uma `Message` de erro em pt-BR; durante a carga, um estado de carregando.

Documentação e kit
- **S27** Cada linha "Copiar de" da guideline que cita F00 aponta para um arquivo que existe.
- **S28** `stack/skills/project-guideline/` e `stack/permissions.json` batem com o construído e com as cópias instaladas (`.claude/skills/project-guideline/`, `.claude/settings.json`).
- **S29** As seções `[STACK]` do `AGENTS.md` (Environment, Quality gates, Code, Tests) estão preenchidas sem marcadores `<...>`, e os gotchas da proposta estão em `## Gotchas`.

## 4. Design

**Componentes**
- `package.json`: scripts `env:start|stop|reset|status`, `check:commit`, `check:fast`, `check`, `test:unit`, `test:integration`, `test:e2e`, `browser:shot`, `db:types`, `build`, `prepare`; `engines.node ">=24 <25"`, `packageManager`. `.nvmrc`, `.npmrc` (`engine-strict=true`).
- `tsconfig.json` (references) + `tsconfig.app.json`, `tsconfig.api.json`, `tsconfig.test.json`, `tsconfig.node.json`; `erasableSyntaxOnly`.
- `eslint.config.js`, `.prettierrc`, `.dependency-cruiser.cjs`, `knip.json`, `vitest.config.ts`, `playwright.config.ts`, `vite.config.ts`.
- `tools/env/{start,stop,reset,status}.mjs` + módulos auxiliares (portas, branch, `.env.local`, pilha); `tools/vite-api.ts`; `tools/browser-shot.mjs`.
- `src/main.tsx`, `src/app/` (providers Query + Router, rotas), `src/pages/home/HomePage.tsx`, `src/ui/*.tsx` + `theme.css`, `src/data/{env,supabase,api-client,health}.ts`.
- `api/health.ts`, `api/keepalive.ts` (exportam `GET`), `api/_lib/{http,env}.ts`.
- `tests/integration/{health,rls-harness}.test.ts`, `tests/e2e/home.spec.ts`, `tests/factories/user.ts`, `tests/support/` (cliente admin local, banco descartável, setup MSW), `tests/fixtures/`.
- `.husky/pre-commit`, `.husky/commit-msg`; `.github/workflows/check.yml`; `.claude/check.json`; `vercel.json`; `.env.example`; `.gitignore` (`.env.local`, `.local/`, `node_modules`, `dist`, `test-results`, `playwright-report`).

**Dados**
- `supabase/config.toml` (`project_id = "savepoint"`, e-mail/senha ligado só local), `supabase/migrations/<ts>_health.sql` (`public.health()` retornando `'ok'`, `security invoker`, `execute` para `anon` e `authenticated`), `supabase/seed.sql` (usuário de teste).
- `src/data/database.types.ts` gerado por `npm run db:types`.
- Sem tabelas de produto.

**Interfaces**
- `GET /api/health` → 200 `{ app: "ok", db: "ok" }` | 503 `{ app: "ok", db: "down" }`.
- `GET /api/keepalive` → 200 `{ db: "ok" }` | 503 `{ db: "down" }`.
- `.env.local`: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `APP_PORT`, portas da pilha, `SAVEPOINT_DB_BRANCH`; a chave de admin local vai numa variável lida só por `tests/support/`.

**Decisões aplicadas**
- project-base/TD-01, TD-05: camadas e regras do dependency-cruiser e de lint.
- TD-03, TD-04, TD-06: TypeScript, lint/formato, knip.
- TD-07, TD-08: testes e navegador.
- TD-09: tokens e componentes próprios; Radix não é instalado na F00.
- TD-10, TD-11, TD-14: hooks, CI, gates.
- TD-12, TD-13: Supabase em containers, app nativo, uma pilha recriada na troca de branch.
- TD-15, TD-16: guideline e permissões (cópias instaladas protegidas; mudanças vão em `stack/` e o usuário reinstala).
- architecture/TD-02, TD-13: `/api` sem banco exceto `health` e `keepalive`, só chave pública; architecture/TD-17: keep-alive diário.

## 5. Estratégia de testes

- **Unit:** `Button.test.tsx` (renderiza, clique, desabilitado, por papel); `api/health.test.ts` e `api/keepalive.test.ts` com o acesso ao Supabase simulado (ok → 200; erro → 503); componentes da página com Testing Library.
- **Integração:** `health.test.ts` (conta da factory, chamada autenticada a `public.health()` na pilha local); `rls-harness.test.ts` (banco descartável criado, migrações aplicadas, papel `authenticated`, banco apagado).
- **E2E:** `home.spec.ts` (página inicial mostra "SavePoint" e o estado ok).
- **Só avaliador** (CLI no terminal): ambiente (S1–S6), portas, troca de branch, hooks, gates rejeitando violações, teste vermelho, `browser:shot`, CI, conferências de arquivos, 503 com o banco parado. Provas que precisam de commit rodam numa branch descartável, apagada no fim.

## 6. Premissas e escolhas locais

- Keep-alive incluído na F00 (decisão do usuário nesta spec): pequeno, reusa `public.health()`, nenhuma feature o tinha.
- Sem deploy na F00 (decisão do usuário): `vercel.json` fica pronto; Vercel e Supabase na nuvem são configurados fora do repositório.
- Corpo do 503: `{ app: "ok", db: "down" }` (health) e `{ db: "down" }` (keepalive): distingue app no ar de banco fora.
- `/api/keepalive` não confere token, como `health` (o cron da Vercel chama sem sessão).
- Mudanças necessárias no guideline ou nas permissões são feitas em `stack/`; o usuário reinstala com `install.mjs --stack-skills` (o `.claude/` é protegido).
- Requer Docker rodando na máquina.

## As built

- MSW 3: a opção de requisições sem mock é `onUnhandledFrame` (não `onUnhandledRequest`); setup corrigido e teste `src/lib/msw-strict.test.ts` prova a recusa (CLI-TEST-04 deixou de ser só do avaliador).
- Supabase CLI roda com cwd `.local/supabase` (TD-17); `env:start` remove linhas inválidas do próprio `.env.local` antes de chamar o CLI (CLI-ENV-06) e as portas voltam ao padrão quando liberadas.
- `databaseIsUp` vive em `api/_lib/database.ts`; o cliente supabase-js segue criado em `health.ts` e `keepalive.ts` (TD-05, CLI-GATE-10; R-ARCH-01 restante mantido pelo usuário).
- `/api/keepalive` continua sem token (S23; R-SEC-02 mantido pelo usuário).
- `vercel.json` ganhou headers de segurança e CSP base para todas as rotas (R-SEC-01); só conferida estaticamente (TD-F00-02, agendada para F01).
- Pastas `src/domain`, `shared` e `tests/fixtures` versionadas com `.gitkeep` (CLI-REPO-02).
- Tailwind lê só `src/` (`@import 'tailwindcss' source('..')`), para não gerar classes a partir de `docs/`.
- `supabase/config.toml` mantido em TOML (o CLI 3.5 gera `config.jsonc`, mas ainda lê TOML).
- npm `overrides` deixa `eslint-plugin-jsx-a11y` 6.10 rodar com ESLint 10; testes relaxam `no-unsafe-*`, `require-await` e `no-unnecessary-type-parameters`.
- knip trata `src/ui/*.tsx`, `src/data/supabase.ts` e `tests/support/*.ts` como entradas (base para features futuras).
- A chave admin local só existe como `LOCAL_ADMIN_KEY` no `.env.local`, lida apenas por `tests/support/`.
- Guideline (fonte em `stack/`) corrigida para citar `tests/integration/rls-harness.test.ts`; reinstalada pelo usuário (81c7ce0).
