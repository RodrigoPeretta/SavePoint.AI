# Spec: F05 Atualizar: dados do IGDB e adiamento

Lane: full (mundo externo, estrutura de dados, tamanho)

_PRD: docs/PRD.md#f05. Decisions: atualizar/TD-01, TD-02; architecture/TD-02, TD-05, TD-08, TD-09, TD-12, TD-14, TD-15; detalhe-jogo/TD-01, TD-02; adicionar-jogo/TD-01 a TD-04. Depends on: F04, F17._

## 1. Overview

O app passa a buscar no IGDB a data, a capa e os gêneros de um jogo já cadastrado, um por vez ou todos em sequência, e a reconhecer adiamentos. Uma função `/api` nova consulta a fonte e devolve o status dela; o domínio aplica as regras; o app grava sob RLS; o trigger existente registra o histórico. A F06 acrescenta fontes à mesma função, e a F07 a F09 e a F14 usam o mesmo Atualizar tudo com a lista delas.

## 2. Scope

**Included:**
- Atualizar no Detalhe, ao salvar um jogo do IGDB e depois de "Ligar ao IGDB".
- "Atualizar todos os jogos" em Configurações, com progresso em todas as telas, Cancelar e resumo.
- Selos "Adiado (n×)" e "Lançado" no Detalhe, ano da lista De olho seguindo a data, pergunta "Foi adiado ou é correção?".
- Ordem de regiões do IGDB na busca (F03) e no Atualizar.

**Excluded:**
- Nota e tempo de jogo (F06).
- Botão Atualizar tudo em cada lista e selos nos cartões (F07, F08, F09). **Que o Atualizar tudo respeita os filtros da lista é provado nos contratos da F07, da F08 e da F09;** aqui o botão de Configurações atualiza todos os jogos, e o mecanismo recebe a lista de ids a percorrer.
- Sugestão de atualizar após 30 dias (F07); animações (F16).

## 3. Requirements

**Business rules** (texto completo em `docs/rules.md`):
- **R14** o que conta como adiamento e o contador; **R15** quando o jogo está lançado.
- **R25** (A1) cadeado; **R26** (A2) valor vazio; **R27** ordem de regiões; **R28** troca de origem só conta se a origem anterior também adiou; **R29** correção à mão; **R30** ano da lista De olho; **R31** categoria trocada ao adicionar; **R32** jogo sem IGDB.
- R13 (histórico pelo banco), R17 e R18 continuam valendo.

