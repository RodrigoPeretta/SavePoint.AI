# Plan: F03 Adicionar jogo

Os testes do tester já existem quando cada fase começa; "Pronto quando" se refere a eles.

## Fase 1: domínio dos jogos

**Passos**
1. Acrescentar `igdbIds` ao catálogo de plataformas.
2. Criar o catálogo de gêneros traduzidos (spec 4.1).
3. Criar o modelo `Release`: validação de alinhamento ao início do período, `formatRelease` e `releaseYear`.
4. Criar as funções de data local (`localToday`, `localYear`), se ainda não existirem.
5. Criar `buildNewGame` com R7–R10 e `defaultWatchYear`.
6. Criar `suggestCategory` (R11) e `checkNewCategoryName` (R12).
7. Criar `normalizeTitle` e `findDuplicate` (R16).

**Arquivos**
- `src/domain/platforms/catalog.ts`
- `src/domain/games/genres.ts`, `release.ts`, `new-game.ts`, `category.ts`, `duplicate.ts`
- `src/domain/dates.ts`

**Reusa**
- `src/domain/result.ts` (`Result`)
- padrão de catálogo de `src/domain/platforms/catalog.ts`
- funções imutáveis como em `my-platforms.ts`

**Pronto quando** os testes unitários de `src/domain/` passam (R7–R12, R16, release, gêneros, catálogo) e o `check:commit` passa.

## Fase 2: banco

**Passos**
1. Criar a migração `games_and_categories` (`npx supabase migration new games_and_categories`, rodado em `.local/supabase`) com as duas tabelas da spec 4.2: bloco de dono e RLS da convenção, `check`, `unique`, FK composta e índice.
2. Aplicar com `npm run env:reset`.
3. Gerar os tipos com `npm run db:types`.

**Arquivos**
- `supabase/migrations/<ts>_games_and_categories.sql`
- `src/data/database.types.ts`

**Reusa**
- o bloco de políticas de `supabase/migrations/20261209200100_account_preferences.sql`
- `tests/support/table-convention.ts`

**Pronto quando** os testes de integração de RLS, restrições, FK composta e R5 passam, e o `table-convention` e o `npm run db:check-migrations` passam.

## Fase 3: função de busca

**Passos**
1. Criar o contrato Zod em `shared/games-search.ts`.
2. Em `api/_lib/env.ts`, declarar as variáveis Twitch como opcionais.
3. No `vite.config.ts`, repassar as variáveis Twitch ao plugin `/api`.
4. No `.env.example`, documentar as variáveis Twitch vazias.
5. Criar `requireUser` em `api/_lib/auth.ts` (`fetch` em `/auth/v1/user` com a chave pública).
6. Criar o adaptador `api/_lib/sources/igdb.ts`:
   - token Twitch em cache, com renovação após 401;
   - consulta Apicalypse com `q` escapado e filtro por ids;
   - timeout de 8 s com `AbortSignal`;
   - esquema da resposta bruta;
   - mapeamento para o contrato (spec 4.3);
   - `console.warn` com a fonte e o motivo.
7. Criar o handler `GET` em `api/games-search.ts` (401, 400, 200 e 503, conforme S1).
8. Gravar as fixtures brutas em `tests/fixtures/igdb/`, conferindo os ids de plataforma no IGDB.

**Arquivos**
- `shared/games-search.ts`
- `api/_lib/env.ts`, `api/_lib/auth.ts`, `api/_lib/sources/igdb.ts`, `api/games-search.ts`
- `vite.config.ts`, `.env.example`
- `tests/fixtures/igdb/*.json`

**Reusa**
- `api/health.ts` e `api/_lib/http.ts` (`json`)
- `api/_lib/database.ts` (padrão de timeout com sinal)
- as regras N1–N10 do guideline (`reference/node.md`)

**Pronto quando** os testes unitários da função (MSW) e o teste de integração do 401 na função local passam, e o `/api/health` continua 200 sem as variáveis Twitch.

## Fase 4: camada de dados

**Passos**
1. Fazer o `apiGet` aceitar o token e mandar `Authorization: Bearer`.
2. Criar `useGameSearch`: desligado com menos de 2 letras; valida a resposta com o esquema de `shared/`; trata 503 como erro de busca.
3. Criar `useGames` (coleção da conta numa consulta), `useGame(id)` e `useAddGame`. O `useAddGame` relê os jogos da plataforma, chama `findDuplicate`, grava, devolve o id ou a duplicata e invalida a coleção.
4. Criar `useCategories` e `useCreateCategory` (com `name_key`).

**Arquivos**
- `src/data/api-client.ts`
- `src/data/games-search.ts`, `src/data/games.ts`, `src/data/categories.ts`

**Reusa**
- `src/data/preferences.ts` (padrão de hook, esquema Zod da linha, invalidação)
- `src/data/auth.ts` (sessão atual)
- `src/data/supabase.ts`

**Pronto quando** os testes unitários dos hooks passam e o `check:fast` passa.

## Fase 5: telas

**Passos**
1. Criar os componentes base que faltarem em `src/ui/`: `Dialog` (Radix), `Select`, `RadioGroup` e `ChipGroup`, sobre os tokens.
2. Reescrever a `AddGamePage` com os estados de S5–S13: busca, resultados, formulário do IGDB, formulário manual, categoria nova, validação, duplicado e falha de gravação.
3. Desabilitar "Salvar" sem internet, com `useOnline`.
4. Criar a `GamePage` provisória (S14) e a rota lazy `/jogos/:id` sob `RequireSession`.

**Arquivos**
- `src/ui/Dialog.tsx`, `Select.tsx`, `RadioGroup.tsx`, `ChipGroup.tsx`
- `src/pages/add-game/*`
- `src/pages/game/GamePage.tsx`
- `src/app/router.tsx`

**Reusa**
- `PageShell`, `BackLink`, `Card`, `TextField`, `Button`, `Badge`, `Message`, `PlatformDot` e `EmptyState`
- `src/lib/use-online.ts`
- `src/pages/settings/SettingsPage.tsx` (referência de página com formulário)
- `src/ui/Button.tsx` (referência de componente base)

**Pronto quando** os testes unitários das páginas e dos componentes passam e o `check:fast` passa.

## Fase 6: fluxos completos e nuvem

**Passos**
1. Fazer passarem os e2e da F03, com `page.route` em `/api/games-search` e as fixtures de `tests/fixtures/games-search/`.
2. Escrever `docs/F03-adicionar-jogo/cloud-check.md`:
   - definir `TWITCH_CLIENT_ID` e `TWITCH_CLIENT_SECRET` na Vercel (Preview e Production) e fazer Redeploy;
   - conferir a busca real e a gravação na preview;
   - conferir o 401 sem sessão.
3. Conferir o layout em 390×844 (`npm run browser:shot -- /adicionar`).

**Arquivos**
- `tests/e2e/add-game.spec.ts` (do tester)
- `tests/fixtures/games-search/*.json`
- `docs/F03-adicionar-jogo/cloud-check.md`

**Reusa**
- `tests/support/e2e-fixtures.ts`, `fresh-account.ts` e `login.ts`

**Pronto quando** o `npm run check` e o `node .claude/check.mjs` passam.
