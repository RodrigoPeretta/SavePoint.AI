# Convenções

Convenções criadas pelas features que as próximas devem reutilizar em vez de reinventar. Uma linha por convenção, com o arquivo onde ela vive. `spec-writer` e o tester leem este arquivo.

## Dados e domínio

- Datas locais do aparelho (G8): `localToday()` (`'YYYY-MM-DD'`) e `localYear()` em `src/domain/dates.ts`; funções de domínio recebem `today` como parâmetro em vez de ler o relógio. (F03)
- Lançamento como precisão + data do início do período (nula quando TBD): `validateRelease`, `formatRelease`, `releaseYear` em `src/domain/games/release.ts`. (F03)
- Categorias: gênero do catálogo (`GENRE_CATALOG`, `src/domain/games/genres.ts`) por chave em `category_genre`, ou categoria criada em `account_categories` por `account_category_id` (FK composta com `user_id`). (F03, adicionar-jogo/TD-02)
- Plataformas ↔ IGDB: `igdbIds` por plataforma em `src/domain/platforms/catalog.ts`; na conversão de volta, a primeira chave do catálogo vence (id 6 → `pc`). (F03, adicionar-jogo/TD-04)
- Comparação de títulos sem maiúsculas, acentos e espaços extras: `normalizeTitle` em `src/domain/games/duplicate.ts`. (F03)
- Coleção de jogos carregada uma vez e telas derivam dela: `src/data/games.ts` (chave de query `['games']`). (F03, architecture/TD-15)
- Tipo do jogo no domínio: `GameState` em `src/domain/games/game.ts` (o `Game` de `src/data/games.ts` é esse tipo); regras recebem e devolvem patches com os nomes camelCase dele. (F04)
- Meses guardados como o dia 1 (`YYYY-MM-01`): `monthStart`, `formatMonth` (`mar/2026`), `formatDay` e `isCalendarDate` em `src/domain/dates.ts`; faixa jan/1970 até o mês atual em `src/domain/games/month-range.ts`. (F04)
- Cadeado por campo em `games.locked_fields` (`release`, `cover`, `category`): `lockedAfterEdit` e `unlock` em `src/domain/games/locks.ts`; campo novo travável exige mudar o `check` por migração. (F04, detalhe-jogo/TD-02)
- Histórico de lançamento gravado só pelo trigger do banco; o app lê com `useReleaseHistory(gameId)` (`src/data/release-history.ts`, chave `['games', id, 'release-history']`). (F04, detalhe-jogo/TD-01)
- Zeradas em `game_completions`, embutidas na coleção (`Game.completions`, mais recente primeiro); Zerei e Desfazer só pelas funções `complete_game`/`undo_completion` (`useCompleteGame`, `useUndoCompletion`). F10/F11 contam zeradas, não jogos `ZERADO`. (F04, detalhe-jogo/TD-03)
- Ações de backlog reutilizáveis pelas listas: `availableActions` e `applyBacklogAction` em `src/domain/games/backlog.ts`, `useBacklogAction` em `src/data/games.ts`. (F04)
- Adicionar jogo e Detalhe na mesma pasta de página `src/pages/games/` (uma página não importa outra). (F04)

## API

- Funções `/api` com fonte externa exigem sessão: `requireUser` em `api/_lib/auth.ts`, resposta 401 `{ reason: 'unauthorized' }`. (F03, adicionar-jogo/TD-01)
- Adaptador de fonte externa em `api/_lib/sources/<fonte>.ts` (IGDB + token Twitch em `api/_lib/sources/igdb.ts`); variáveis da fonte opcionais em `api/_lib/env.ts`, repassadas ao dev server em `vite.config.ts` e documentadas vazias em `.env.example`. (F03)
- Contratos app↔api com limites compartilhados em `shared/<função>.ts` (ex.: `shared/games-search.ts`). (F03)
- Chamada do app a uma função `/api` com sessão: `apiGet(path, { token, signal })` em `src/data/api-client.ts`. (F03)

## UI

- Componentes de formulário acessíveis em `src/ui/`: `Select` (select nativo com rótulo e erro), `RadioGroup` (rádios nativos), `ChipGroup` (chips `role="radio"` com roving tabindex), `Dialog` (Radix). (F03)
- `Dialog` devolve o foco ao botão que o abriu (sem precisar do `Trigger` do Radix); `TextArea` com contador `<n>/<limite>` e erro acima do limite. (F04)

## Testes

- Jogos de uma conta de teste gravados com o cliente da própria conta: `insertGame` e `runnerYear` em `tests/support/games-db.ts`. (F03)
- Mais ajudantes de jogo em `tests/support/games-db.ts`: `updateGame`, `completeGame`, `readCompletions`, `readReleaseHistory`; jogo no formato da coleção para testes de domínio: `makeGame` em `tests/factories/game.ts`. (F04)
- Banco descartável num estado anterior: `createScratchDb({ exclude })`, `applyMigration(file)` e `migrationFile(suffix)` em `tests/support/scratch-db.ts`. (F04)
- Respostas cruas do IGDB/Twitch para MSW em `tests/fixtures/igdb/`; respostas da função `/api/games-search` para rotas do e2e em `tests/fixtures/games-search/`. (F03)
- E2E com capas do IGDB roteia `https://images.igdb.com/**` para um PNG 1×1, para não gerar erro de console. (F03, `tests/e2e/add-game.spec.ts`)
