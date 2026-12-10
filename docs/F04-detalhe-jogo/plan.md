# Plan: F04 Detalhe do jogo

## Fase 1: banco (colunas, histórico, zeradas, funções)
- Passos:
  - Criar a migração `game_detail` (`npx supabase migration new game_detail --workdir .local/supabase`) com o que diz a spec 4.2: colunas novas e `check` em `games`, `unique (id, user_id)`, tabela `release_history` com trigger e preenchimento dos jogos existentes, tabela `game_completions`, funções `complete_game` e `undo_completion` com grants.
  - Aplicar (`npm run env:reset`), conferir `npm run db:check-migrations` e regenerar `src/data/database.types.ts` (`npm run db:types`).
  - Estender `insertGame` em `tests/support/games-db.ts` para os campos novos (opcionais) e acrescentar ajudantes de leitura do histórico e das zeradas para os testes.
- Arquivos: `supabase/migrations/<ts>_game_detail.sql`, `src/data/database.types.ts`, `tests/support/games-db.ts`.
- Reusa: `supabase/migrations/20261210140000_games_and_categories.sql` (bloco de dono + RLS e estilo dos `check`); `tests/support/table-convention.ts`; `tests/support/scratch-db.ts`.
- Pronto quando: a migração aplica do zero e sobre um banco com jogos da F03; os testes de integração de banco do tester (SVC-DB-*, SVC-HIST-*) passam; `npm run check:commit` verde.

## Fase 2: regras de domínio
- Passos:
  - `locks.ts` (R17), `link-igdb.ts` (R18), `backlog.ts` (R19, R22), `completion.ts` (R20, R21), `ownership.ts` (R23), `edit-game.ts` (S4, S5), `external-links.ts` (S11), e `monthStart`/`formatMonth` em `dates.ts`.
  - Todas recebem `today`/`now` como parâmetro, devolvem `Result` e objeto novo (guideline E4, G3, G8).
- Arquivos: os módulos acima em `src/domain/games/` e `src/domain/dates.ts`.
- Reusa: `src/domain/games/new-game.ts` (faixa do ano De olho, `subscription` de R9 — extrair para uma função exportada em vez de duplicar), `release.ts` (`releaseFromFields`, `formatRelease`), `search-choice.ts` (`releaseOnPlatform`, `suggestedGenre`), `category.ts`.
- Pronto quando: os testes unitários do tester (SVC-LOCK-*, SVC-LINK-*, SVC-BACK-*, SVC-DONE-*, SVC-ABAN-*, SVC-OWN-*, SVC-EDIT-*, SVC-LINKS-*) passam; `check:commit` verde.

## Fase 3: camada de dados
- Passos:
  - Em `src/data/games.ts`: colunas novas e `game_completions(...)` no `select` e no esquema Zod; `Game` com `lockedFields`, `startedOn`, `abandonedMonth`, `preCompletionStatus`, `subscriptionEndsOn`, `completions`.
  - Mutações: `useUpdateGame`, `useUnlockField`, `useLinkIgdb`, `useChangeOwnership`, `useBacklogAction`, `useCompleteGame` (`rpc('complete_game')`), `useUndoCompletion` (`rpc('undo_completion')`), `useUpdateCompletion`, `useDeleteGame`. Cada uma invalida `['games']`; as que mudam o lançamento invalidam também o histórico do jogo.
  - `src/data/release-history.ts` com `useReleaseHistory(gameId)`.
- Arquivos: `src/data/games.ts`, `src/data/release-history.ts`.
- Reusa: o padrão de `useAddGame` (erro do Supabase vira exceção, invalidação no `onSuccess`).
- Pronto quando: typecheck e knip verdes (exports novos usados pela fase 4 podem ficar para o commit dela se o knip recusar; nesse caso as fases 3 e 4 viram um commit só); unit da camada de dados, se o tester escreveu, passa.

## Fase 4: Detalhe — leitura, edição, cadeado, histórico, links, excluir
- Passos:
  - Mover `src/pages/add-game/*` e `src/pages/game/*` para `src/pages/games/` (spec 4.1) e ajustar os imports do roteador; rodar os testes da F03 para provar que nada mudou.
  - `GamePage` com `GameView` (S1), `ReleaseTimeline` (S3), `ExternalLinks` (S11), `LockButton` (S6), `GameEditForm` (S4, S5, reusando `ReleaseFields` e `CategoryField`), `DeleteGameDialog` (S10), estados de gravação e erro (S12, S13).
- Arquivos: `src/pages/games/*`, `src/app/router.tsx`.
- Reusa: `PageShell`, `Card`, `Button`, `TextField`, `Select`, `Message`, `Dialog`, `PlatformDot`, `BackLink`, `TextLink` de `src/ui/`; `src/pages/home/HomePage.tsx` como referência de página.
- Pronto quando: os e2e UI-DETAIL-*, UI-EDIT-*, UI-LINKS-*, UI-DEL-* passam; testes da F03 continuam verdes; `check:commit` verde.

## Fase 5: status, posse e Ligar ao IGDB
- Passos:
  - `BacklogActions` (R19, S9), `CompleteDialog` (R20, contador), `AbandonDialog` (R22), confirmação do Desfazer (R21), `Completions` com edição de cada zerada (S2).
  - `OwnershipDialog` (R23, S8).
  - `LinkIgdbDialog` (R18, S7) com `SearchPanel`/`ResultCard` e o resumo do que muda.
  - Auditoria de Tab e 390×844 (S15).
- Arquivos: `src/pages/games/*`.
- Reusa: `Dialog`, `RadioGroup`, `Select`, `ChipGroup` de `src/ui/`; `SearchPanel`, `ResultCard`.
- Pronto quando: os e2e UI-BACK-*, UI-ZER-*, UI-OWN-*, UI-LINK-*, UI-LAYOUT-01 passam; `npm run check` e `node .claude/check.mjs` verdes.
