# Convenções

Convenções criadas pelas features que as próximas devem reutilizar em vez de reinventar. Uma linha por convenção, com o arquivo onde ela vive. `spec-writer` e o tester leem este arquivo.

## Dados e domínio

- Datas locais do aparelho (G8): `localToday()` (`'YYYY-MM-DD'`) e `localYear()` em `src/domain/dates.ts`; funções de domínio recebem `today` como parâmetro em vez de ler o relógio. (F03)
- Lançamento como precisão + data do início do período (nula quando TBD): `validateRelease`, `formatRelease`, `releaseYear` em `src/domain/games/release.ts`. (F03)
- Categorias: gênero do catálogo (`GENRE_CATALOG`, `src/domain/games/genres.ts`) por chave em `category_genre`, ou categoria criada em `account_categories` por `account_category_id` (FK composta com `user_id`). (F03, adicionar-jogo/TD-02)
- Plataformas ↔ IGDB: `igdbIds` por plataforma em `src/domain/platforms/catalog.ts`; na conversão de volta, a primeira chave do catálogo vence (id 6 → `pc`). (F03, adicionar-jogo/TD-04)
- Comparação de títulos sem maiúsculas, acentos e espaços extras: `normalizeTitle` em `src/domain/games/duplicate.ts`. (F03)
- Nome e foto da conta: `useAccount()` em `src/data/auth.ts` (da sessão, só para exibição, nunca para permissão). (F17, layout-visual/TD-02)
- Coleção de jogos carregada uma vez e telas derivam dela: `src/data/games.ts` (chave de query `['games']`). (F03, architecture/TD-15)
- Tipo do jogo no domínio: `GameState` em `src/domain/games/game.ts` (o `Game` de `src/data/games.ts` é esse tipo); regras recebem e devolvem patches com os nomes camelCase dele. (F04)
- Meses guardados como o dia 1 (`YYYY-MM-01`): `monthStart`, `formatMonth` (`mar/2026`), `formatDay` e `isCalendarDate` em `src/domain/dates.ts`; faixa jan/1970 até o mês atual em `src/domain/games/month-range.ts`. (F04)
- Cadeado por campo em `games.locked_fields` (`release`, `cover`, `category`): `lockedAfterEdit` e `unlock` em `src/domain/games/locks.ts`; campo novo travável exige mudar o `check` por migração. (F04, detalhe-jogo/TD-02)
- Histórico de lançamento gravado só pelo trigger do banco e embutido na coleção: `game.releaseHistory`, mais antiga primeiro, com `countsAsDelay`. Toda gravação de lançamento pelo app escreve precisão, data, origem e marca juntas. (F04 e F05, detalhe-jogo/TD-01, atualizar/TD-01)
- Selo e contador de adiamento calculados, nunca guardados: `releaseBadge(game, today)`, `delayCount`, `isReleased` em `src/domain/games/delay.ts`. (F05, atualizar/TD-01)
- Atualizar um jogo: regras em `applyRefresh` (`src/domain/games/refresh.ts`); disparo em segundo plano com `useBackgroundRefresh()` e no Detalhe com `useRefreshGame(id)` (`src/data/game-refresh.ts`). Gravação que depende do valor lido usa `writeGameIfUnchanged` (`src/data/games.ts`). (F05)
- Atualizar tudo de uma lista: `useStartRefreshAll()` (`src/data/refresh-all.ts`) recebe os ids a percorrer, ou `null` para todos; um por vez no app inteiro, com a faixa já no `AppLayout`. (F05)
- Zeradas em `game_completions`, embutidas na coleção (`Game.completions`, mais recente primeiro); Zerei e Desfazer só pelas funções `complete_game`/`undo_completion` (`useCompleteGame`, `useUndoCompletion`). F10/F11 contam zeradas, não jogos `ZERADO`. (F04, detalhe-jogo/TD-03)
- Ações de backlog reutilizáveis pelas listas: `availableActions` e `applyBacklogAction` em `src/domain/games/backlog.ts`, `useBacklogAction` em `src/data/games.ts`. (F04)
- Lista de uma aba: `useGames(select)` em `src/data/games.ts` e regra pura no domínio que recebe os jogos e os filtros (referência: `src/domain/games/completed-list.ts` e `src/pages/completed/`). (F10, architecture/TD-15)
- Nome de plataforma a partir da chave guardada, com ou sem catálogo: `platformName` em `src/domain/platforms/catalog.ts`; meses por extenso: `MONTH_NAMES` e `formatMonthTitle` ("Setembro/2024") em `src/domain/dates.ts`. (F10)
- Adicionar jogo e Detalhe na mesma pasta de página `src/pages/games/` (uma página não importa outra). (F04)

