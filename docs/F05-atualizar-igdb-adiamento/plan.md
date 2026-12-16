# Plan: F05 Atualizar: dados do IGDB e adiamento

## Phase 1: banco e coleção com histórico, origem e marca
- Steps: criar a migração (colunas, `check`, `create or replace` do trigger, preenchimento S19); gerar os tipos; acrescentar os campos a `GameState` e à consulta da coleção; `ReleaseTimeline` passa a ler `game.releaseHistory`; remover `release-history.ts`.
- Files: `supabase/migrations/<ts>_game_refresh.sql`, `src/data/database.types.ts`, `src/data/games.ts`, `src/domain/games/game.ts`, `src/pages/games/ReleaseTimeline.tsx`, `src/pages/games/GamePage.tsx`.
- Reuses: `20261210180000_game_detail.sql` como referência do trigger; `tests/factories/game.ts`.
- Done when: a migração aplica, `npm run db:check-migrations` passa, a linha do tempo da F04 continua igual e os testes de banco passam.

## Phase 2: regras de data no domínio
- Steps: último dia possível, lançado, adiamento, origem, contador e selo; escolha do registro por região; ano da lista.
- Files: `src/domain/games/delay.ts`, `igdb-release.ts`, `watch-year.ts`.
- Reuses: `release.ts`, `dates.ts`, `watchYearInRange` de `new-game.ts`.
- Done when: os testes de R14, R15, R27, R28 e R30 passam.

## Phase 3: IGDB por região, na busca e na função nova
- Steps: extrair a chamada autenticada do adaptador; pedir região e situação; trocar `earlier` por `pickRelease`; `origin` no contrato da busca; `fetchIgdbGame`; contrato e função `game-data`; guardar a origem ao adicionar e ao ligar; cadeado da categoria trocada (R31).
- Files: `api/_lib/sources/igdb.ts`, `api/game-data.ts`, `shared/game-data.ts`, `shared/games-search.ts`, `src/domain/games/search-choice.ts`, `new-game.ts`, `link-igdb.ts`, `src/data/games.ts`, `src/pages/games/GameForm.tsx`.
- Reuses: `api/games-search.ts`, `requireUser`, `json`; imports relativos terminam em `.js`.
- Done when: os itens API passam e os testes da F03 continuam verdes.

## Phase 4: atualizar um jogo
- Steps: `applyRefresh` e a idade; `refreshGame` com a leitura e a gravação condicionada (4.4); painel no Detalhe, selos e marca "adiado" na linha do tempo; disparo ao salvar e ao ligar.
- Files: `src/domain/games/refresh.ts`, `refresh-age.ts`, `src/data/game-refresh.ts`, `src/pages/games/RefreshPanel.tsx`, `GameView.tsx`, `GamePage.tsx`, `ReleaseTimeline.tsx`, `GameForm.tsx`, `LinkIgdbDialog.tsx`.
- Reuses: `apiGet`, `sessionToken` (passa de `games-search.ts` para `api-client.ts` ou módulo próprio), `Badge`, `Message`, `Button`, `useOnline`.
- Done when: os itens UI-REFRESH passam.

## Phase 5: data mudada à mão
- Steps: `validateGameEdit` devolve `needsDelayAnswer`, a origem, a marca e o ano da lista; diálogo com as três saídas; origem não registrada ao trocar a plataforma (S20).
- Files: `src/domain/games/edit-game.ts`, `src/pages/games/GameEditForm.tsx`, `DelayQuestionDialog.tsx`, `src/data/games.ts`.
- Reuses: `Dialog`; textos em `detail-texts.ts`.
- Done when: os itens SVC-FIX e UI-FIX passam e a edição da F04 continua igual nos outros casos.

## Phase 6: atualizar todos
- Steps: estado e laço (intervalo, cancelar, sem conexão, um por vez); faixa com progresso e resumo no `AppLayout`, cancelada quando ele sai da tela; lista de mudanças; botão em Configurações; conferir os dois tamanhos e o teclado.
- Files: `src/data/refresh-all.ts`, `src/domain/games/refresh-summary.ts`, `src/app/RefreshAllBar.tsx`, `src/app/AppLayout.tsx`, `src/ui/ProgressBar.tsx`, `src/pages/settings/SettingsPage.tsx`.
- Reuses: `refreshGame` da fase 4, `Dialog`, `TextLink`, `aria-disabled` como em `Toggle.tsx`.
- Done when: os itens UI-ALL e UI-LAYOUT passam, e `npm run check` e `node .claude/check.mjs` ficam verdes.
