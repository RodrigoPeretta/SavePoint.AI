# Spec: F06 Nota e tempo de jogo

Lane: full (mundo externo, estrutura de dados)

_PRD: docs/PRD.md#f06. Decisions: nota-tempo/TD-01 a TD-03; architecture/TD-02, TD-05, TD-09, TD-14, TD-15; atualizar/TD-01, TD-02; detalhe-jogo/TD-02; adicionar-jogo/TD-01, TD-04. Depends on: F05._

## 1. Overview

O Atualizar da F05 passa a consultar mais duas fontes, Metacritic (nota) e HowLongToBeat (tempo), e a ler do IGDB o tempo de reserva. A função `/api/game-data` ganha dois adaptadores com status próprio; o domínio decide o que gravar; o app grava sob RLS. O dono corrige à mão (com cadeado) ou colando o link da página certa.

## 2. Scope

**Included:**
- Nota e tempo no Atualizar de um jogo, no automático (ao salvar e ao ligar) e no Atualizar tudo.
- Nota, tempo, indicação de origem e links exatos no Detalhe; nota, horas e links em "Editar".
- Nota da crítica no cartão de Zerados (dívida TD-F10-01).
- Provas que faltavam do Atualizar (dívida TD-F05-02).

**Excluded:**
- Nota e horas nos cartões, na ordenação e no rodapé do Backlog, De olho e Meus jogos (F07, F08, F09); Painel (F11); "Qual jogo agora?" (F12); exportação (F15).
- Nota e tempo automáticos para jogo sem IGDB (R32): só à mão.

## 3. Requirements

**Business rules** (texto completo em `docs/rules.md`):
- **R35** nota da plataforma e nota geral; **R36** tempo: HowLongToBeat e IGDB de reserva; **R37** identificação do jogo certo; **R38** correção à mão e por link.
- Mudam nesta feature: **R17** (cadeados de nota e de tempo), **R18** (ligar ao IGDB não mexe em nota e tempo), **R25** (cadeado) e **R26** (valor vazio). **R32** continua valendo, também para nota e tempo.