## API

- Funções `/api` com fonte externa exigem sessão: `requireUser` em `api/_lib/auth.ts`, resposta 401 `{ reason: 'unauthorized' }`. (F03, adicionar-jogo/TD-01)
- Adaptador de fonte externa em `api/_lib/sources/<fonte>.ts` (IGDB + token Twitch em `api/_lib/sources/igdb.ts`); variáveis da fonte opcionais em `api/_lib/env.ts`, repassadas ao dev server em `vite.config.ts` e documentadas vazias em `.env.example`. (F03)
- Contratos app↔api com limites compartilhados em `shared/<função>.ts` (ex.: `shared/games-search.ts`). (F03)
- Chamada do app a uma função `/api` com sessão: `apiGet(path, { token, signal })` em `src/data/api-client.ts`, com `sessionToken()` de `src/data/session-token.ts`. (F03, F05)
- Dados de um jogo por fonte em `/api/game-data` (`shared/game-data.ts`): sempre 200, com `ok` ou `failed` e o motivo em cada fonte; fonte nova entra em `sources` e no `check` de `games.failed_sources`. (F05)

## UI

- Componentes de formulário acessíveis em `src/ui/`: `Select` (select nativo com rótulo e erro), `RadioGroup` (rádios nativos), `ChipGroup` (chips `role="radio"` com roving tabindex), `Dialog` (Radix). (F03)
- `Dialog` devolve o foco ao botão que o abriu (sem precisar do `Trigger` do Radix); `TextArea` com contador `<n>/<limite>` e erro acima do limite. (F04)
- Dois layouts com corte em 1024 px só por CSS (`lg:` e `max-lg:` do Tailwind), sem ler a largura em JavaScript; o que não vale no tamanho atual fica com `display: none`. Como os dois ficam no DOM, testes buscam por papel ou filtram por visível. (F17)
- Telas com sessão são filhas de `AppLayout` (`src/app/AppLayout.tsx`: navegação lateral, "Pular para o conteúdo"); as abas acrescentam `TabsLayout`. `PageShell` tem o único `<main>` e recebe em `top` a linha acima do título ("Voltar" ou o logotipo). (F17)
- Plataforma na tela: `PlatformBadge` (`platform`, `name`: fundo cheio na cor da plataforma e o nome completo em branco, sem símbolo nem sigla); chip de plataforma: `platform` na opção do `ChipGroup`; as cores vêm de `PLATFORM_FILL` (`src/ui/platform-fill.ts`) e dos tokens `--color-platform-*`. Fora do catálogo, só o texto. (F17, layout-visual/TD-03)
- Fontes dos títulos: nome da tela e "SavePoint" em Jersey 10 (`font-pixel` com `text-pixel-title` ou `text-pixel-brand`, sempre `font-normal`: a fonte só tem o peso 400); `titleFont="display"` no `PageShell` quando o título é texto do usuário, como o nome do jogo. Cartões, diálogos e listas vazias em Chakra Petch (`font-display`). Cada fonte tem o aviso e a licença OFL em `public/licenses/<fonte>.txt`, copiados do `LICENSE` do pacote `@fontsource`; fonte nova entra também ali. (F17, estrutura-app/TD-02)
- Ícones de interface: `Icon` em `src/ui/icons.tsx`; desenho novo entra também em `public/licenses/bootstrap-icons.txt`. (F17, layout-visual/TD-03)
- Lista vazia: `EmptyState` recebe `hint` (celular) e `desktopHint` (computador), cada um citando o botão que existe naquele tamanho. (F17)
- Aba de origem de uma tela secundária: `originTab(location.state)` em `src/ui/BackLink.tsx`. (F17)
- Filtros de uma lista no endereço (`useSearchParams` com `replace`), com o padrão fora dele; o cartão passa `BackState { from, search }` ao Detalhe e "Voltar" retorna à mesma vista. (F10)
- Capa de jogo, com a inicial do título quando falta ou não carrega: `GameCover` em `src/ui/GameCover.tsx` (`small` na busca, `card` nas listas, `large` no Detalhe). (F10)
- Foco que sumiria com o botão removido vai para o conteúdo: `useContentFocus(view)` (`src/lib/use-content-focus.ts`) na troca de tela ou de formulário; `Dialog` já faz isso ao fechar. (F17)
- Controle que está gravando usa `aria-disabled` e ignora cliques, não `disabled`, que tira o foco do teclado (`src/ui/Toggle.tsx`). (F17)
- Progresso de trabalho longo: `ProgressBar` (`src/ui/ProgressBar.tsx`), faixa no alto do conteúdo que ocupa espaço em vez de cobrir a tela. (F05)
- Degradê por aba: `data-tab` no elemento; o tom é `--tone-<aba>` em `theme.css`. Botões `success` (verde) e `danger` (vermelho) em `Button`. (F17)

