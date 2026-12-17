# Plan: F06 Nota e tempo de jogo

## Phase 1: banco, coleção e cadeados
- Steps: criar a migração, só aditiva (colunas, `check` novos, troca dos `check` de `locked_fields` e `failed_sources`); gerar os tipos; acrescentar os campos a `GameState`, à consulta e à gravação; `score` e `playtime` em `LockableField`, com `lockedAfterEdit` e `linkToIgdb` mantendo esses cadeados (R17, R18).
- Files: `supabase/migrations/<ts>_score_and_playtime.sql`, `src/data/database.types.ts`, `src/data/games.ts`, `src/domain/games/game.ts`, `locks.ts`, `link-igdb.ts`, `src/pages/games/detail-texts.ts` (`FIELD_NAMES`).
- Reuses: `20261216170000_game_refresh.sql` como referência.
- Attention: o primeiro push com a migração a aplica no banco publicado (spec 4.2); não editar o arquivo depois disso.
- Done when: a migração aplica, `npm run db:check-migrations` passa e SVC-DB-01 e os testes da F04 e da F05 passam.

## Phase 2: regras de nota, tempo e identificação
- Steps: comparação de nome e ano e endereço do Metacritic; leitura dos links colados; escolha da nota e do tempo; `applyRefresh` com as três fontes, o que foi pedido, as falhas e as mudanças; contagens do resumo.
- Files: `src/domain/games/source-match.ts`, `source-links.ts`, `score.ts`, `playtime.ts`, `refresh.ts`, `refresh-summary.ts`.
- Reuses: `onPlatform`/`igdbAlias` de `search-choice.ts` para o Steam Deck; `normalizeTitle` como base da comparação.
- Done when: os itens SVC-SCORE, SVC-TIME, SVC-MATCH, SVC-REFRESH e SVC-SUM passam.

## Phase 3: fontes na função
- Steps: instalar `howlongtobeat-ts`; adaptadores com prazo total; nome, anos e tempo no adaptador do IGDB; parâmetros, ordem e status na função; contrato em `shared/`.
- Files: `package.json`, `api/_lib/sources/metacritic.ts`, `howlongtobeat.ts`, `igdb.ts`, `api/game-data.ts`, `shared/game-data.ts`.
- Reuses: `igdb.ts` como modelo de adaptador; `requireUser`, `json`; imports relativos terminam em `.js`.
- Done when: os itens API passam e os da F05 continuam verdes.

## Phase 4: atualizar e mostrar
- Steps: `refreshGame` lê o jogo antes do pedido, envia as identificações e aplica com `requested`; falhas por fonte no painel; nota, tempo e links exatos no Detalhe; `skip` depois de 3 falhas seguidas no Atualizar tudo e o aviso no resumo; nota no cartão de Zerados.
- Files: `src/data/game-refresh.ts`, `src/data/refresh-all.ts`, `src/pages/games/RefreshPanel.tsx`, `GameView.tsx`, `ExternalLinks.tsx`, `detail-texts.ts`, `src/domain/games/external-links.ts`, `src/app/RefreshAllBar.tsx`, `src/pages/completed/CompletedCard.tsx`.
- Reuses: `LockButton`, `Message`, `Row` de `GameView`.
- Done when: os itens UI-REFRESH, UI-ALL e UI-DONE passam.

## Phase 5: corrigir em "Editar"
- Steps: cinco campos com recusas; cadeados; apagar valor sem cadeado ao trocar link ou plataforma; Atualizar em segundo plano ao salvar; conferir os dois tamanhos e o teclado.
- Files: `src/domain/games/edit-game.ts`, `src/pages/games/GameEditForm.tsx`, `detail-texts.ts`.
- Reuses: `TextField`, `useBackgroundRefresh`; campos não tocados como já feito com lançamento e capa.
- Done when: os itens SVC-EDIT, UI-EDIT e UI-LAYOUT passam, e `npm run check` e `node .claude/check.mjs` ficam verdes.