**Other requirements**
- **S1** `GET /api/game-data?igdbId=<n>` exige sessão (401), recusa id que não seja inteiro positivo (400) e responde 200 com o status de cada fonte, mesmo quando a fonte falha (A5).
- **S2** O status do IGDB é `ok` com dados, ou `failed` com `source-down` (fora do ar, tempo esgotado, resposta inesperada, sem credenciais) ou `not-found` (o id não existe mais).
- **S3** Atualizar no Detalhe: o botão "Atualizar" aparece em jogo com IGDB; enquanto roda, mostra "Atualizando…" e ignora novos toques.
- **S4** No fim, o Detalhe lista o que mudou ("Lançamento: 15/03/2027 → 20/05/2027 (adiado)", "Lista De olho: 2027 → 2028", "Capa nova", "Categoria: Aventura → RPG") ou mostra "Nada mudou.".
- **S5** Falha do IGDB: o jogo fica como estava, ganha a marca "Atualização parcial" e aparece "O IGDB não respondeu. O jogo ficou como estava." (ou "O IGDB não tem mais este jogo."). A marca sai na próxima atualização que der certo. Uma fonte com falha não impede gravar o que veio das outras.
- **S6** Falha ao chegar na `/api` ou ao gravar: "Não foi possível atualizar. Tente de novo."; nada muda no jogo.
- **S7** O Detalhe mostra "Atualizado hoje", "Atualizado há 1 dia", "Atualizado há X dias" ou "Nunca atualizado" (dias de calendário no fuso do aparelho; conta a última vez em que alguma fonte respondeu). Jogo sem IGDB mostra "Ligue ao IGDB para atualizar." e não tem o botão.
- **S8** Ao salvar um jogo novo do IGDB e ao concluir "Ligar ao IGDB", o Atualizar dele roda sozinho, em segundo plano. Falha nele não desfaz o cadastro nem a ligação.
- **S9** Edição feita durante a atualização vence: as regras são aplicadas ao jogo como está no banco no momento de gravar, e a gravação só vale se o jogo não mudou desde essa leitura; se mudou, lê e aplica de novo uma vez.
- **S10** Selos no Detalhe: "Adiado (n×)" (aviso) antes do lançamento com n ≥ 1; "Lançado" (sucesso) a partir do lançamento; nenhum nos outros casos.
- **S11** No histórico de lançamento, as entradas que contaram como adiamento têm a marca "adiado".
- **S12** "Foi adiado ou é correção?": ao salvar "Editar" com mudança que contaria como adiamento, um diálogo oferece "Foi adiado", "É correção" e "Voltar" (nada é salvo, o formulário fica como estava).
- **S13** "Atualizar todos os jogos" em Configurações → Dados: percorre em sequência todos os jogos da conta com IGDB, com cerca de 1 s entre o fim de um e o começo do outro. Sem nenhum jogo com IGDB, vai direto ao resumo (ou "Nenhum jogo para atualizar." na conta vazia). Desligado sem conexão.
- **S14** Enquanto roda, uma faixa mostra "Atualizando 7 de 31" e "Cancelar" em todas as telas com sessão, sem cobrir a navegação nem o "+". N conta só os jogos com IGDB.
- **S15** Cancelar para depois do jogo em curso, sem começar outro; o que já foi atualizado fica. Sair da conta e fechar ou recarregar o app equivalem a Cancelar, sem resumo.
- **S16** Só um Atualizar tudo por vez: durante ele, o botão de Configurações mostra "Atualizando…" e não começa outro.
- **S17** Falha em um jogo não para os outros. Ficar sem conexão para a sequência: "Sem conexão: parou em 7 de 31."
- **S18** No fim, a faixa vira o resumo, com a contagem de jogos por tipo, omitindo as zeradas: "2 adiados · 1 data nova · 1 capa nova · 1 categoria nova · 3 sem IGDB · 1 falha"; sem nada a contar, "Nada mudou.". Cancelado, começa por "Cancelado em 7 de 31". Tocar em "Ver mudanças" abre a lista por jogo (título com link para o Detalhe, o que mudou, falhas e sem IGDB); "Fechar" tira a faixa.
- **S19** Jogos cadastrados antes da F05: a data de jogo ligado ao IGDB e sem cadeado fica com origem não registrada, e a primeira atualização não conta como adiamento (R28); categoria criada pela conta em jogo ligado ao IGDB ganha cadeado.
- **S20** Trocar a plataforma do jogo em "Editar" sem mudar a data deixa a origem da data como não registrada (R28): a data da plataforma nova não é adiamento.
- **S21** Telas em pt-BR, só tokens do tema, funcionando por teclado com foco visível em 390×844 e 1280×800; início, fim e falha são anunciados a leitor de tela.

## 4. Design

### 4.1 Components

- `api/game-data.ts`: função `GET` (copiar `api/games-search.ts`).
- `api/_lib/sources/igdb.ts`: extrai de `searchIgdb` a chamada com token e renovação; acrescenta `fetchIgdbGame(igdbId): Promise<Result<IgdbGameData, 'source-down' | 'not-found'>>`; `FIELDS` ganha `release_dates.release_region.region` e `release_dates.status.name`; o mapeamento dos registros usa `pickRelease`, no lugar de `earlier`.
- `shared/game-data.ts`: esquema Zod da resposta. `shared/games-search.ts`: cada item de `releases` ganha `origin: string`.
- `src/domain/games/igdb-release.ts`: `pickRelease(entries)`, com `entries` de `{ release, region, status }`; devolve `{ release, origin } | null` (R27), e `releasesByOrigin(entries)`, a data de cada origem (R28): em `pickRelease`, havendo algum registro com data, os TBD são descartados antes da ordem de regiões. `origin` = chave da região (`brazil`, `worldwide`, `north_america`, `europe`, `australia`, `new_zealand`, `japan`, `asia`, `korea`, `china`, `unspecified`), com `:early` para acesso antecipado, alfa e beta.
- `src/domain/games/delay.ts`: `lastPossibleDay(release)`, `isReleased(release, today)`, `isDelay(previous, next, recordedOn)`, `sameOrigin(previous, next)`, `mayCountAsDelay(current, nextOrigin, previousOriginNow, today)`, `delayCount(history)`, `releaseBadge(game, today)` (R14, R15, R28).
- `src/domain/games/watch-year.ts`: `watchYearAfterRelease(game, nextRelease, today)` (R30), usado pelo Atualizar e por `validateGameEdit`.
- `src/domain/games/refresh.ts`: `applyRefresh(game, sources, today)` → `{ patch, changes }` (R25, R26, R28, R30, S5); `changes` é a lista tipada que o Detalhe e o resumo mostram.
- `src/domain/games/refresh-summary.ts`: `refreshable(games)`, `summarize(results)` (R32, S18). `src/domain/games/refresh-age.ts`: `daysSince(instant, today)` (S7).
- `src/domain/games/edit-game.ts`: o resultado válido traz `needsDelayAnswer: boolean`; `GameEdit` ganha a origem, a marca e o ano da lista. `new-game.ts`: `lockedFields` (R31) e `releaseOrigin`.
- `src/data/game-refresh.ts`: `refreshGame(id)`, `useRefreshGame()` (com `mutationKey ['refresh', id]`, para o Detalhe ver também a atualização automática). `src/data/refresh-all.ts`: estado do Atualizar tudo fora do React, `startRefreshAll(ids)`, `cancelRefreshAll()`, `useRefreshAll()`.
- `src/pages/games/RefreshPanel.tsx` (S3 a S7), `DelayQuestionDialog.tsx` (S12); `src/app/RefreshAllBar.tsx` em `AppLayout` (S14 a S18), com a parte visual em `src/ui/ProgressBar.tsx`.
- `src/data/release-history.ts` sai: `ReleaseTimeline` lê `game.releaseHistory`.

