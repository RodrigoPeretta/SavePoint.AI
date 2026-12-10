# Spec: F04 Detalhe do jogo

Lane: full (irreversível: excluir apaga dados do usuário; estrutura de dados: cadeado, histórico, zeradas; tamanho: 9 critérios no PRD)

_PRD: docs/PRD.md#f04-detalhe-do-jogo. Decisões: detalhe-jogo/TD-01, TD-02, TD-03; adicionar-jogo/TD-01 a TD-04; architecture/TD-02, TD-06, TD-08, TD-09, TD-15; login-acesso/TD-01; project-base/TD-09. Depende de: F03._

## 1. Visão geral

O Detalhe (`/jogos/:id`) deixa de ser a tela provisória da F03 e passa a ser o lugar único para ver e corrigir um jogo e mudar seu status: edição de todos os campos com cadeado nos campos que as fontes externas preenchem, "Ligar ao IGDB", linha do tempo das datas de lançamento, mudança de posse, ações de backlog com zeradas próprias (rejogar e desfazer), links externos e exclusão.

Partes tocadas ou criadas:
- **Banco:** uma migração `game_detail` com colunas novas em `games`, as tabelas `release_history` (preenchida por trigger) e `game_completions`, e as funções `complete_game` e `undo_completion`.
- **Domínio:** módulos novos em `src/domain/games/` para cadeado, ligação ao IGDB, backlog, zeradas, posse, edição e links externos.
- **Dados:** `src/data/games.ts` ganha os campos novos, as zeradas embutidas na coleção e as mutações da F04; `src/data/release-history.ts` lê o histórico de um jogo.
- **Telas:** `src/pages/add-game/` e `src/pages/game/` viram uma pasta só, `src/pages/games/` (4.1), e o detalhe provisório é substituído; reaproveita a busca, o lançamento e o seletor de categoria da F03.

As ações de backlog ficam em funções de domínio e hooks de dados reutilizáveis, que as ações rápidas das listas (F07 a F09) vão chamar ("Provê" do PRD).

## 2. Escopo

**Incluído:**
- Leitura do jogo: capa, título, plataforma, posse, backlog, categoria, lançamento, datas de status, zeradas, linha do tempo, links.
- Formulário "Editar" (título, plataforma, lançamento, capa, categoria, data de início, mês do abandono) com cadeado em lançamento, capa e categoria.
- "Ligar ao IGDB" para jogo sem IGDB.
- Mudança de posse com serviço e data de saída do catálogo.
- Ações de backlog: Pôr na fila, Começar a jogar, Zerei, Abandonei, Tirar do backlog, Jogar de novo, Desfazer Zerei; edição de cada zerada.
- Excluir com confirmação.
- Links externos.

**Excluído:**
- Atualizar pelo IGDB, adiamento e selo "Lançado" (F05).
- Nota da crítica e tempo de jogo, e os cadeados deles (F06).
- Listas, selos nas listas e ações rápidas (F07 a F10). Que o jogo aparece em Zerados e em Meus jogos com selo é contrato da F10 e da F08.
- Comemoração de zerar (F16).
- Aviso de duplicado ao editar título ou plataforma, ou ao ligar ao IGDB.
- Desligar um jogo do IGDB.

## 3. Requisitos

