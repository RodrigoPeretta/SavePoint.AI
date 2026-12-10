# Convenções

Convenções criadas pelas features que as próximas devem reutilizar em vez de reinventar. Uma linha por convenção, com o arquivo onde ela vive. `spec-writer` e o tester leem este arquivo.

## Dados e domínio

- Datas locais do aparelho (G8): `localToday()` (`'YYYY-MM-DD'`) e `localYear()` em `src/domain/dates.ts`; funções de domínio recebem `today` como parâmetro em vez de ler o relógio. (F03)
- Lançamento como precisão + data do início do período (nula quando TBD): `validateRelease`, `formatRelease`, `releaseYear` em `src/domain/games/release.ts`. (F03)
- Categorias: gênero do catálogo (`GENRE_CATALOG`, `src/domain/games/genres.ts`) por chave em `category_genre`, ou categoria criada em `account_categories` por `account_category_id` (FK composta com `user_id`). (F03, adicionar-jogo/TD-02)
- Plataformas ↔ IGDB: `igdbIds` por plataforma em `src/domain/platforms/catalog.ts`; na conversão de volta, a primeira chave do catálogo vence (id 6 → `pc`). (F03, adicionar-jogo/TD-04)
- Comparação de títulos sem maiúsculas, acentos e espaços extras: `normalizeTitle` em `src/domain/games/duplicate.ts`. (F03)
- Coleção de jogos carregada uma vez e telas derivam dela: `src/data/games.ts` (chave de query `['games']`). (F03, architecture/TD-15)

## API

- Funções `/api` com fonte externa exigem sessão: `requireUser` em `api/_lib/auth.ts`, resposta 401 `{ reason: 'unauthorized' }`. (F03, adicionar-jogo/TD-01)
- Adaptador de fonte externa em `api/_lib/sources/<fonte>.ts` (IGDB + token Twitch em `api/_lib/sources/igdb.ts`); variáveis da fonte opcionais em `api/_lib/env.ts`, repassadas ao dev server em `vite.config.ts` e documentadas vazias em `.env.example`. (F03)
- Contratos app↔api com limites compartilhados em `shared/<função>.ts` (ex.: `shared/games-search.ts`). (F03)
- Chamada do app a uma função `/api` com sessão: `apiGet(path, { token, signal })` em `src/data/api-client.ts`. (F03)

## UI

- Componentes de formulário acessíveis em `src/ui/`: `Select` (select nativo com rótulo e erro), `RadioGroup` (rádios nativos), `ChipGroup` (chips `role="radio"` com roving tabindex), `Dialog` (Radix). (F03)

## Testes

- Jogos de uma conta de teste gravados com o cliente da própria conta: `insertGame` e `runnerYear` em `tests/support/games-db.ts`. (F03)
- Respostas cruas do IGDB/Twitch para MSW em `tests/fixtures/igdb/`; respostas da função `/api/games-search` para rotas do e2e em `tests/fixtures/games-search/`. (F03)
- E2E com capas do IGDB roteia `https://images.igdb.com/**` para um PNG 1×1, para não gerar erro de console. (F03, `tests/e2e/add-game.spec.ts`)
