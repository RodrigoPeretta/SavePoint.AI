# Contract: F04 Detalhe do jogo

## Prerequisites

**Runtime:** Windows com Docker rodando; Node 24 e npm 11; Chromium do Playwright. Pilha Supabase local e app subidos por `npm run env:start`, com a migração `game_detail` aplicada.

**Data:**
- `FRESH_ACCOUNT`: conta nova por teste e2e, sem jogos e sem categorias criadas, Minhas plataformas = padrão R4.
  - Criada pelo cliente admin de `tests/support/` e apagada no fim; entra pelo formulário local (`loginWithPassword`).
  - Os jogos que um item diz existir são gravados antes da ação com o cliente da própria conta (`insertGame`, que aceita os campos novos da F04); as zeradas que um item diz existir são gravadas por `complete_game`.
- `ACCOUNT_A` e `ACCOUNT_B`: duas contas da factory `createTestUser` (integração), cada uma com cliente `supabase-js` logado com a chave pública.
- `SCRATCH_DB`: banco descartável `test_<random>` de `tests/support/scratch-db.ts`, onde as migrações podem ser aplicadas até a da F03, receber jogos, e depois a da F04.
- `RUNNER_TODAY`: a data local do runner (`localToday()` do processo de teste), usada para "hoje" e "mês atual" nos e2e.

**Files:**
- `tests/fixtures/games-search/zelda.json` (da F03): `Z1` com Switch e PS5, gêneros `[adventure, rpg]`, capa, lançamento no Switch `day 2027-03-15`; `Z3` só PC, `quarter 2026-07-01`. Usado por: UI-LINK-01, UI-LINK-03.

**Configuration:**
- `APP_URL`: a URL impressa pelo `env:start` (padrão `http://127.0.0.1:5173`), com `VITE_LOCAL_PASSWORD_LOGIN=true`.

**External:**
- Nos e2e, `/api/games-search` é respondida por `page.route` com a fixture acima, ou com 503 `{ "reason": "source-down" }`; `https://images.igdb.com/**` é roteado para um PNG 1×1.
- Os links externos não são abertos de verdade: os itens conferem `href`, `target` e `rel`.

## Gates

- **check**: `npm run check`. Passam typecheck, lint sem warnings, camadas, knip, unit, integração, e2e e build.
- **migrations**: `npm run db:check-migrations`. A migração nova não é destrutiva.
- **kit check**: `node .claude/check.mjs`. Gates, segredos, dependências e as regras R1–R13 e R16–R24 (cada uma com testes que percebem quando o código quebra).

## Coverage