**Regras de negócio** (as mesmas de `docs/rules.md`; os testes levam o número):
- **R13** Toda mudança de lançamento (precisão ou data), por qualquer caminho, entra no histórico com precisão, data e instante; o cadastro é a primeira entrada; mudar outros campos não cria entrada. Aplicada pelo banco (detalhe-jogo/TD-01).
- **R17** Lançamento, capa e categoria salvos à mão com valor diferente do gravado ficam com cadeado; salvar sem mudar não muda o cadeado; tocar no cadeado tira a marcação e mantém o valor. Os outros campos não têm cadeado.
- **R18** "Ligar ao IGDB" só para jogo sem IGDB; guarda o id; título fica; lançamento ≠ TBD, capa preenchida e categoria preenchida continuam com cadeado; lançamento TBD, capa vazia e categoria vazia recebem os dados do IGDB (lançamento da plataforma do jogo, capa, sugestão R11), sem cadeado.
- **R19** Ações por status e seus efeitos (tabela em 4.4).
- **R20** Zerei grava uma zerada própria, põe em Zerado e guarda o status anterior; mês/ano padrão = mês atual, entre jan/1970 e o mês atual; nota inteira 0–10 e comentário 1–140 (aparado; vazio = nenhum), opcionais; acima de 140 é recusado; vale fora do backlog; cada Zerei depois de Jogar de novo é uma zerada nova; o banco recusa valores fora disso.
- **R21** Desfazer Zerei (só em Zerado) apaga a última zerada e volta ao status anterior ao Zerei; as anteriores ficam.
- **R22** Abandonei (de Na fila ou Jogando) → Abandonado com mês/ano (padrão mês atual, entre jan/1970 e o mês atual); o mês fica enquanto Abandonado ou Zerado a partir dele e sai em Na fila, Jogando ou fora do backlog.
- **R23** Mudança de posse: De olho exige ano da lista (faixa R7; padrão o guardado, senão R7); Comprado exige data da compra até hoje (padrão hoje), planejada se a posse anterior era De olho, mantém o planejado se já era Comprado; Assinatura exige serviço (R9) e aceita data de saída opcional; Não tenho sem campos. Campos de compra e assinatura saem ao trocar de posse; ano De olho fica; backlog não muda.
- **R24** Excluir só depois da confirmação; apaga de vez jogo, histórico e zeradas.

Regras anteriores que valem aqui: R2, R3 (dono e RLS das tabelas novas), R5 (plataforma removida continua no jogo e no formulário de edição), R7 (faixa do ano De olho), R9 (serviço), R11 (sugestão de categoria), R12 (categoria nova no formulário de edição).

