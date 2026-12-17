# Plan: F10 Zerados

## Phase 1: regras da lista no domínio
- Steps: anos e plataformas com zerada; lista por mês com total e média (R33, R34, S1 a S3); título do mês; mover `platformName` para o catálogo e ajustar quem o importa.
- Files: `src/domain/games/completed-list.ts`, `src/domain/dates.ts`, `src/domain/platforms/catalog.ts`, `src/pages/games/detail-texts.ts`, `GameView.tsx`, `GameEditForm.tsx`.
- Reuses: `GameState` e `Completion` de `game.ts`; `yearOf`; `tests/factories/game.ts`; `delay.ts` como referência de regra pura.
- Done when: os itens SVC passam e `check:commit` está verde.

## Phase 2: capa única e volta com filtros
- Steps: criar `GameCover` em `src/ui` a partir do que existe em `GameView` e usá-lo também em `ResultCard` (S11); `BackState.search` em `BackLink` (S6).
- Files: `src/ui/GameCover.tsx`, `src/ui/BackLink.tsx`, `src/pages/games/GameView.tsx`, `src/pages/games/ResultCard.tsx`.
- Reuses: `GameCover` atual de `GameView.tsx`; os tamanhos de hoje não mudam.
- Done when: UI-COVER-01 passa e os testes da F03, F04 e F17 continuam verdes.

## Phase 3: tela Zerados
- Steps: exportar `useGames`; estados de carga, erro e vazio; filtros no endereço; topo com total e média; grupos por mês e cartão que abre o Detalhe.
- Files: `src/data/games.ts`, `src/pages/completed/CompletedPage.tsx`, `src/pages/completed/CompletedCard.tsx`, `src/pages/completed/CompletedFilters.tsx`.
- Reuses: `Select`, `ChipGroup`, `PlatformBadge`, `EmptyState`, `Message`, `Button`, `GameCover`; estados de erro como em `GamePage.tsx`; `localYear`.
- Done when: os itens UI passam, os dois tamanhos foram vistos no app e `npm run check` está verde.