| Requirement | Source | Items |
|---|---|---|
| Editar um campo à mão mostra o cadeado nele; tocar no cadeado remove a marcação. | PRD | SVC-LOCK-01, SVC-LOCK-02, UI-EDIT-01, UI-EDIT-02 |
| "Ligar ao IGDB" num jogo cadastrado sem IGDB liga o jogo e preserva os campos preenchidos à mão, com cadeado. | PRD | SVC-LINK-01, SVC-LINK-02, UI-LINK-01 |
| O histórico de datas aparece em ordem, com cada data e quando foi registrada. | PRD | SVC-HIST-01, UI-EDIT-01, UI-DETAIL-01 |
| Começar a jogar grava a data de início; dois jogos podem estar Jogando ao mesmo tempo. | PRD | SVC-BACK-02, UI-BACK-01 |
| Zerei pede mês/ano com o mês atual pré-selecionado, nota 0–10 e comentário opcionais; funciona também para jogo fora do backlog; o jogo passa a aparecer em Zerados e continua em Meus jogos com selo "Zerado". | PRD | SVC-DONE-01, SVC-DONE-02, SVC-DB-03, UI-BACK-02, UI-BACK-03; "aparece em Zerados" e "selo em Meus jogos": contratos da F10 e da F08 (as listas não existem na F04; aqui se prova a zerada gravada e o status Zerado) |
| Abandonei grava o mês/ano; o jogo não aparece em Zerados. | PRD | SVC-ABAN-01, UI-BACK-06; "não aparece em Zerados": a F04 prova que nenhuma zerada é gravada (UI-BACK-06); a lista é contrato da F10 |
| "Tirar do backlog" não é oferecido para jogo Zerado. | PRD | SVC-BACK-01, UI-BACK-04 |
| Excluir pede confirmação e o jogo some de todas as listas. | PRD | SVC-DB-05, UI-DEL-01, UI-DEL-02; listas: a coleção derivada (TD-15) não tem mais o jogo (UI-DEL-01); as telas de lista são contratos da F07–F10 |
| Links externos abrem Metacritic, HowLongToBeat e a loja da plataforma (Deku Deals para Switch/Switch 2, PS Store para PS5, Steam para PC). | PRD | SVC-LINKS-01, UI-LINKS-01 |
| R13 histórico pelo banco, cadastro como primeira entrada, outros campos não criam entrada | spec 3 | SVC-HIST-01, SVC-HIST-02, SVC-HIST-03, UI-EDIT-01 |
| R17 cadeado ao mudar à mão; mesmo valor não trava; destravar mantém o valor | spec 3 | SVC-LOCK-01, SVC-LOCK-02, UI-EDIT-01, UI-EDIT-02 |
| R18 Ligar ao IGDB | spec 3 | SVC-LINK-01, SVC-LINK-02, UI-LINK-01 |
| R19 ações por status e efeitos | spec 3 | SVC-BACK-01, SVC-BACK-02, UI-BACK-01, UI-BACK-04, UI-BACK-07 |
| R20 Zerei: zerada própria, validações, fora do backlog, rejogar | spec 3 | SVC-DONE-01, SVC-DONE-02, SVC-DB-02, SVC-DB-03, UI-BACK-02, UI-BACK-03, UI-BACK-05 |
| R21 Desfazer Zerei | spec 3 | SVC-DONE-03, SVC-DB-04, UI-BACK-04 |
| R22 Abandonei e o mês | spec 3 | SVC-ABAN-01, SVC-DB-02, UI-BACK-06 |
| R23 mudança de posse | spec 3 | SVC-OWN-01, SVC-OWN-02, SVC-DB-02, UI-OWN-01, UI-OWN-02 |
| R24 excluir apaga jogo, histórico e zeradas | spec 3 | SVC-DB-05, UI-DEL-01, UI-DEL-02 |
| S1 leitura do jogo | spec 3 | UI-DETAIL-01 |
| S2 seção Zeradas e edição de cada zerada | spec 3 | UI-BACK-05, UI-ZER-01 |
| S3 linha do tempo | spec 3 | UI-DETAIL-01, UI-EDIT-01 |
| S4 formulário Editar | spec 3 | SVC-EDIT-01, UI-EDIT-01, UI-EDIT-03 |
| S5 mensagens de validação | spec 3 | SVC-EDIT-01, UI-EDIT-03 |
| S6 botão do cadeado | spec 3 | UI-EDIT-01, UI-EDIT-02 |
| S7 diálogo Ligar ao IGDB, resumo, busca fora do ar | spec 3 | UI-LINK-01, UI-LINK-02, UI-LINK-03 |
| S8 diálogo de posse e mensagens | spec 3 | UI-OWN-01, UI-OWN-02 |
| S9 botões por status, diálogos de Zerei/Abandonei, contador, confirmação do Desfazer | spec 3 | UI-BACK-02, UI-BACK-04, UI-BACK-06 |
| S10 diálogo de excluir | spec 3 | UI-DEL-01, UI-DEL-02 |
| S11 links por plataforma, nova aba | spec 3 | SVC-LINKS-01, UI-LINKS-01 |
| S12 gravação, "Salvando…", falha mantém o formulário | spec 3 | UI-EDIT-04 |
| S13 jogo não encontrado | spec 3 | UI-DETAIL-02, UI-DEL-01 |
| S14 convenção, RLS, FKs, `check`, funções `security invoker` | spec 3 | SVC-DB-01, SVC-DB-02, SVC-DB-03 |
| S15 pt-BR, tokens, Dialog, Tab, 390×844, console | spec 3 | UI-LAYOUT-01; aparência: MAN-LOOK-01 (subjetivo) |
| Preenchimento do histórico de jogos existentes (spec 4.2) | spec 4.2 | SVC-HIST-02 |
| Pastas `add-game` e `game` juntas em `src/pages/games/` (spec 4.1) | spec 4.1 | — (motivo: estrutura interna; dependency-cruiser e os testes da F03 continuam verdes no gate `check`) |