**Outros requisitos:**
- **S1** Leitura: o Detalhe mostra capa (ou inicial), título, plataforma com a cor, posse, backlog, categoria, lançamento formatado (`formatRelease`) e "Ligado ao IGDB" ou "Sem IGDB". Cada campo com cadeado mostra o botão de cadeado ao lado. Textos de posse: "De olho · lista de 2027"; "Comprado · 02/11/2026 · planejada" (ou "· fora da lista"); "Assinatura · Game Pass" com "· sai em 31/01/2027" quando há data de saída; "Não tenho". Textos de backlog: "Fora do backlog", "Na fila", "Jogando desde 01/12/2026", "Zerado", "Abandonado em nov/2026".
- **S2** Zeradas: a seção "Zeradas" lista as zeradas do jogo da mais recente para a mais antiga, cada uma com mês/ano (`mar/2026`), nota (`8/10`, ou nada) e comentário; cada uma tem "Editar" (mesmos campos e validações do Zerei, R20). Sem zeradas, a seção não aparece.
- **S3** Linha do tempo: a seção "Histórico de lançamento" lista as entradas do histórico do mais antigo para o mais recente, cada uma com o lançamento formatado e a data em que foi registrada (`registrado em 10/12/2026`, no fuso do aparelho). A entrada atual fica marcada "atual".
- **S4** Editar: "Editar" troca a leitura por um formulário com título (1 a 200, aparado), plataforma (Minhas plataformas mais a atual, mesmo removida, R5), lançamento (mesmos controles e validação do formulário manual da F03, `releaseFromFields`), capa (link `https://` de até 500 caracteres, ou vazio = sem capa), categoria (seletor da F03, com "Nova categoria…", R12), data de início (quando existe; não futura) e mês do abandono (quando Abandonado; R22). "Salvar" grava tudo de uma vez e volta à leitura; "Cancelar" volta sem gravar.
- **S5** Mensagens de validação do formulário de edição, junto ao campo: "Informe o título.", "Título com até 200 caracteres.", "Informe o lançamento.", "Ano entre 1970 e <ano atual + 10>.", "Use um link https:// de até 500 caracteres.", "Escolha a categoria.", "A data não pode ser futura.", "Mês entre jan/1970 e o mês atual.". Com erro, nada é gravado.
- **S6** Cadeado: botão com nome acessível "Destravar <campo>" (Lançamento, Capa, Categoria) e dica "Editado à mão. Toque para voltar ao automático."; ao tocar, grava sem o cadeado e o botão some.
- **S7** Ligar ao IGDB: botão "Ligar ao IGDB" (só sem IGDB) abre a busca da F03 em diálogo, já com o título do jogo e o filtro na plataforma do jogo; escolher um resultado mostra o que vai mudar ("Capa: do IGDB", "Lançamento: T3 2026 do IGDB", "Categoria: mantida com cadeado"...) e "Ligar" grava (R18). Busca fora do ar mostra a mesma mensagem da F03 e não grava nada.
- **S8** Posse: "Mudar posse" abre um diálogo com as quatro posses (a atual marcada) e os campos de cada uma (R23): ano da lista; data da compra; serviço, nome quando Outro e "Sai do catálogo em" (data opcional). Mensagens: "Ano entre 2000 e <ano atual + 10>.", "A data não pode ser futura.", "Escolha o serviço.", "Informe o nome do serviço (até 40 caracteres).".
- **S9** Ações de backlog: botões só das ações permitidas pelo status (R19). Pôr na fila, Começar a jogar, Jogar de novo e Tirar do backlog gravam direto. Zerei abre diálogo com mês/ano (seletores de mês e ano, padrão mês atual), nota (0 a 10 ou "Sem nota") e comentário com contador "<n>/140"; acima de 140 o contador fica em erro, aparece "Comentário com até 140 caracteres." e "Salvar" é recusado. Abandonei abre diálogo com mês/ano. Desfazer Zerei pede confirmação ("Desfazer a última zerada? O mês, a nota e o comentário dela serão apagados.").
- **S10** Excluir: "Excluir jogo" abre diálogo "Excluir <título>? O jogo, o histórico de datas e as zeradas serão apagados e isso não pode ser desfeito." com "Excluir" e "Cancelar"; confirmado, apaga (R24) e vai para o Backlog (`/`); cancelado, nada muda.
- **S11** Links externos: "Metacritic" e "HowLongToBeat" sempre; "Deku Deals" para Switch e Switch 2; "PS Store" para PS5 e PS4; "Steam" para PC e Steam Deck; nenhum link de loja para as outras plataformas. Cada link é a busca do site pelo título (tabela em 4.5), abre em nova aba com `rel="noopener noreferrer"`.
- **S12** Gravação: toda ação grava por um hook de mutação que invalida a coleção (`['games']`) e, quando muda o lançamento, o histórico do jogo. Durante a gravação o botão fica desabilitado com "Salvando…". Falha de gravação mostra "Não foi possível salvar. Tente de novo." no formulário ou diálogo, que continua aberto com os valores digitados. Sem internet, a mensagem do app (F02) vale.
- **S13** Jogo inexistente, de outra conta ou recém-excluído: "Jogo não encontrado." com link para o Backlog (como na F03).
- **S14** Banco: tabelas novas com a convenção de dono e RLS (login-acesso/TD-01), FK composta para `games` com `on delete cascade`, e `check` das regras (4.2). As funções SQL são `security invoker` (rodam sob o RLS de quem chama) e só `authenticated` pode executá-las.
- **S15** Interface: textos em pt-BR, tokens do tema, diálogos pelo `Dialog` de `src/ui/`, todos os controles alcançáveis por Tab, layout em 390×844 sem rolagem horizontal, nenhum erro no console.

## 4. Desenho

### 4.1 Componentes

| Caminho | Responsabilidade (nomes exportados) |
|---|---|
| `src/domain/games/locks.ts` | `LockableField = 'release' \| 'cover' \| 'category'`; `lockedAfterEdit(current, edited, locked)` (R17); `unlock(locked, field)` |
| `src/domain/games/link-igdb.ts` | `linkToIgdb(game, result, platform)` → `Result<GamePatch, 'already-linked'>` (R18) |
| `src/domain/games/backlog.ts` | `BacklogAction`; `availableActions(status)` (R19); `applyBacklogAction(game, action, now, today)`; `validateAbandon(month, today)` (R22) |
| `src/domain/games/completion.ts` | `validateCompletion(input, today)` → `Result<CompletionInput, CompletionRefusal>` (R20); `defaultCompletionMonth(today)`; `canUndoCompletion(status)` (R21) |
| `src/domain/games/ownership.ts` | `changeOwnership(game, input, today)` → `Result<OwnershipPatch, OwnershipRefusal>` (R23) |
| `src/domain/games/edit-game.ts` | `validateGameEdit(game, input, myPlatforms, today)` → `Result<GameEdit, EditRefusal[]>` (S4, S5; usa `releaseFromFields` e `lockedAfterEdit`) |
| `src/domain/games/external-links.ts` | `externalLinks(title, platform)` → `{ label, url }[]` (S11) |
| `src/domain/dates.ts` | acrescenta `monthStart(date)` (`YYYY-MM-01`) e `formatMonth(month)` (`mar/2026`) |
| `src/data/games.ts` | `Game` com os campos novos e `completions`; `useUpdateGame`, `useUnlockField`, `useLinkIgdb`, `useChangeOwnership`, `useBacklogAction`, `useCompleteGame`, `useUndoCompletion`, `useUpdateCompletion`, `useDeleteGame` |
| `src/data/release-history.ts` | `useReleaseHistory(gameId)` (chave `['games', id, 'release-history']`) |
| `src/pages/games/GamePage.tsx` | tela; estados carregando, erro, não encontrado |
| `src/pages/games/GameView.tsx`, `GameEditForm.tsx`, `LockButton.tsx`, `ReleaseTimeline.tsx`, `Completions.tsx`, `BacklogActions.tsx`, `CompleteDialog.tsx`, `AbandonDialog.tsx`, `OwnershipDialog.tsx`, `LinkIgdbDialog.tsx`, `DeleteGameDialog.tsx`, `ExternalLinks.tsx` | partes da tela |