### 4.2 Data

Migração `supabase/migrations/<ts>_game_refresh.sql`, sem tabela nova (RLS e dono não mudam):

| Coluna | Tipo | Regra |
|---|---|---|
| `games.refreshed_at` | `timestamptz` nulo | última vez em que alguma fonte respondeu |
| `games.failed_sources` | `text[] not null default '{}'` | `check` contido em `{igdb}` (a F06 acrescenta as suas) |
| `games.release_origin` | `text` nulo | nulo = digitada à mão ou sem data de fonte; `check` `^[a-z_]+(:early)?$`; `unknown` = origem não registrada |
| `games.release_counts_as_delay` | `boolean not null default true` | marca da última mudança de lançamento |
| `release_history.counts_as_delay` | `boolean not null default true` | copiada pelo trigger |

- `record_release_history()` é redefinida por `create or replace` para copiar a marca; o restante fica igual (`security invoker`, `search_path` vazio).
- Preenchimento (S19): `release_origin = 'unknown'` em jogo com `igdb_id`, sem cadeado em `release` e com data; cadeado `category` em jogo com `igdb_id` e `account_category_id`.
- `GameState` ganha `refreshedAt`, `failedSources`, `releaseOrigin` e `releaseHistory` (mais antiga primeiro: `id`, `release`, `recordedAt`, `countsAsDelay`); a consulta da coleção embute `release_history`.
- Toda gravação de lançamento pelo app escreve precisão, data, origem e marca juntas.

### 4.3 Interfaces

`GET /api/game-data?igdbId=1001` → 200:

```json
{ "sources": { "igdb": { "status": "ok", "data": {
  "coverUrl": "https://images.igdb.com/igdb/image/upload/t_cover_big/co5vmg.jpg",
  "genres": ["adventure", "rpg"],
  "releases": { "switch": { "precision": "day", "date": "2027-03-15", "origin": "brazil" } },
  "releasesByOrigin": { "switch": {
    "brazil": { "precision": "day", "date": "2027-03-15" },
    "worldwide": { "precision": "day", "date": "2027-05-20" } } } } } } }
```

ou `{ "sources": { "igdb": { "status": "failed", "reason": "source-down" | "not-found" } } }`. Erros: 400 `{ "reason": "invalid-id" }`, 401 `{ "reason": "unauthorized" }`. Sem data em região nenhuma e com registro TBD, o lançamento vem como `precision: "tbd"`, com a origem da primeira região com TBD; plataforma sem registro legível não aparece em `releases`. Steam Deck usa o registro do PC, como na F03. `releasesByOrigin` traz a data de cada origem da plataforma, inclusive TBD, com o desempate da R27 dentro da origem (R28); sem o campo, o app o lê como vazio e a troca de origem não conta.

### 4.4 Fluxo de uma atualização

1. Chama `/api/game-data`.
2. Lê o jogo do banco, com `updated_at`.
3. `applyRefresh` calcula o que gravar com as regras.
4. Grava só se `updated_at` ainda for o lido; senão repete os passos 2 a 4 uma vez (S9). Jogo excluído no meio: termina sem erro.
5. Invalida a coleção.

A marca de adiamento da gravação é `mayCountAsDelay`: verdadeira quando a origem atual é nula (data à mão) ou igual à nova, ou quando a origem mudou e o registro de agora da origem atual adiou em relação à data guardada (R28). O selo ainda exige que a data mostrada seja adiamento pela R14.

### 4.5 Decisions applied

- architecture/TD-02: a `/api` não grava; as regras rodam no app. TD-12: o laço vive no app aberto. TD-14: status por fonte, `console.warn` só em `api/`.
- atualizar/TD-01: nenhum contador guardado. atualizar/TD-02: comparação de região e de situação por nome, sem maiúsculas, espaços, hífens ou sublinhados.