## Service (domínio e banco)

**How to verify:** testes unitários de `src/domain/` (relógio fixo, fuso `America/Sao_Paulo`). Para o banco, `supabase-js` com a chave pública contra a pilha local com `ACCOUNT_A` e `ACCOUNT_B`, e `SCRATCH_DB` para convenção e preenchimento, em `tests/integration/`.

### Histórico de datas

#### `SVC-HIST-01`: cadastro e mudança de data entram no histórico; outros campos não (R13)
- given: `ACCOUNT_A` sem jogos
- when: insere um jogo com `month 2027-03-01`; atualiza só o título; atualiza o lançamento para `day 2027-03-20`; atualiza para `tbd`
- then:
  - o histórico do jogo tem 3 entradas, em ordem de `recorded_at`: `month 2027-03-01`, `day 2027-03-20`, `tbd`;
  - cada entrada tem `recorded_at` preenchido, não decrescente;
  - a atualização do título não criou entrada.

#### `SVC-HIST-02`: jogos já cadastrados ganham a entrada inicial na migração (R13)
- given: `SCRATCH_DB` com as migrações até a da F03 e dois jogos de uma conta, com `created_at` conhecidos
- when: aplica a migração `game_detail`
- then:
  - cada jogo tem exatamente 1 entrada no histórico;
  - a entrada tem a precisão e a data do jogo e `recorded_at = created_at` dele.

#### `SVC-HIST-03`: histórico só da própria conta (R2, R3)
- given: um jogo de `ACCOUNT_A` com histórico
- when: `ACCOUNT_B` lê `release_history` filtrando pelo id do jogo e tenta inserir uma entrada para ele
- then:
  - a leitura volta vazia;
  - a inserção é recusada.

### Banco

#### `SVC-DB-01`: tabelas novas seguem a convenção de dono e RLS (S14, R2)
- given: `SCRATCH_DB` com todas as migrações
- when: roda `checkTableConvention` e o teste de isolamento para `release_history` e `game_completions`
- then:
  - as duas passam na convenção (dono, RLS, quatro políticas `to authenticated`, nada para `anon`);
  - `ACCOUNT_B` não lê nem altera as linhas de `ACCOUNT_A`;
  - `anon` não executa `complete_game` nem `undo_completion`.

#### `SVC-DB-02`: o banco recusa valores fora das regras (R20, R22, R23, S14)
- given: um jogo de `ACCOUNT_A`
- when: tenta gravar, um por vez:
  - `locked_fields = '{title}'`;
  - zerada com `rating = 11`; com `comment` de 141 caracteres; com `comment = '   '`; com `completed_month = 2026-03-15`; com `completed_month = 1969-12-01`;
  - `backlog_status = 'ABANDONADO'` sem `abandoned_month`;
  - `subscription_ends_on` com posse `COMPRADO`;
  - `backlog_status = 'ZERADO'` por update direto, sem `pre_completion_status`
- then:
  - todas as gravações são recusadas;
  - `locked_fields = '{release,cover}'`, zerada com `rating = 0` e comentário de 140 caracteres, e `subscription_ends_on` com posse `ASSINATURA` são aceitos.

#### `SVC-DB-03`: complete_game grava zerada e status juntos (R20)
- given: jogo X de `ACCOUNT_A` fora do backlog; jogo Y de `ACCOUNT_A` em `ZERADO`; jogo Z de `ACCOUNT_B`
- when: `ACCOUNT_A` chama `complete_game` para X (mês `2026-11-01`, nota 8, comentário "Ótimo"), para Y, e para Z
- then:
  - X: status `ZERADO`, `pre_completion_status = 'FORA'`, uma zerada com mês, nota e comentário; a função devolve o id dela;
  - Y: erro `P0001`, nada muda;
  - Z: erro `P0002`, nada muda em Z.