A busca do "Ligar ao IGDB" reutiliza `SearchPanel` e `ResultCard`, e o formulário de edição reutiliza `CategoryField` e `ReleaseFields` da F03. Esses componentes usam `src/data` e `src/domain`, então não podem ir para `src/ui/`, e uma pasta de página não importa outra (`page-not-to-other-page`). Por isso `src/pages/add-game/` e `src/pages/game/` passam a ser uma pasta só, `src/pages/games/` (Adicionar jogo e Detalhe são telas do mesmo assunto); o roteador importa `AddGamePage` e `GamePage` dela. As rotas não mudam.

### 4.2 Dados (migração `<timestamp>_game_detail.sql`)

`games`, colunas novas:
- `locked_fields text[] not null default '{}'`, `check (locked_fields <@ array['release','cover','category']::text[])` (TD-02).
- `started_on date` — data local do último Começar/Jogar de novo; fica guardada nas mudanças seguintes.
- `abandoned_month date` — primeiro dia do mês; `check` dia 1; `check (backlog_status <> 'ABANDONADO' or abandoned_month is not null)`.
- `pre_completion_status text` — status antes do Zerei: `check in ('FORA','NA_FILA','JOGANDO','ABANDONADO')` e `check ((backlog_status = 'ZERADO') = (pre_completion_status is not null))`.
- `subscription_ends_on date` — `check (subscription_ends_on is null or ownership = 'ASSINATURA')`.
- `unique (id, user_id)`, alvo das FKs compostas.

`release_history` (dono + RLS, quatro políticas): `id uuid`, `user_id`, `game_id uuid not null`, `release_precision text not null` (mesmo `check` de `games`), `release_date date` (mesmo alinhamento), `recorded_at timestamptz not null default now()`; FK `(game_id, user_id)` → `games (id, user_id) on delete cascade`; índice `(game_id, recorded_at)`.
- Trigger `after insert or update of release_precision, release_date on games`: insere uma entrada com `new.user_id` quando é inserção, ou quando `(old.release_precision, old.release_date) is distinct from (new.release_precision, new.release_date)`. Função `security invoker`, `set search_path = ''`.
- Preenchimento: para cada jogo existente, uma entrada com `recorded_at = games.created_at`.

`game_completions` (dono + RLS, quatro políticas): `id uuid`, `user_id`, `game_id uuid not null`, `completed_month date not null` (`check` dia 1 e `>= '1970-01-01'`), `rating smallint` (`check between 0 and 10`), `comment text` (`check char_length(btrim(comment)) between 1 and 140`), `created_at timestamptz not null default now()`; FK `(game_id, user_id)` → `games (id, user_id) on delete cascade`; índice `(game_id, created_at)`.

Funções (`security invoker`, `set search_path = ''`, `grant execute ... to authenticated`, `revoke ... from public, anon`):
- `complete_game(p_game_id uuid, p_month date, p_rating smallint, p_comment text) returns uuid`: lê o jogo (RLS); sem jogo → erro `P0002` "game not found"; já `ZERADO` → erro `P0001` "already completed"; grava `pre_completion_status` (`FORA` quando fora do backlog) e `backlog_status = 'ZERADO'`; insere a zerada; devolve o id dela.
- `undo_completion(p_game_id uuid) returns void`: sem jogo → `P0002`; não `ZERADO` → `P0001` "not completed"; apaga a zerada mais recente (`created_at` desc, `id` desc) e volta ao `pre_completion_status` (`FORA` → `null`), com `pre_completion_status = null`.