## 5. Testing strategy

- **Unit:** domínio com `today` fixo e fuso `America/Sao_Paulo`; adaptador e função com MSW e fixtures em `tests/fixtures/igdb/`.
- **Integração:** colunas, `check`, trigger e preenchimento (`createScratchDb({ exclude })` sem a migração `game_refresh` e as posteriores, depois `applyMigration`).
- **E2E:** `/api/game-data` sempre respondida por `page.route`. **Nenhum teste pode chegar ao IGDB:** a partir da F05, salvar e ligar um jogo disparam o Atualizar, então `tests/support/e2e-fixtures.ts` ganha uma rota padrão para `**/api/game-data*` (200, `igdb` com `failed`/`source-down`), que cada teste troca quando precisa.
- As fixtures de `tests/fixtures/games-search/` ganham `origin`.
- Datas dos e2e relativas ao ano do runner (`runnerYear`).

## 6. Assumptions and local choices

- O próprio dia do lançamento já conta como "Lançado" (R15): é quando o jogo está à venda.
- TBD só vale quando nenhuma região tem data (decisão do dono, 2026-12-16): uma data conhecida em qualquer região informa mais que um TBD. Se o jogo vira TBD em todas e a primeira região com TBD não é a da data anterior, a mudança é troca de origem e conta se a região anterior também virou TBD (R28, revista em 2026-12-16).
- Acesso antecipado que vira lançamento completo é troca de origem (R28), pelo mesmo motivo da troca de região: são lançamentos diferentes.
- Data digitada à mão e depois atualizada pelo IGDB para mais tarde conta como adiamento: a data à mão é a referência que o dono tinha.
- Registros do IGDB cancelados ou de encerramento de servidores não são lançamento e são ignorados.
- A correção também segue R30: a lista acompanha a data corrigida.
- "Ligar ao IGDB" dispara o Atualizar para o jogo não ficar "Nunca atualizado" logo depois de ligado.
- Jogo com IGDB mas com falha de rede até a `/api` não ganha "Atualização parcial": nenhuma fonte foi consultada.
- Os nomes exatos de `status` e de `release_region` só aparecem em respostas reais; a conferência humana inclui buscar e atualizar um jogo de verdade.

### Limites conhecidos da R28

Aceitos pelo dono em 2026-12-16. Nestes casos um adiamento se perde:
- **Adiamento depois da troca:** o registro do Brasil aparece com data mais tarde e o mundial, ainda parado, só adia numa atualização seguinte. O app já segue o Brasil.
- **Registro trocado de origem:** o IGDB muda a região ou o tipo do próprio registro e adia a data junto. A origem anterior não existe mais na resposta, e não há como distinguir.
- **Origem não registrada:** um jogo anterior à F05, ou que trocou de plataforma (S20), adia antes da primeira atualização.
- **Já gravados:** mudanças gravadas como "não conta" antes desta revisão continuam assim; a resposta antiga do IGDB não foi guardada.

No sentido contrário, basta a origem anterior ficar mais vaga (15/03/2027 → "mar/2027") para a troca contar, se a data mostrada também for adiamento.

## As built

Conferido pelo dono em 2026-12-16. Um ciclo de correção.

- **4.1:** `refreshGame` recebe `{ id, igdbId }`, e não só o id. `sessionToken` ficou em `src/data/session-token.ts`.
- **S8:** a atualização é uma mutação do cache, não da tela, e continua quando a tela que a iniciou fecha. O Detalhe mostra o resultado de uma iniciada até 60 s antes de ele abrir.
- **S9:** com "Editar" aberto, data, capa e categoria não tocadas acompanham o jogo atualizado.
- **S13:** a sequência vai do jogo cadastrado há mais tempo ao mais novo. Se um jogo já está sendo atualizado, ela espera essa atualização e usa o resultado (`joinOrStartRefresh`, R-CODE-51).
- **S14:** a faixa ocupa espaço no alto do conteúdo, em vez de flutuar.
- **R27:** registro de lançamento ilegível no IGDB é ignorado; só o formato 7 é TBD.
- **Testes:** casos a mais para R27 (região antes de acesso antecipado) e R30 (TBD conta do ano da lista e respeita o limite), R-TEST-01 e R-TEST-02.
- **Dívida:** TD-F05-01 aceita; TD-F05-02 agendada para a F06.
- **R28, depois do fechamento (2026-12-16):** a troca de origem passou a contar quando a origem anterior também adiou (`docs/changes/2026-12-16-adiamento-na-troca-de-origem.md`).