## Testes

- Jogos de uma conta de teste gravados com o cliente da própria conta: `insertGame` e `runnerYear` em `tests/support/games-db.ts`. (F03)
- Mais ajudantes de jogo em `tests/support/games-db.ts`: `updateGame`, `completeGame`, `readCompletions`, `readReleaseHistory`; jogo no formato da coleção para testes de domínio: `makeGame` em `tests/factories/game.ts`. (F04)
- Banco descartável num estado anterior: `createScratchDb({ exclude })`, `applyMigration(file)` e `migrationFile(suffix)` em `tests/support/scratch-db.ts`. (F04)
- Respostas cruas do IGDB/Twitch para MSW em `tests/fixtures/igdb/`; respostas da função `/api/games-search` para rotas do e2e em `tests/fixtures/games-search/`. (F03)
- `/api/game-data` no e2e: a rota padrão de `tests/support/e2e-fixtures.ts` responde fonte fora do ar; `routeGameData`, `gameDataOk`, `gameDataFailed`, `igdbRow` e `navigateInApp` (troca de tela sem recarregar) em `tests/support/refresh-mocks.ts`. (F05)
- E2E com capas do IGDB roteia `https://images.igdb.com/**` para um PNG 1×1, para não gerar erro de console. (F03, `tests/e2e/add-game.spec.ts`)
- Layout nos dois tamanhos: `PHONE`, `DESKTOP`, `sideNav`, `mainNav`, `tabTo`, `walkWithTab`, medidas de contraste e de pixels e os jogos do contrato da F17 em `tests/support/layout.ts`; contas com nome e foto em `tests/support/layout-fixtures.ts`; capas de uma cor em `tests/fixtures/covers/`. (F17)
- Histórico de zeradas do contrato da F10 e jogo com título e comentário no limite: `seedHistorico` e `seedLongCompletion` em `tests/support/completed-fixtures.ts`. (F10)
- Sites externos em testes de unidade e integração (MSW): `routeSites`, `htmlFixture`, `jsonFixture` e as respostas prontas `NOT_FOUND`, `FORBIDDEN`, `SERVER_ERROR`, `CHALLENGE`, `UNREADABLE` em `tests/support/source-mocks.ts`; páginas em `tests/fixtures/metacritic/` e `tests/fixtures/howlongtobeat/`. (F06)
- Sites externos no e2e: `mockMetacritic` e `mockHltb` em `tests/support/refresh-mocks.ts`. (F06)
- Adaptador de um site novo: identificação honesta `USER_AGENT`, tempo limite `SITE_TIMEOUT_MS` e `lookUp` (link guardado primeiro, procura pelo nome só se a página sumiu) em `api/_lib/sources/site.ts`; nunca a busca do site. (F06)