Depois de migrar: `npm run db:types`.

### 4.3 Interfaces

- Coleção: o `select` de `fetchGames` passa a incluir as colunas novas e `game_completions(id, completed_month, rating, comment, created_at)`; `Game.completions` vem ordenado do mais recente para o mais antigo. `Game` ganha `lockedFields`, `startedOn`, `abandonedMonth`, `preCompletionStatus`, `subscriptionEndsOn`, `completions`.
- Histórico: `select release_precision, release_date, recorded_at from release_history where game_id = :id order by recorded_at, id`.
- Gravações: `update` de `games` por id para edição, cadeado, ligação, posse, backlog (exceto Zerei e Desfazer, que chamam `rpc('complete_game')` e `rpc('undo_completion')`); `update` de `game_completions` por id para editar uma zerada; `delete` de `games` por id.
- Erros do Supabase viram exceção na `mutationFn` (guideline); a tela mostra S12.

### 4.4 Backlog (R19, R20, R21, R22)

| Status atual | Ações oferecidas |
|---|---|
| fora do backlog | Pôr na fila, Começar a jogar, Zerei |
| Na fila | Começar a jogar, Zerei, Abandonei, Tirar do backlog |
| Jogando | Zerei, Abandonei, Tirar do backlog |
| Zerado | Jogar de novo, Desfazer Zerei |
| Abandonado | Pôr na fila, Começar a jogar, Zerei, Tirar do backlog |

| Ação | Grava |
|---|---|
| Pôr na fila | `NA_FILA`, `backlog_added_at = agora` (UTC), `abandoned_month = null` |
| Começar a jogar / Jogar de novo | `JOGANDO`, `started_on = localToday()`, `abandoned_month = null`; Jogar de novo também `pre_completion_status = null` |
| Zerei | `complete_game` (R20) |
| Abandonei | `ABANDONADO`, `abandoned_month` escolhido |
| Tirar do backlog | `backlog_status = null`, `backlog_added_at = null`, `abandoned_month = null` |
| Desfazer Zerei | `undo_completion` (R21) |

`backlog_added_at` fica como está nas ações que não o citam. `started_on` nunca é apagado por uma ação.

### 4.5 Links externos (S11)

`t = encodeURIComponent(título)`:
- Metacritic: `https://www.metacritic.com/search/{t}/`
- HowLongToBeat: `https://howlongtobeat.com/?q={t}`
- Deku Deals: `https://www.dekudeals.com/search?q={t}`
- PS Store: `https://store.playstation.com/pt-br/search/{t}`
- Steam: `https://store.steampowered.com/search/?term={t}`

### 4.6 Decisões aplicadas

- detalhe-jogo/TD-01: histórico por trigger; o app só lê.
- detalhe-jogo/TD-02: `locked_fields`; o domínio calcula a lista nova a cada gravação manual.
- detalhe-jogo/TD-03: zeradas em `game_completions`; Zerei e Desfazer só pelas funções.
- architecture/TD-02: as demais regras no domínio; o app grava sob RLS.
- architecture/TD-08: "hoje" e "mês atual" por `localToday()`; meses guardados como o dia 1.
- architecture/TD-15: o Detalhe lê o jogo da coleção; só o histórico é consulta própria (é de um jogo e não entra em lista).
- adicionar-jogo/TD-01 e TD-04: a busca do "Ligar ao IGDB" é a mesma função `/api/games-search`, com sessão; Steam Deck usa o lançamento do PC (`releaseOnPlatform`).
- adicionar-jogo/TD-02: categoria por chave de gênero ou id de categoria da conta.
- project-base/TD-09: diálogos pelo `Dialog` de `src/ui/`.

## 5. Estratégia de testes