**Other requirements**
- **S1** `GET /api/game-data` recebe `igdbId` e, opcionais, `metacritic` (endereço guardado), `hltb` (id guardado) e `skip` (fontes a não consultar). Exige sessão (401) e recusa parâmetro malformado (400) antes de chamar qualquer fonte. Responde 200 com o status de cada fonte.
- **S2** Status do Metacritic e do HowLongToBeat: `ok` com dados; `none` (procurou e nenhum candidato foi aceito, que não é falha); `failed` (`source-down` ou `not-found`); `skipped` (não consultada: pedida em `skip`, ou sem identificação guardada e com o IGDB em falha, sem nome para procurar).
- **S3** Página de desafio anti-robô, recusa, tempo esgotado e resposta que não dá para ler são `source-down`. As requisições se identificam como SavePoint, nunca como navegador, e não se tenta contornar a recusa (nota-tempo/TD-02). A busca do Metacritic não é usada.
- **S4** Identificação guardada que não existe mais (404): a mesma consulta procura de novo pelo nome (R37); sem candidato, `not-found`. Quando passa a usar outra página, a mudança aparece: "O Metacritic mudou de página: confira o link em Editar." (o mesmo para o HowLongToBeat), e o valor sem cadeado da página antiga não é preservado.
- **S5** Uma fonte com falha ou lenta não impede gravar o que veio das outras: cada uma tem prazo próprio, e o app espera mais que a soma dos piores casos. Falha só no tempo do IGDB conta como falha do IGDB só quando o tempo dele seria gravado se tivesse vindo (sem cadeado, e pela R36), e os outros dados dele são gravados.
- **S6** "Atualização parcial" e `failed_sources` trazem toda fonte que falhou; fonte `skipped` mantém a marca que já tinha; `ok` e `none` a tiram. "Atualizado há X dias" conta quando alguma fonte respondeu `ok` ou `none`.
- **S7** O Detalhe mostra depois de atualizar o que mudou e, abaixo, uma linha por fonte com falha: "O IGDB não respondeu. Data, capa e categoria ficaram como estavam.", "O IGDB não tem mais este jogo.", "O IGDB não informou o tempo de jogo.", "O Metacritic não respondeu.", "O HowLongToBeat não respondeu.", "A página do Metacritic não existe mais. Troque o link em Editar.", "A página do HowLongToBeat não existe mais. Troque o link em Editar.". Com falha e sem mudança, não aparece "Nada mudou.".
- **S8** Mudanças novas na lista: "Nota da crítica: 90 → 93", "Nota da crítica: 93" (não havia), com " (nota geral)" quando for; "Tempo: 48,7 h (Main + Extra) · 23,6 h (Main)", com " (IGDB)" quando for. A nota conta quando o número muda. O tempo conta quando uma das horas não havia, quando troca de fonte ou quando uma delas muda 1 h ou mais (comparação em décimos inteiros); mudança menor é gravada sem aparecer.
- **S9** No resumo do Atualizar tudo, entram depois de "categoria nova": "1 nota nova"/"N notas novas" e "1 tempo atualizado"/"N tempos atualizados". Jogo com mudanças e com fonte em falha conta nas mudanças e uma vez em "falha"; "Ver mudanças" mostra as duas coisas.
- **S10** No Atualizar tudo, depois de 3 jogos seguidos com `source-down` do Metacritic ou do HowLongToBeat, essa fonte não é mais consultada até o fim, e o resumo diz uma vez "O HowLongToBeat parou de responder e foi pulado em N jogos.". Resposta `ok` ou `none` zera a contagem.
- **S11** Correção feita durante uma atualização vence: o pedido usa o jogo como está no banco no momento de chamar a função, também em cada passo do Atualizar tudo, e nota ou tempo só são gravados se a identificação do jogo ainda é a que foi enviada. A nota usa a plataforma do jogo no momento de gravar.
- **S12** Detalhe, sempre visível: "Nota da crítica" com "93", "82 (nota geral)" ou "Sem nota"; "Tempo de jogo" com "Main + Extra: 48,7 h" e "Main: 23,6 h" (só os que existem) e "Fonte: IGDB" quando for, ou "Sem tempo". Sem valor e sem identificação, em jogo com IGDB, a linha acrescenta "Se o jogo está no Metacritic, cole o link em Editar." (o mesmo para o HowLongToBeat).
- **S13** Os links externos Metacritic e HowLongToBeat do Detalhe abrem a página exata quando há identificação; sem ela, a busca de hoje.
- **S14** "Editar" ganha "Nota da crítica (0 a 100)", "Main + Extra (horas)", "Main (horas)", "Link do Metacritic" e "Link do HowLongToBeat". Horas aceitam vírgula ou ponto. Recusas: "Nota de 0 a 100, sem casas decimais.", "Horas de 0,1 a 9999,9, com uma casa decimal.", "Use o link da página do jogo no Metacritic.", "Use o link da página do jogo no HowLongToBeat.". Campo não tocado acompanha o jogo atualizado com o formulário aberto. Esvaziar nota ou horas sem link novo põe cadeado: é como dizer que o jogo não as tem.
- **S15** Salvar "Editar" com link ou plataforma diferente, em jogo com IGDB, roda o Atualizar dele em segundo plano, como ao ligar ao IGDB.
- **S16** Cartão de Zerados: "Crítica: 93" ou "Crítica: 82 (geral)" antes de "Nota: 8/10"; sem nota da crítica, nada aparece.
- **S17** Telas em pt-BR, só tokens do tema, por teclado com foco visível, sem rolagem lateral em 390×844 e 1280×800.
- **S18** Jogos já cadastrados continuam válidos e começam sem nota e sem tempo; nada é preenchido pela migração.

## 4. Design

### 4.1 Components

- `api/_lib/sources/metacritic.ts`: `fetchMetacritic(target)`; lê `https://www.metacritic.com/game/<slug>/`. Nome, ano (`datePublished`) e nota geral (`aggregateRating.ratingValue`) vêm do JSON-LD `VideoGame`; as notas por plataforma, dos cartões `data-testid="product-score-card"` (o destino do link diz a plataforma; "tbd" = sem nota).
- `api/_lib/sources/howlongtobeat.ts`: `fetchHowLongToBeat(target)`; único arquivo que importa `howlongtobeat-ts`, com `userAgents` do SavePoint, `retries: 0` e `fetch` global (para o MSW). Saída validada com Zod (G4). Resultados do tipo `hack` são ignorados.
- `target` = `{ saved: <identificação> | null, name: string | null, years: readonly number[] }`.
- `api/_lib/sources/igdb.ts`: `fetchIgdbGame` devolve também o nome, os anos de todos os lançamentos (com `first_release_date`) e o tempo, de `game_time_to_beats` (`hastily`, `normally`, em segundos). Nome e anos ficam na função, fora do contrato.
- `api/game-data.ts`: IGDB primeiro; depois as outras duas em paralelo.
- `src/domain/games/source-match.ts`: `sameName(a, b)`, `pickByNameAndYear(name, years, candidates)`, `metacriticSlug(name)` (R37).
- `src/domain/games/source-links.ts`: `parseMetacriticLink`, `parseHltbLink`, `metacriticUrl`, `hltbUrl` (R38, S13).
- `src/domain/games/score.ts`: `nextScore(game, source)` (R35). `src/domain/games/playtime.ts`: `nextPlaytime(game, hltb, igdb)` (R36), `formatHours(48.7)` → `48,7 h`.
- `src/domain/games/refresh.ts`: `applyRefresh(game, sources, today, requested)`, com `requested` = `{ metacriticSlug, hltbId }` enviados (S11); devolve também `failures` (fonte e motivo). `refresh-summary.ts`: `RefreshResult` `refreshed` ganha `failures`.
- `src/domain/games/locks.ts`: `LockableField` ganha `score` e `playtime` (as duas horas juntas). `edit-game.ts`: campos e recusas de S14.
- `src/data/game-refresh.ts`: lê o jogo antes de chamar a função; `RefreshOutcome.failures` no lugar de `failure`. `src/data/refresh-all.ts`: contagem de falhas seguidas e `skip` (S10).
- Telas: `GameView.tsx`, `GameEditForm.tsx`, `RefreshPanel.tsx`, `ExternalLinks.tsx`, `detail-texts.ts`, `CompletedCard.tsx`, `RefreshAllBar.tsx`.