#### `SVC-DB-04`: undo_completion apaga só a última zerada e volta ao status anterior (R21)
- given: jogo de `ACCOUNT_A` com duas zeradas (zerado, Jogar de novo, zerado de novo a partir de `JOGANDO`) e outro jogo em `NA_FILA`
- when: chama `undo_completion` para o primeiro e para o segundo
- then:
  - primeiro: status `JOGANDO`, `pre_completion_status` nulo, resta 1 zerada (a mais antiga);
  - segundo: erro `P0001`, nada muda.

#### `SVC-DB-05`: excluir apaga jogo, histórico e zeradas (R24)
- given: jogo de `ACCOUNT_A` com 2 entradas no histórico e 1 zerada
- when: `ACCOUNT_A` apaga o jogo
- then:
  - o jogo não existe mais;
  - não resta entrada de histórico nem zerada com o id dele.

### Cadeado

#### `SVC-LOCK-01`: salvar à mão com valor diferente trava o campo (R17)
- given: jogo sem cadeados, lançamento `year 2027-01-01`, capa `https://x/a.png`, categoria gênero `rpg`, título "Zelda"
- when: calcula os cadeados depois de salvar: (a) lançamento `quarter 2027-07-01`; (b) capa vazia; (c) categoria gênero `rpg` e título "Zelda TOTK"; (d) os mesmos valores
- then:
  - (a) `['release']`;
  - (b) `['cover']`;
  - (c) nenhum (mesma categoria; título não tem cadeado);
  - (d) nenhum;
  - um jogo já com `['category']` salvo com os mesmos valores continua `['category']`.

#### `SVC-LOCK-02`: destravar tira a marcação e mantém o valor (R17)
- given: jogo com `['release', 'category']`
- when: destrava `release`
- then:
  - cadeados `['category']`;
  - lançamento igual ao de antes.

### Ligar ao IGDB

#### `SVC-LINK-01`: preenchido fica com cadeado, vazio vem do IGDB (R18)
- given: resultado IGDB 1234 com capa `C`, gêneros `[adventure]` e lançamento no Switch `day 2027-03-15`
- when: liga (a) jogo Switch "Meu Zelda", TBD, sem capa, categoria `rpg`; (b) jogo Switch com `month 2027-05-01`, capa `M`, categoria `rpg`; (c) jogo Steam Deck TBD com resultado que só tem lançamento no PC `quarter 2026-07-01`
- then:
  - (a) `igdb_id = 1234`, título "Meu Zelda", capa `C`, lançamento `day 2027-03-15`, categoria `rpg`, cadeados `['category']`;
  - (b) capa `M`, lançamento `month 2027-05-01`, categoria `rpg`, cadeados `['release', 'cover', 'category']`;
  - (c) lançamento `quarter 2026-07-01`, sem cadeado de lançamento.

#### `SVC-LINK-02`: jogo já ligado é recusado (R18)
- given: jogo com `igdb_id = 99`
- when: tenta ligar a outro resultado
- then:
  - recusado com `already-linked`.

### Backlog

#### `SVC-BACK-01`: ações oferecidas por status (R19)
- given: a tabela da spec 4.4
- when: pede as ações para fora do backlog, `NA_FILA`, `JOGANDO`, `ZERADO` e `ABANDONADO`
- then:
  - cada status devolve exatamente as ações da tabela, nessa ordem;
  - `ZERADO` não tem Tirar do backlog, Abandonei nem Começar a jogar.

#### `SVC-BACK-02`: efeitos de Pôr na fila, Começar, Jogar de novo e Tirar (R19)
- given: agora = 2026-12-10T23:30 em America/Sao_Paulo (2026-12-11 em UTC)
- when: aplica Pôr na fila a um jogo fora do backlog; Começar a jogar a um jogo Na fila; Jogar de novo a um jogo Zerado; Tirar do backlog a um jogo Abandonado
- then:
  - Pôr na fila: `NA_FILA`, `backlog_added_at` = o instante em UTC;
  - Começar: `JOGANDO`, `started_on = 2026-12-10`;
  - Jogar de novo: `JOGANDO`, `started_on = 2026-12-10`, `pre_completion_status` nulo, zeradas intactas;
  - Tirar: fora do backlog, `backlog_added_at` e `abandoned_month` nulos, `started_on` mantido.