- **Unit (Vitest):** cada módulo de domínio com os números das regras (R17 a R23) e `externalLinks`, com relógio fixo e fuso `America/Sao_Paulo`. Componentes com regra visível (contador do comentário, cadeado, ações por status) com Testing Library.
- **Integração (`tests/integration/`):** banco descartável para a convenção das tabelas novas, os `check` e o preenchimento do histórico de jogos já existentes; pilha local com `ACCOUNT_A`/`ACCOUNT_B` para R13 (trigger), R20/R21 (funções), R24 (cascata) e isolamento por conta.
- **E2E (Playwright):** fluxos do contrato com `FRESH_ACCOUNT`, jogos gravados por `insertGame` (estendido para os campos novos); `/api/games-search` respondida por `page.route` com `tests/fixtures/games-search/zelda.json`; capas roteadas para PNG 1×1.
- **Só avaliador / humano:** aparência (MAN-LOOK-01).

## 6. Suposições e escolhas locais

- Cadeado só em lançamento, capa e categoria: são os campos que o Atualizar (F05) escreve; nota e tempo ganham cadeado na F06.
- Na ligação ao IGDB, TBD conta como "não preenchido", para o Atualizar poder trazer a data depois.
- Editar título ou plataforma não confere duplicado (R16 vale para cadastrar).
- O histórico é lido por consulta própria no Detalhe, não embutido na coleção, porque nenhuma lista o usa na F04 (F05 decide se embute para o selo de adiamento).
- O mês do zerado e do abandono não pode ser futuro só no app (depende do fuso, TD-08); o banco recusa antes de 1970 e dia ≠ 1.
- Comentário acima de 140 é recusado, não cortado (pedido do usuário).
- Data da compra não pode ser futura; data de saída do catálogo pode ser qualquer data (é um aviso manual, PRD V2).
- `add-game` e `game` juntas em `src/pages/games/`, em vez de mover componentes com dados para `src/ui/` ou duplicá-los: é o único arranjo que reusa sem quebrar as regras de camada.
- A tela volta ao Backlog depois de excluir, porque o jogo não existe mais.
- O texto de cada entrada do histórico ("data, texto" do R13) é derivado da precisão + data por `formatRelease`; nada de texto livre gravado.

## As built

- Tipo do jogo no domínio: `GameState` em `src/domain/games/game.ts`; `Game` da camada de dados é esse tipo (o domínio não importa `src/data`). Mais um módulo: `src/domain/games/month-range.ts` (faixa jan/1970 até o mês atual).
- `Result` aceita uma lista de motivos (`src/domain/result.ts`), porque `validateGameEdit` devolve todas as recusas (4.1).
- `applyBacklogAction` só cobre as ações gravadas por `update` (`PatchBacklogAction`); Zerei e Desfazer Zerei existem só nas funções SQL (R-CODE-01, ciclo 1).
- Datas de compra e de saída do catálogo conferidas com `isCalendarDate` (`src/domain/dates.ts`), recusa `date-invalid` com "Data inválida." no diálogo Mudar posse (R-CODE-02, ciclo 1; mensagem fora da S8 original).
- Argumentos de `complete_game` tipados por `NullableArgs<CompleteArgs>`: o tipo gerado marca os parâmetros como não nulos, embora a função aceite nota e comentário nulos (R-CODE-03).
- `check` de `pre_completion_status` escrito com `is not distinct from 'ZERADO'`, mais estrito que o texto da 4.2 (nulo não deixa passar status anterior solto).
- `undo_completion` redefinida pela migração `20261210183128_undo_completion_one_line_delete.sql`, com o `delete` numa linha e a marcação `destructive-approved` do dono (H-01, check humano); a primeira versão quebrava a linha para o `db:check-migrations` não acusar.
- O formulário Editar substitui todo o conteúdo do Detalhe enquanto aberto (evita dois campos ou botões com o mesmo nome); a mutação de excluir fica em `GamePage`, porque o detalhe é desmontado ao sumir o jogo.
- `src/ui/Dialog.tsx` devolve o foco ao botão que abriu o diálogo (o Radix só faz isso com o próprio `Trigger`); vale para todas as telas. Novo `src/ui/TextArea.tsx` com contador.
- Dois e2e da F03 (`add-game.spec.ts`) passaram a usar `.first()`, porque o lançamento aparece na leitura e na linha do tempo (S1, S3).
- Dívida: TD-F04-01 (`startedOn` comparado como texto; campo `type="date"`) e TD-F04-02 (commit 7326ef2 não compila sozinho), ambas accepted.