### 4.2 Data

Migração `supabase/migrations/<ts>_score_and_playtime.sql`, sem tabela nova (dono e RLS não mudam):

| Coluna de `games` | Tipo | Regra |
|---|---|---|
| `critic_score` | `smallint` nulo | 0 a 100 |
| `critic_score_origin` | `text` nulo | `platform` ou `overall`; nulo = à mão ou sem nota; exige nota |
| `metacritic_slug` | `text` nulo | `^[a-z0-9!-]{1,200}$` |
| `playtime_main`, `playtime_main_extra` | `numeric(5,1)` nulo | maior que 0 |
| `playtime_origin` | `text` nulo | `hltb` ou `igdb`; nulo = à mão ou sem tempo; exige algum dos dois tempos |
| `hltb_id` | `integer` nulo | maior que 0 |

Os `check` de `locked_fields` (mais `score`, `playtime`) e de `failed_sources` (mais `metacritic`, `hltb`) são trocados. A migração é só aditiva: colunas novas nulas e `check` trocados por outros que aceitam tudo o que os antigos aceitavam. A Action `migrations` a aplica no banco publicado no primeiro push que a contém, em qualquer branch, antes do merge: o app já publicado tem de continuar funcionando com ela, e, depois desse push, correção só em migração nova.

`GameState` ganha `criticScore`, `criticScoreOrigin`, `metacriticSlug`, `playtimeMain`, `playtimeMainExtra`, `playtimeOrigin`, `hltbId`.

### 4.3 Interfaces

`GET /api/game-data?igdbId=1001&metacritic=hades&hltb=62941&skip=hltb` → 200:

```json
{ "sources": {
  "igdb": { "status": "ok", "data": { "coverUrl": null, "genres": [], "releases": {}, "releasesByOrigin": {},
    "playtime": { "status": "ok", "main": 20, "mainExtra": 30.5 } } },
  "metacritic": { "status": "ok", "data": { "slug": "hades", "overall": 93, "platforms": { "switch": 93, "pc": 93 } } },
  "hltb": { "status": "ok", "data": { "id": 62941, "main": 23.6, "mainExtra": 48.7 } } } }
```

- `metacritic` e `hltb` também podem ser `{ "status": "none" }`, `{ "status": "skipped" }` ou `{ "status": "failed", "reason": "source-down" | "not-found" }`. `playtime` do IGDB: `ok` (números nulos quando não há) ou `{ "status": "failed" }`.
- Horas com uma casa; zero vira nulo. `platforms` usa as chaves do catálogo: `nintendo-switch` → `switch`, `nintendo-switch-2` → `switch2`, `playstation-5` → `ps5`, `playstation-4` → `ps4`, `xbox-series-x` → `xbox-series`, `xbox-one` → `xbox-one`, `pc` → `pc`, `3ds` → `3ds`, `ios-iphoneipad` → `mobile`; Steam Deck lê `pc` no domínio (adicionar-jogo/TD-04).
- 400 `{ "reason": "invalid-id" }` (`igdbId`) ou `{ "reason": "invalid-parameter" }`; 401 como hoje.
- No esquema, fonte ausente vale `skipped`, e `playtime` ausente, `ok` sem números: respostas só com `igdb` continuam legíveis.

### 4.4 Prazos