#### `SVC-ABAN-01`: Abandonei grava o mês dentro da faixa (R22)
- given: hoje = 2026-12-10 em America/Sao_Paulo
- when: valida Abandonei sem mês escolhido; com `2026-12`; com `2027-01`; com `1969-12`; aplica a um jogo `NA_FILA`
- then:
  - sem escolha: `2026-12-01`;
  - `2026-12` aceito; `2027-01` e `1969-12` recusados com `month-out-of-range`;
  - o jogo fica `ABANDONADO` com `abandoned_month = 2026-12-01`.

### Zeradas

#### `SVC-DONE-01`: validação do Zerei (R20)
- given: agora = 2026-11-30T23:30 em America/Sao_Paulo (já 2026-12-01 em UTC)
- when: valida sem mês escolhido; mês `2026-12`; `2027-01`; `1969-12`; nota 11, -1 e 7.5; nota 0 e 10; comentário de 141, de 140 e `"   "`
- then:
  - sem escolha: mês `2026-11-01` (mês local, não o de UTC);
  - `2026-12` (futuro no fuso do aparelho), `2027-01` e `1969-12`: `month-out-of-range`;
  - notas 11, -1, 7.5: `rating-invalid`; 0 e 10 aceitas;
  - 141 caracteres: `comment-too-long`; 140 aceito; `"   "` vira sem comentário.

#### `SVC-DONE-02`: Zerei vale fora do backlog e guarda o status anterior (R20)
- given: um jogo para cada status fora de Zerado
- when: pede se Zerei é oferecido e o status anterior que será guardado
- then:
  - Zerei é oferecido para fora do backlog, `NA_FILA`, `JOGANDO` e `ABANDONADO`;
  - o status anterior é `FORA`, `NA_FILA`, `JOGANDO` e `ABANDONADO`, respectivamente.

#### `SVC-DONE-03`: Desfazer só em Zerado (R21)
- given: jogos em cada status
- when: pergunta se Desfazer Zerei é oferecido
- then:
  - só para `ZERADO`.

### Posse

#### `SVC-OWN-01`: Comprado planejado quando vinha de De olho; data até hoje (R23)
- given: hoje = 2026-12-10; jogo De olho com lista 2027; jogo Não tenho; jogo Comprado planejado
- when: muda o De olho para Comprado sem data; o Não tenho para Comprado em `2026-12-01`; o Comprado planejado para Comprado em `2026-11-20`; qualquer um para Comprado em `2026-12-11`
- then:
  - De olho → Comprado: `purchase_planned = true`, `purchased_on = 2026-12-10`, `watch_year = 2027` mantido;
  - Não tenho → Comprado: `purchase_planned = false`;
  - Comprado → Comprado: continua planejado, data `2026-11-20`;
  - `2026-12-11`: recusado com `purchase-date-future`.

#### `SVC-OWN-02`: Assinatura, De olho e Não tenho (R23, R9, R7)
- given: hoje = 2026-12-10; jogo Comprado em `2026-12-01`, backlog `NA_FILA`
- when: muda para Assinatura sem serviço; Assinatura Outro sem nome; Assinatura `PS_PLUS` com saída `2027-01-31`; De olho com ano 2037; De olho sem ano (jogo sem ano guardado, lançamento `year 2028-01-01`); Não tenho
- then:
  - sem serviço: `service-required`; Outro sem nome: `service-name-required`;
  - `PS_PLUS`: posse `ASSINATURA`, saída `2027-01-31`, `purchased_on` e `purchase_planned` nulos;
  - ano 2037: `watch-year-out-of-range`; sem ano: `watch_year = 2028`;
  - Não tenho: sem campos de compra nem de assinatura;
  - o backlog continua `NA_FILA` em todos.