IGDB: 8 s por chamada, como hoje. Metacritic e HowLongToBeat: 10 s no total cada, com busca e repetição por nome incluídas. App: `REQUEST_TIMEOUT_MS` passa de 35 s para 60 s.

### 4.5 Decisions applied

- architecture/TD-02: a `/api` não grava. TD-05 e TD-14: adaptador isolado, status por fonte, `console.warn` com fonte e motivo. TD-09: ids guardados.
- nota-tempo/TD-03: só o adaptador conhece a biblioteca.

## 5. Testing strategy

- **Unit:** domínio (R35 a R38 e as regras mudadas); adaptadores e função com MSW e fixtures novas em `tests/fixtures/metacritic/` e `tests/fixtures/howlongtobeat/`, reduzidas ao que o adaptador lê.
- **Integração:** colunas, `check` e jogo anterior à migração (`createScratchDb({ exclude })`).
- **E2E:** `/api/game-data` por `page.route`; `gameDataOk` e `routeGameData` (`tests/support/refresh-mocks.ts`) ganham as fontes novas e registram os parâmetros. Nenhum teste chama os sites de verdade.
- Testes da F05 que mudam por esta spec: o texto da falha do IGDB (S7) e a forma de `failure`/`failures`. O comportamento da F05 não muda.
- A leitura dos sites reais é conferida no app local, na conferência humana (decisão do dono). Que os sites respondem à Vercel já foi provado (nota-tempo, evidência).

## 6. Assumptions and local choices

- **Nome do IGDB, não o do cadastro,** para procurar: é o nome oficial, e o título pode ter sido editado.
- **Anos de todos os lançamentos do IGDB:** o primeiro pode ser o do acesso antecipado e recusaria o jogo certo.
- **Sem ano, sem identificação automática:** um jogo anunciado sem data receberia a nota de um antigo de mesmo nome.
- **Trocar a plataforma apaga só a nota vinda do Metacritic e sem cadeado:** o tempo é do jogo, não da plataforma. Se a busca falhar, fica sem nota até a próxima atualização.
- **Dois tempos, uma fonte:** com o HowLongToBeat tendo só o Main, vale só ele, e o jogo fica sem Main + Extra, mesmo que o IGDB o tenha (decisão do dono, 2026-12-16).
- **Jogo só com o Main nas somas de horas:** se conta como "sem tempo" não é decidido aqui; fica para a spec da F09 (decisão do dono, 2026-12-16). A F06 só guarda e mostra os dois tempos.
- **Um cadeado para as duas horas:** corrigir uma sem proteger a outra misturaria fontes.
- **Página colada que não existe** também é procurada pelo nome (S4), com aviso: um link cortado na cópia pode voltar para a página que o dono quis evitar, e o aviso manda conferir. Guardar que o link foi colado exigiria mais colunas.
- **Sem preenchimento dos jogos atuais:** "Atualizar todos os jogos" os preenche.

### Limites conhecidos

- A leitura depende do formato dos dois sites; quando mudar, a fonte falha até o adaptador ser corrigido.
- Jogo cujo nome no IGDB difere do nome no site não é encontrado sozinho ("Pokémon HeartGold Version"): link ou valor à mão.

## As built

- Jogo e tempo do IGDB são pedidos em paralelo, com o pedido de token compartilhado: o pior caso cai de 66 s para 42 s (R-CODE-02, 277f229); jogo ausente do IGDB passa a custar também a consulta de tempo.
- Metacritic: nome de página com " (AAAA)" no fim é comparado também sem o ano; sem `datePublished`, vale o ano do nome (H-01, 22330d3).
- Metacritic: a procura pelo nome abre o endereço sem ano e `<endereço>-<ano>` para cada ano de lançamento no IGDB, em paralelo, e escolhe pela R37 (H-02, f7e6650). Candidata fora do ar só vale quando nenhuma página foi escolhida; a mesma página por dois endereços conta uma vez.
- Decisões do desenvolvimento (`Ruling:`): jogo sem ano no IGDB não é procurado nos sites; "!" fica no endereço do Metacritic; `skip` recebe os sites separados por vírgula; página que deixou de existir conta como resposta do site (S10); mudança saindo de nota geral mostra "82 (nota geral) → 85"; o tempo não tocado da página antiga do HowLongToBeat sai mesmo com o outro digitado; cadeado existente fica ao colar um link novo; resposta sobre página que já não é a guardada não muda nada.
- Dívida: TD-F06-01 a TD-F06-06 (`docs/tech-debt.md`), todas aceitas.
- Conferência humana: H-01 e H-02 achados no site real com Ocarina of Time e corrigidos; aprovado pelo dono em 2026-12-17.