### Edição e links

#### `SVC-EDIT-01`: validação do formulário Editar (S4, S5)
- given: hoje = 2026-12-10; Minhas plataformas = padrão; jogo na plataforma `ps4` (fora de Minhas plataformas)
- when: valida título `"  "`; título de 201 caracteres; lançamento ano 2037; capa `http://x/a.png`; capa de 501 caracteres; plataforma `ps4`; plataforma `xbox-one`; data de início `2026-12-11`; categoria vazia
- then:
  - recusas, na ordem do formulário: `title-required`, `title-too-long`, `release-year-out-of-range`, `cover-invalid` (as duas capas), `platform-not-allowed` (`xbox-one`), `started-on-future`, `category-required`;
  - `ps4` aceita (é a atual, R5);
  - capa vazia aceita como sem capa.

#### `SVC-LINKS-01`: links por plataforma (S11)
- given: título "Zelda: Echoes"
- when: pede os links para `switch`, `switch2`, `ps5`, `ps4`, `pc`, `steam-deck`, `3ds`
- then:
  - todos têm Metacritic `https://www.metacritic.com/search/Zelda%3A%20Echoes/` e HowLongToBeat `https://howlongtobeat.com/?q=Zelda%3A%20Echoes`;
  - `switch` e `switch2` têm Deku Deals; `ps5` e `ps4` têm PS Store `pt-br`; `pc` e `steam-deck` têm Steam;
  - `3ds` não tem link de loja.

## UI (navegador)

**How to verify:** Playwright (Chromium) em `APP_URL`, 390×844, com `FRESH_ACCOUNT` logada e os jogos gravados antes da ação; cada item abre `/jogos/<id>`.

### Leitura

#### `UI-DETAIL-01`: o Detalhe mostra o jogo e a linha do tempo (S1, S3)
- given: jogo Switch "Hollow Song", Comprado planejado em 2026-11-02, Jogando desde 2026-12-01, categoria `rpg`, sem IGDB, lançamento mudado de `year 2026-01-01` para `month 2026-09-01` antes do teste
- when: abre o Detalhe
- then:
  - aparecem título, "Switch", "Comprado · 02/11/2026 · planejada", "Jogando desde 01/12/2026", "RPG", "set/2026", "Sem IGDB";
  - "Histórico de lançamento" lista "2026" e depois "set/2026", cada um com "registrado em dd/mm/aaaa", e "set/2026" marcado "atual";
  - sem cadeado em nenhum campo.

#### `UI-DETAIL-02`: jogo inexistente (S13)
- given: um id que não é de jogo da conta
- when: abre `/jogos/<id>`
- then:
  - aparece "Jogo não encontrado." e o link "Backlog".

### Edição e cadeado

#### `UI-EDIT-01`: editar o lançamento trava o campo e acrescenta ao histórico (R13, R17, S4, S6)
- given: jogo PS5 sem IGDB, lançamento `year 2027-01-01`, sem cadeados
- when: Editar → muda o lançamento para trimestre T2 2027 e o título → Salvar
- then:
  - a leitura mostra "T2 2027" e o título novo;
  - aparece o botão "Destravar Lançamento"; não há "Destravar" para título;
  - o histórico mostra "2027" e "T2 2027" (atual);
  - depois de recarregar a página, tudo continua igual.

#### `UI-EDIT-02`: destravar tira o cadeado e mantém o valor (R17, S6)
- given: jogo com `locked_fields = {release, cover}`, lançamento "T2 2027"
- when: toca em "Destravar Lançamento"
- then:
  - o botão "Destravar Lançamento" some; "Destravar Capa" continua;
  - o lançamento continua "T2 2027";
  - depois de recarregar, continua sem cadeado no lançamento.

#### `UI-EDIT-03`: mensagens de validação na edição (S5)
- given: um jogo qualquer
- when: Editar → apaga o título e põe a capa `http://x.png` → Salvar
- then:
  - aparecem "Informe o título." e "Use um link https:// de até 500 caracteres.";
  - o formulário continua aberto;
  - depois de recarregar, o jogo não mudou.

#### `UI-EDIT-04`: falha ao gravar mantém o formulário (S12)
- given: um jogo; o `PATCH` de `rest/v1/games` roteado para responder 500
- when: Editar → muda o título → Salvar
- then:
  - o botão mostra "Salvando…" e fica desabilitado durante a gravação;
  - aparece "Não foi possível salvar. Tente de novo.";
  - o formulário continua aberto com o título digitado.

### Ligar ao IGDB

#### `UI-LINK-01`: ligar preserva o que foi preenchido, com cadeado (R18, S7)
- given: jogo Switch "Meu Zelda" sem IGDB, TBD, sem capa, categoria Aventura (`adventure`); busca respondida com `zelda.json`
- when: "Ligar ao IGDB" → escolhe `Z1` → "Ligar"
- then:
  - antes de ligar, o resumo mostra que capa e lançamento vêm do IGDB e a categoria fica com cadeado;
  - depois: título "Meu Zelda", capa de `Z1`, lançamento "15/03/2027", categoria "Aventura" com "Destravar Categoria", "Ligado ao IGDB";
  - "Ligar ao IGDB" não é mais oferecido;
  - o histórico mostra "TBD" e "15/03/2027".

#### `UI-LINK-02`: busca fora do ar não grava nada (S7)
- given: jogo sem IGDB; `/api/games-search` responde 503 `source-down`
- when: "Ligar ao IGDB" e digita o título
- then:
  - aparece a mensagem de busca indisponível da F03;
  - fechando o diálogo, o jogo continua "Sem IGDB".

#### `UI-LINK-03`: a busca abre com o título e a plataforma do jogo (S7)
- given: jogo PC "Lantern" sem IGDB; busca respondida com `zelda.json`
- when: "Ligar ao IGDB"
- then:
  - o campo de busca vem com "Lantern";
  - o filtro de plataforma vem em "PC".

### Backlog

#### `UI-BACK-01`: dois jogos Jogando ao mesmo tempo, com data de início (R19)
- given: jogos A (Na fila) e B (fora do backlog)
- when: em A, "Começar a jogar"; depois em B, "Começar a jogar"
- then:
  - A e B mostram "Jogando desde <RUNNER_TODAY em dd/mm/aaaa>";
  - ao reabrir A, ele continua Jogando.

#### `UI-BACK-02`: Zerei com mês atual, nota, comentário e contador (R20, S9)
- given: jogo Jogando
- when: "Zerei" → confere o diálogo → digita 141 caracteres no comentário → tenta Salvar → apaga um caractere, escolhe nota 9 → Salvar
- then:
  - o mês/ano vem no mês de `RUNNER_TODAY`; a nota vem "Sem nota";
  - com 141, o contador mostra "141/140", aparece "Comentário com até 140 caracteres." e nada é gravado;
  - depois de salvar: "Zerado", seção "Zeradas" com o mês, "9/10" e o comentário.

#### `UI-BACK-03`: Zerei para jogo fora do backlog, sem nota nem comentário (R20)
- given: jogo Comprado fora do backlog
- when: "Zerei" → Salvar sem mexer em nada
- then:
  - o jogo fica "Zerado";
  - "Zeradas" tem uma entrada com o mês atual, sem nota e sem comentário.

#### `UI-BACK-04`: Zerado oferece só Jogar de novo e Desfazer; Desfazer volta ao anterior (R19, R21, S9)
- given: jogo que estava Na fila e foi zerado
- when: confere as ações → "Desfazer Zerei" → confirma
- then:
  - antes: só "Jogar de novo" e "Desfazer Zerei"; não há "Tirar do backlog", "Abandonei" nem "Começar a jogar";
  - a confirmação mostra o texto da S9;
  - depois: "Na fila" e a seção "Zeradas" sumiu.

#### `UI-BACK-05`: rejogar gera uma zerada nova (R20, S2)
- given: jogo zerado em `2025-06`, nota 7
- when: "Jogar de novo" → "Zerei" com nota 9 → Salvar
- then:
  - "Zeradas" lista duas entradas: a do mês atual com "9/10" primeiro, depois "jun/2025" com "7/10".

#### `UI-BACK-06`: Abandonei grava o mês e nenhuma zerada (R22)
- given: jogo Jogando
- when: "Abandonei" → escolhe o mês anterior ao de `RUNNER_TODAY` → Salvar; depois "Pôr na fila"
- then:
  - depois de abandonar: "Abandonado em <mês/ano>", sem seção "Zeradas";
  - depois de pôr na fila: "Na fila", sem mês de abandono.

#### `UI-BACK-07`: Tirar do backlog (R19)
- given: jogo Na fila
- when: "Tirar do backlog"
- then:
  - "Fora do backlog";
  - as ações passam a ser "Pôr na fila", "Começar a jogar" e "Zerei".

#### `UI-ZER-01`: editar uma zerada (S2, R20)
- given: jogo com uma zerada sem nota
- when: "Editar" na zerada → nota 6 e comentário "Bom" → Salvar
- then:
  - a zerada mostra "6/10" e "Bom";
  - depois de recarregar, continua igual.

### Posse

#### `UI-OWN-01`: De olho para Comprado conta como planejada (R23, S8)
- given: jogo De olho na lista de 2027
- when: "Mudar posse" → Comprado → Salvar sem mudar a data
- then:
  - a posse mostra "Comprado · <RUNNER_TODAY> · planejada";
  - o backlog não mudou.

#### `UI-OWN-02`: Assinatura exige serviço e aceita data de saída (R23, R9, S8)
- given: jogo Comprado
- when: "Mudar posse" → Assinatura → Salvar; escolhe "Game Pass" e "Sai do catálogo em" 31/01/2027 → Salvar
- then:
  - primeiro: "Escolha o serviço." e nada é gravado;
  - depois: "Assinatura · Game Pass · sai em 31/01/2027".

### Excluir e links

#### `UI-DEL-01`: excluir pede confirmação e apaga (R24, S10, S13)
- given: jogo "Old Quest" com uma zerada
- when: "Excluir jogo" → "Excluir"
- then:
  - o diálogo mostra "Excluir Old Quest?" e o aviso de que não pode ser desfeito;
  - depois: a tela é o Backlog (`/`);
  - abrindo `/jogos/<id>` de novo: "Jogo não encontrado.";
  - a conta não tem mais o jogo, nem histórico ou zerada dele.

#### `UI-DEL-02`: cancelar não apaga (R24, S10)
- given: jogo "Old Quest"
- when: "Excluir jogo" → "Cancelar"
- then:
  - o diálogo fecha e o Detalhe continua mostrando "Old Quest";
  - depois de recarregar, o jogo existe.

#### `UI-LINKS-01`: links externos do jogo (S11)
- given: jogos "Zelda: Echoes" em Switch, PS5 e PC
- when: abre cada Detalhe
- then:
  - Switch: "Metacritic", "HowLongToBeat" e "Deku Deals"; PS5: os dois e "PS Store"; PC: os dois e "Steam";
  - os `href` são os da spec 4.5 com o título codificado;
  - todos têm `target="_blank"` e `rel="noopener noreferrer"`.

### Layout

#### `UI-LAYOUT-01`: teclado, tela pequena e console (S15)
- given: jogo Na fila com um campo travado, em 390×844
- when: percorre o Detalhe com Tab e abre e fecha por teclado os diálogos de Editar, Zerei, Mudar posse e Excluir
- then:
  - todo `button`, link e campo visível é alcançado por Tab;
  - Esc fecha cada diálogo e o foco volta ao botão que o abriu;
  - sem rolagem horizontal;
  - nenhum erro no console.

## Manual

#### `MAN-LOOK-01`: aparência do Detalhe
- given: o app rodando, um jogo com capa, cadeado, histórico com 3 entradas e duas zeradas
- when: o humano abre o Detalhe no celular (ou 390×844)
- then:
  - cadeados, linha do tempo e ações têm cara de menu de console e leem bem no tema escuro.
- notes: subjective: human check
