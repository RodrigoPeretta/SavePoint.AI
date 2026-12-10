# Contract: F03 Adicionar jogo

## Prerequisites

**Runtime:** Windows com Docker rodando; Node 24 e npm 11; Chromium do Playwright. Pilha Supabase local `savepoint` e app subidos por `npm run env:start`, com a migração `games_and_categories` aplicada.

**Data:**
- `FRESH_ACCOUNT`: conta nova por teste e2e, sem jogos, sem categorias criadas e sem linha em `account_preferences` (Minhas plataformas = padrão R4).
  - Criada pelo cliente admin de `tests/support/` e apagada no fim.
  - Entra pelo formulário local (`loginWithPassword`).
  - Os jogos que um item diz existir são gravados antes da ação com o cliente da própria conta.
- `ACCOUNT_A` e `ACCOUNT_B`: duas contas da factory `createTestUser` (integração), cada uma com cliente `supabase-js` logado com a chave pública.
- `OWNER_EMAIL`: a conta Google do dono, autorizada na nuvem (F01).

**Files:**
- `tests/fixtures/igdb/token.json`: resposta do Twitch `{ access_token, expires_in, token_type }`. Usado por: API-SEARCH-03, API-SEARCH-05, API-SEARCH-06.
- `tests/fixtures/igdb/search-zelda.json`: resposta bruta de `POST /v4/games` com pelo menos 3 jogos. Usado por: API-SEARCH-03, API-SEARCH-06. Deve conter:
  - um jogo com capa, gêneros conhecidos e desconhecidos, e plataformas dentro e fora do catálogo;
  - um jogo sem capa e sem `first_release_date`;
  - datas por plataforma com `date_format` 0 (dia), 1 (mês), 2 (ano), 5 (T3) e 7 (TBD).
- `tests/fixtures/games-search/zelda.json`: resposta 200 da função, no formato de `shared/games-search.ts`, com 3 resultados. Usado por: UI-SEARCH-01, UI-SEARCH-02, UI-ADD-*, UI-DUP-01, UI-DUP-02, UI-DUP-05, UI-LAYOUT-03. Deve conter:
  - `Z1`: Switch e PS5; gêneros `[adventure, rpg]`; lançamento no Switch `day 2027-03-15`, no PS5 `tbd`; ano 2027;
  - `Z2`: sem capa, sem ano, sem plataformas do catálogo, sem gêneros;
  - `Z3`: só PC, lançamento `quarter 2026-07-01`.
- `tests/fixtures/games-search/empty.json`: `{ "results": [] }`. Usado por: UI-SEARCH-04.
- `docs/F03-adicionar-jogo/cloud-check.md`: roteiro na nuvem. Usado por: MAN-CLOUD-09, MAN-CLOUD-10.

**Configuration:**
- `APP_URL`: a URL impressa pelo `env:start` (padrão `http://127.0.0.1:5173`), com `VITE_LOCAL_PASSWORD_LOGIN=true`.
- `PREVIEW_URL`: o deploy de preview da Vercel da branch `f03-adicionar-jogo`, com `TWITCH_CLIENT_ID` e `TWITCH_CLIENT_SECRET` definidos.
- Unit e integração não precisam das variáveis Twitch.

**External:**
- IGDB, Twitch e Supabase Auth são simulados com MSW nos testes da função.
- Nos e2e, `/api/games-search` é respondida por `page.route` com as fixtures acima.
- Só os itens MAN-CLOUD-* usam o IGDB real.

## Gates

- **check**: `npm run check`. Passam typecheck, lint sem warnings, camadas, knip, unit, integração, e2e e build.
- **migrations**: `npm run db:check-migrations`. A migração nova não é destrutiva.
- **kit check**: `node .claude/check.mjs`. Gates, segredos, dependências e as regras R1–R12 e R16 (cada uma com testes que percebem quando o código quebra).

## Coverage

| Requirement | Source | Items |
|---|---|---|
| Buscar por título retorna resultados do IGDB com capa, título, ano e plataformas; o filtro de plataforma restringe os resultados. | PRD | API-SEARCH-03, UI-SEARCH-01, UI-SEARCH-02, MAN-CLOUD-09 |
| A escolha de plataforma só oferece Minhas plataformas. | PRD | UI-ADD-01, UI-ADD-09 |
| Destino De olho grava posse De olho com ano da lista = ano de lançamento, ou ano seguinte ao atual quando não há data; o ano pode ser trocado antes de salvar. | PRD | SVC-RULES-01, SVC-RULES-02, UI-ADD-02, UI-ADD-03 |
| Destino Meus jogos grava Comprado, compra não planejada. | PRD | SVC-RULES-03, UI-ADD-04 |
| Destino Assinatura exige o serviço (PS Plus, Game Pass, NSO, outro). | PRD | SVC-RULES-04, SVC-DB-02, UI-ADD-05 |
| Destino Backlog grava Na fila e pergunta a posse, com "Comprado" pré-selecionado. | PRD | SVC-RULES-05, UI-ADD-06 |
| A categoria vem sugerida pelo primeiro gênero do IGDB e pode ser trocada por outra da lista ou por uma categoria nova criada pelo usuário. | PRD | SVC-RULES-06, SVC-RULES-07, UI-ADD-01, UI-ADD-07, UI-ADD-08 |
| "Cadastrar sem IGDB" salva um jogo com título, plataforma, lançamento (data, mês, trimestre, ano ou TBD) e categoria. | PRD | SVC-REL-01, UI-MANUAL-01, UI-MANUAL-02 |
| Cadastrar título + plataforma já existentes mostra o aviso com "Abrir o existente" e "Cadastrar mesmo assim". | PRD | SVC-RULES-08, UI-DUP-01, UI-DUP-02, UI-DUP-03, UI-DUP-05 |
| Plataforma removida de Minhas plataformas…; jogos já cadastrados nela continuam nas listas e estatísticas (parte herdada da F02) | PRD F02 | SVC-DB-04; "nas listas e estatísticas": contratos da F07–F11 |
| R5 jogos de plataforma removida não mudam; plataforma removida não é oferecida | spec 3 | SVC-DB-04, UI-ADD-09 |
| R7 De olho e ano da lista | spec 3 | SVC-RULES-01, SVC-RULES-02, UI-ADD-02, UI-ADD-03 |
| R8 Meus jogos | spec 3 | SVC-RULES-03, UI-ADD-04 |
| R9 serviço obrigatório (app e banco) | spec 3 | SVC-RULES-04, SVC-DB-02, UI-ADD-05 |
| R10 Backlog e posse | spec 3 | SVC-RULES-05, UI-ADD-06 |
| R11 sugestão de categoria | spec 3 | SVC-RULES-06, UI-ADD-01 |
| R12 categoria nova | spec 3 | SVC-RULES-07, SVC-DB-03, UI-ADD-07, UI-ADD-08 |
| R16 duplicado por id (jogos com id) e por título normalizado (jogos sem IGDB, ou todos quando o novo não tem id) | spec 3 | SVC-RULES-08, UI-DUP-01, UI-DUP-02, UI-DUP-03, UI-DUP-05 |
| S1 respostas da função (401, 400, 200, 503 e log) | spec 3 | API-SEARCH-01, API-SEARCH-02, API-SEARCH-03, API-SEARCH-04, API-SEARCH-05, API-SEARCH-07 |
| S2 forma do resultado | spec 3 | API-SEARCH-03 |
| S3 filtro por ids e tipos de jogo | spec 3 | API-SEARCH-03 |
| S4 token em cache e renovação após 401 | spec 3 | API-SEARCH-06 |
| S5 busca: mínimo, pausa, chips e estados | spec 3 | UI-SEARCH-01, UI-SEARCH-02, UI-SEARCH-03, UI-SEARCH-04, UI-SEARCH-05 |
| S6 cartão do resultado | spec 3 | UI-SEARCH-01 |
| S7 formulário do jogo escolhido, plataforma pré-preenchida, lançamento por plataforma, voltar à busca | spec 3 | UI-ADD-01, UI-ADD-03 |
| S8 destino obrigatório e campos por destino | spec 3 | UI-ADD-02, UI-ADD-05, UI-ADD-06, UI-MANUAL-02 |
| S9 seletor de categoria e "Nova categoria…" | spec 3 | UI-ADD-07, UI-ADD-08 |
| S10 formulário manual | spec 3 | UI-MANUAL-01 |
| S11 mensagens de validação | spec 3 | UI-ADD-05, UI-MANUAL-02 |
| S12 salvar, falha de gravação e sem internet | spec 3 | UI-ADD-02, UI-SAVE-01, UI-SAVE-02 |
| S13 diálogo de duplicado | spec 3 | UI-DUP-01, UI-DUP-02, UI-DUP-04 |
| S14 detalhe provisório | spec 3 | UI-DETAIL-01, UI-DETAIL-02 |
| S15 tabelas com convenção, RLS e restrições | spec 3 | SVC-DB-01, SVC-DB-02, SVC-DB-03 |
| S16 coleção numa consulta e gravação por mutação | spec 3 | — (motivo: estrutura interna; revisão de código; o efeito aparece em UI-ADD-02 e UI-DETAIL-01) |
| S17 app manda o token da sessão | spec 3 | UI-SEARCH-01 |
| S18 variáveis Twitch opcionais, health sem elas | spec 3 | API-SEARCH-05, API-HEALTH-02 |
| S19 busca real na preview | spec 3 | MAN-CLOUD-09, MAN-CLOUD-10 |
| S20 tokens, pt-BR, Radix envolvido, teclado, 390×844, sem erro no console | spec 3 | UI-LAYOUT-03, UI-DUP-04; aparência: MAN-LOOK-02 (subjetivo) |
| Catálogo com ids do IGDB e gêneros traduzidos (spec 4.1) | spec 4.1 | SVC-PLAT-06 |
| Lançamento: alinhamento e formato (spec 4.3) | spec 4.3 | SVC-REL-01, SVC-DB-02 |

## Service (domínio e banco)

**How to verify:** testes unitários das funções de `src/domain/` (relógio fixo, fuso explícito). Para o banco, `supabase-js` com a chave pública contra a pilha local, com as contas `ACCOUNT_A` e `ACCOUNT_B`, em `tests/integration/`.

### Destino e posse

#### `SVC-RULES-01`: De olho usa o ano do lançamento conhecido (R7)
- given: hoje = 2026-12-10, fuso America/Sao_Paulo
- when: monta o jogo novo com destino De olho para cada lançamento:
  - `day 2027-03-15`;
  - `month 2027-05-01`;
  - `quarter 2028-07-01`;
  - `year 2026-01-01`.
- then:
  - posse `DE_OLHO` e backlog fora (nulo) em todos;
  - anos da lista: 2027, 2027, 2028 e 2026, respectivamente.

#### `SVC-RULES-02`: De olho sem data vai para o ano seguinte; ano editável dentro da faixa (R7)
- given: hoje = 2026-12-31T23:30 em America/Sao_Paulo (já 2027-01-01 em UTC)
- when: monta o jogo De olho com lançamento `tbd`, sem trocar o ano, e depois com os anos 2000, 2036, 1999 e 2037
- then:
  - sem trocar o ano, a lista é 2027 (ano atual local 2026 + 1);
  - 2000 e 2036 são aceitos;
  - 1999 e 2037 são recusados com `watch-year-out-of-range`.

#### `SVC-RULES-03`: Meus jogos grava compra não planejada com a data local de hoje (R8)
- given: hoje = 2026-12-10T23:30 em America/Sao_Paulo (2026-12-11 em UTC)
- when: monta o jogo com destino Meus jogos
- then:
  - posse `COMPRADO`, `purchase_planned = false`, `purchased_on = 2026-12-10`;
  - backlog fora;
  - sem ano da lista.

#### `SVC-RULES-04`: Assinatura exige serviço, e Outro exige nome (R9)
- given: destino Assinatura
- when: monta o jogo sem serviço; com Outro e nome `"   "`; com Outro e nome de 41 caracteres; com Outro e nome `"Apple Arcade"`; com `GAME_PASS`
- then:
  - sem serviço: recusado com `service-required`;
  - Outro com nome vazio e com 41 caracteres: recusado com `service-name-required`;
  - Outro com `"Apple Arcade"`: aceito, com o nome aparado;
  - `GAME_PASS`: aceito, posse `ASSINATURA`, backlog fora.

#### `SVC-RULES-05`: Backlog grava Na fila com a posse escolhida, Comprado por padrão (R10)
- given: hoje = 2026-12-10 em America/Sao_Paulo
- when: monta o jogo com destino Backlog sem escolher a posse; com Não tenho; com Assinatura sem serviço; com Assinatura `NSO`
- then:
  - sem escolha: `NA_FILA` + `COMPRADO`, compra não planejada em 2026-12-10, `backlog_added_at` preenchido;
  - Não tenho: `NA_FILA` + `NAO_TENHO`, sem data de compra;
  - Assinatura sem serviço: recusado com `service-required`;
  - Assinatura `NSO`: `NA_FILA` + `ASSINATURA`.

### Categoria

#### `SVC-RULES-06`: sugestão pelo primeiro gênero conhecido, na ordem do IGDB (R11)
- given: o catálogo de gêneros da spec 4.1
- when: sugere a categoria para os ids IGDB `[999, 12, 31]`, `[31, 12]`, `[999]` e `[]`
- then:
  - `[999, 12, 31]` sugere `rpg`;
  - `[31, 12]` sugere `adventure`;
  - `[999]` e `[]` não sugerem nada.

#### `SVC-RULES-07`: categoria nova recusada quando já existe ou fora do tamanho (R12)
- given: categorias da conta = `["Roguelike"]`
- when: confere os nomes `"  Metroidvania  "`, `"aventura"`, `"ROGUELÍKE"`, `"   "` e um nome de 41 caracteres
- then:
  - `"  Metroidvania  "`: aceito como `"Metroidvania"`;
  - `"aventura"`: recusado com `category-exists`, apontando o gênero `adventure`;
  - `"ROGUELÍKE"`: recusado com `category-exists`, apontando a categoria criada;
  - `"   "`: recusado com `category-name-empty`;
  - 41 caracteres: recusado com `category-name-too-long`.

### Duplicado

#### `SVC-RULES-08`: duplicata por id do IGDB e por título normalizado (R16)
- given: a conta tem estes jogos:
  - G1: "The Legend of Zelda", Switch, igdb 1001;
  - G2: "Pokémon  Legends", 3DS, sem igdb.
- when: procura duplicata para cada candidato:
  - (a) igdb 1001 no Switch;
  - (b) igdb 1001 no PS5;
  - (c) igdb 2002 com título "The Legend of Zelda" no Switch;
  - (d) sem igdb, " pokemon legends " no 3DS;
  - (e) sem igdb, "the legend of zelda" no Switch;
  - (f) sem igdb, "Pokemon Legends!" no 3DS;
  - (g) sem igdb, "pokemon legends" no Switch;
  - (h) igdb 3003 com título "POKEMON LEGENDS" no 3DS;
  - (i) igdb 3003 com título "Pokemon Legends" no Switch.
- then:
  - (a) acha G1;
  - (b) e (c) não acham nada (em (c), o G1 tem outro id e não é comparado por título);
  - (d) acha G2;
  - (e) acha G1;
  - (f) e (g) não acham nada;
  - (h) acha G2 (jogo sem IGDB, mesmo título normalizado, mesma plataforma);
  - (i) não acha nada.

### Lançamento e catálogo

#### `SVC-REL-01`: lançamento validado no início do período e formatado
- given: os lançamentos `day 2026-03-15`, `month 2026-03-01`, `quarter 2026-07-01`, `year 2026-01-01` e `tbd null`
- when: valida e formata cada um, e valida também `month 2026-03-15`, `quarter 2026-08-01`, `year 2026-02-01` e `tbd 2026-01-01`
- then:
  - formatos: `15/03/2026`, `mar/2026`, `T3 2026`, `2026` e `TBD`;
  - os quatro desalinhados são recusados com `release-invalid`.

#### `SVC-PLAT-06`: catálogo com ids do IGDB e gêneros traduzidos
- given: os catálogos de plataformas e de gêneros
- when: lê os ids de cada plataforma e o nome de cada gênero
- then:
  - toda chave de plataforma tem ao menos um id;
  - `steam-deck` = `[6]` e `mobile` = `[34, 39]`;
  - os 23 gêneros da spec 4.1 têm nome pt-BR e id únicos.

### Banco

#### `SVC-DB-01`: jogos e categorias isolados por conta (S15)
- given: `ACCOUNT_A` tem um jogo e uma categoria criada; `ACCOUNT_B` não tem nada
- when: `ACCOUNT_B` lê, altera e apaga as linhas de `games` e `account_categories` de `ACCOUNT_A`, e grava um jogo com `user_id` de `ACCOUNT_A`
- then:
  - a leitura volta vazia e a alteração e a exclusão não afetam nenhuma linha;
  - a gravação com o dono de outra conta é recusada (R3);
  - o teste estrutural `table-convention` passa com as duas tabelas novas.

#### `SVC-DB-02`: o banco recusa combinações inválidas (R9, S15)
- given: `ACCOUNT_A`
- when: grava em `games`, um por vez:
  - `ASSINATURA` sem serviço;
  - serviço `OUTRO` sem nome;
  - serviço com posse `COMPRADO`;
  - `DE_OLHO` sem `watch_year`;
  - `tbd` com data;
  - `month` com dia 15;
  - `quarter` em 2026-08-01;
  - `category_genre` e `account_category_id` juntos;
  - título só com espaços.
- then:
  - todas as gravações são recusadas por `check`;
  - uma linha válida de cada destino é aceita.

#### `SVC-DB-03`: categoria criada só da própria conta e sem repetir nome (R12)
- given: `ACCOUNT_A` tem a categoria "Roguelike" (`name_key` "roguelike"); `ACCOUNT_B` tem a categoria C_B
- when:
  - `ACCOUNT_A` grava outra categoria com `name_key` "roguelike";
  - `ACCOUNT_B` grava "Roguelike";
  - `ACCOUNT_A` grava um jogo com `account_category_id` = C_B;
  - `ACCOUNT_A` grava um jogo com a própria categoria.
- then:
  - a segunda "roguelike" de `ACCOUNT_A` é recusada (`unique`);
  - a de `ACCOUNT_B` é aceita;
  - o jogo apontando para C_B é recusado (FK composta);
  - o jogo com a própria categoria é aceito.

#### `SVC-DB-04`: jogo de plataforma removida não muda (R5)
- given: `ACCOUNT_A` tem um jogo no 3DS e Minhas plataformas com 3DS
- when: `ACCOUNT_A` grava Minhas plataformas sem 3DS
- then:
  - o jogo continua lido com `platform = '3ds'` e os demais campos iguais;
  - `updated_at` do jogo não muda.

## HTTP API

**How to verify:** o handler `GET` de `api/games-search.ts` chamado com `Request`, com MSW simulando Twitch, IGDB e `/auth/v1/user` (fixtures em `tests/fixtures/igdb/`). API-SEARCH-07 e API-HEALTH-02 são chamados contra a função local em `APP_URL`.

### Busca de jogos

#### `API-SEARCH-01`: sem token, 401 sem chamar o IGDB
- given: credenciais Twitch configuradas
- when: `GET /api/games-search?q=zelda` sem `Authorization`
- then:
  - status 401, corpo `{ reason: 'unauthorized' }`;
  - nenhuma requisição ao Twitch nem ao IGDB.

#### `API-SEARCH-02`: token recusado pelo Auth, 401
- given: `/auth/v1/user` responde 401 para o token
- when: `GET /api/games-search?q=zelda` com `Authorization: Bearer invalido`
- then:
  - status 401, corpo `{ reason: 'unauthorized' }`;
  - nenhuma requisição ao IGDB.

#### `API-SEARCH-03`: busca filtrada devolve o contrato (S1–S3)
- given: token aceito; Twitch responde `token.json`; IGDB responde `search-zelda.json`
- when: `GET /api/games-search?q=zelda&platform=switch` com token válido
- then:
  - o corpo enviado ao IGDB tem `search "zelda"`, `game_type = (0,4,8,9,10,11)`, `platforms = (130)` e `limit 20`, com `Client-ID` e o token Twitch;
  - status 200 com `results` válidos pelo esquema de `shared/games-search.ts`, na ordem do IGDB;
  - o jogo com capa tem `coverUrl` `https://images.igdb.com/igdb/image/upload/t_cover_big/<image_id>.jpg`, `year` UTC, só plataformas do catálogo e só gêneros conhecidos, na ordem do IGDB;
  - o jogo sem capa e sem data tem `coverUrl: null` e `year: null`;
  - `releases` mapeia `date_format` 0, 1, 2, 5 e 7 para `day`, `month`, `year`, `quarter` (julho) e `tbd`, valendo a data mais antiga por chave.

#### `API-SEARCH-04`: parâmetros inválidos, 400
- given: token aceito
- when: `GET` com `q` = `" z "`; com `q` de 101 caracteres; com `q=zelda&platform=gameboy`
- then:
  - os dois primeiros: 400 `{ reason: 'invalid-query' }`;
  - o terceiro: 400 `{ reason: 'invalid-platform' }`;
  - nenhuma requisição ao IGDB.

#### `API-SEARCH-05`: IGDB indisponível, 503 com log (S1, S18)
- given: token aceito
- when: `GET /api/games-search?q=zelda` em quatro situações:
  - (a) IGDB responde 500;
  - (b) IGDB não responde em 8 s;
  - (c) IGDB responde JSON fora do esquema;
  - (d) sem `TWITCH_CLIENT_ID`/`TWITCH_CLIENT_SECRET`.
- then:
  - status 503, corpo `{ reason: 'source-down' }` em todas;
  - um `console.warn` com a fonte `igdb` e o motivo de cada caso;
  - em (d), nenhuma requisição ao Twitch.

#### `API-SEARCH-06`: token Twitch reutilizado e renovado após 401 (S4)
- given: token aceito; Twitch responde `token.json` com `expires_in` de 1 hora
- when: duas buscas seguidas; depois uma busca em que o IGDB responde 401 na primeira tentativa e `search-zelda.json` na segunda
- then:
  - as duas primeiras buscas fazem uma única requisição ao Twitch;
  - a terceira pede um token novo uma vez, repete a busca e responde 200.

#### `API-SEARCH-07`: a função local recusa sem sessão
- given: app subido pelo `env:start`
- when: `GET APP_URL/api/games-search?q=zelda` sem `Authorization`
- then:
  - status 401, corpo `{ reason: 'unauthorized' }`.

### Saúde

#### `API-HEALTH-02`: health continua sem as variáveis Twitch (S18)
- given: `.env.local` sem `TWITCH_CLIENT_ID` e `TWITCH_CLIENT_SECRET`
- when: `GET APP_URL/api/health`
- then:
  - status 200 `{ app: 'ok', db: 'ok' }`.

## UI

**How to verify:** Playwright no app em `APP_URL`, com `FRESH_ACCOUNT` logada e `/api/games-search` respondida por `page.route` com as fixtures de `tests/fixtures/games-search/`. A gravação é conferida lendo `games` e `account_categories` com o cliente da conta. "Hoje" e o ano atual são calculados pelo relógio do runner.

### Busca

#### `UI-SEARCH-01`: resultados com capa, título, ano e plataformas (S5, S6, S17)
- given: `FRESH_ACCOUNT` em `/adicionar`; a rota responde `zelda.json`
- when: digita "zelda" no campo "Buscar jogo"
- then:
  - "Buscando…" aparece e depois a lista com 3 resultados;
  - Z1 mostra a capa, "2027" e "Switch · PS5";
  - Z2 mostra o quadro com a inicial e "Sem data";
  - a requisição tem `q=zelda`, sem `platform` e com `Authorization: Bearer <token da sessão>`;
  - os chips são "Todas" (selecionado), Switch, Switch 2, PS5, PC e 3DS.

#### `UI-SEARCH-02`: o chip de plataforma refaz a busca filtrada
- given: resultados de "zelda" na tela
- when: toca no chip "PS5"
- then:
  - nova requisição com `q=zelda&platform=ps5`;
  - o chip PS5 fica selecionado e "Todas" não.

#### `UI-SEARCH-03`: com 1 letra não busca
- given: `/adicionar`
- when: digita "z"
- then:
  - aparece "Digite pelo menos 2 letras.";
  - nenhuma requisição a `/api/games-search`.

#### `UI-SEARCH-04`: nenhum resultado
- given: a rota responde `empty.json`
- when: digita "xyzxyz"
- then:
  - aparece "Nenhum jogo encontrado.";
  - o botão "Cadastrar sem IGDB" está visível.

#### `UI-SEARCH-05`: busca indisponível
- given: a rota responde 503 `{ reason: 'source-down' }`
- when: digita "zelda"
- then:
  - aparece "Busca indisponível agora. Tente de novo ou cadastre sem IGDB.";
  - o botão "Cadastrar sem IGDB" está visível.

### Adicionar pelo IGDB
**Shared given:** `FRESH_ACCOUNT` em `/adicionar`, com os resultados de `zelda.json` na tela.

#### `UI-ADD-01`: formulário do resultado com plataforma e categoria sugeridas (S7, R11)
- when: toca em Z1
- then:
  - o título "Z1" aparece sem campo editável;
  - o seletor de plataforma oferece só Switch, Switch 2, PS5, PC e 3DS, com Switch selecionado;
  - o lançamento mostrado é "15/03/2027";
  - a categoria vem "Aventura";
  - nenhum destino está selecionado.

#### `UI-ADD-02`: De olho grava com o ano editado e abre o detalhe (R7, S8, S12)
- given: formulário de Z1, plataforma Switch
- when: escolhe De olho, troca "Ano da lista" de 2027 para 2028 e toca em "Salvar"
- then:
  - "Ano da lista" vinha preenchido com 2027;
  - `games` tem uma linha com igdb Z1, `platform = 'switch'`, `ownership = 'DE_OLHO'`, `watch_year = 2028`, `release_precision = 'day'`, `release_date = 2027-03-15`, `category_genre = 'adventure'` e backlog nulo;
  - a tela muda para `/jogos/<id>` com "Z1".

#### `UI-ADD-03`: trocar para uma plataforma sem data muda lançamento e ano (R7, S7)
- given: formulário de Z1 com De olho escolhido
- when: troca a plataforma para PS5
- then:
  - o lançamento mostrado vira "TBD";
  - "Ano da lista" vira o ano atual + 1.

#### `UI-ADD-04`: Meus jogos grava compra não planejada de hoje (R8)
- given: formulário de Z3, plataforma PC
- when: escolhe Meus jogos e salva
- then:
  - a linha tem `ownership = 'COMPRADO'`, `purchase_planned = false`, `purchased_on` = data local de hoje e backlog nulo;
  - `release_precision = 'quarter'` e `release_date = 2026-07-01`.

#### `UI-ADD-05`: Assinatura pede o serviço e o nome do Outro (R9, S8, S11)
- given: formulário de Z1, com Assinatura escolhido
- when: toca em "Salvar" sem serviço; escolhe Outro e salva sem nome; preenche "Nome do serviço" com "Apple Arcade" e salva
- then:
  - sem serviço: aparece "Escolha o serviço." e nada é gravado;
  - Outro sem nome: aparece "Informe o nome do serviço." e nada é gravado;
  - com o nome: a linha tem `ownership = 'ASSINATURA'`, `subscription_service = 'OUTRO'` e `subscription_service_name = 'Apple Arcade'`.

#### `UI-ADD-06`: Backlog pergunta a posse com Comprado marcado (R10)
- given: formulário de Z1
- when: escolhe Backlog, marca "Não tenho" e salva
- then:
  - ao escolher Backlog, as opções Comprado (marcado), Assinatura e Não tenho aparecem;
  - a linha tem `backlog_status = 'NA_FILA'`, `ownership = 'NAO_TENHO'` e `backlog_added_at` preenchido.

#### `UI-ADD-07`: criar categoria nova e usá-la (R12, S9)
- given: formulário de Z1, destino De olho
- when: escolhe "Nova categoria…", digita "Roguelike", toca em "Criar" e salva
- then:
  - "Roguelike" fica selecionada e aparece no seletor depois dos gêneros;
  - `account_categories` tem "Roguelike";
  - o jogo tem `account_category_id` dessa categoria e `category_genre` nulo.

#### `UI-ADD-08`: categoria nova com nome existente seleciona a existente (R12)
- given: formulário de Z1
- when: escolhe "Nova categoria…", digita "aventura" e toca em "Criar"
- then:
  - aparece "Essa categoria já existe.";
  - "Aventura" fica selecionada;
  - nenhuma linha nova em `account_categories`.

#### `UI-ADD-09`: plataforma removida não é oferecida (R5)
- given: `FRESH_ACCOUNT` desligou PC em Minhas plataformas
- when: abre `/adicionar`, busca "zelda" e toca em Z3 (só PC)
- then:
  - os chips não têm PC;
  - o seletor de plataforma não tem PC e vem vazio.

### Cadastrar sem IGDB

#### `UI-MANUAL-01`: salva com lançamento em trimestre (S10)
- given: `FRESH_ACCOUNT` em `/adicionar`
- when: toca em "Cadastrar sem IGDB" e preenche:
  - título "Jogo Anunciado", plataforma Switch 2;
  - lançamento Trimestre T3, ano 2027;
  - categoria Estratégia, destino De olho.
  
  Depois, toca em "Salvar".
- then:
  - a linha tem `igdb_id` nulo, `cover_url` nulo, `title = 'Jogo Anunciado'`, `platform = 'switch2'`, `release_precision = 'quarter'`, `release_date = 2027-07-01`, `category_genre = 'strategy'` e `watch_year = 2027`;
  - o detalhe mostra "T3 2027".

#### `UI-MANUAL-02`: validação do formulário manual (S8, S11)
- given: formulário manual vazio
- when: toca em "Salvar"
- then:
  - aparecem "Informe o título.", "Escolha a plataforma.", "Informe o lançamento.", "Escolha a categoria." e "Escolha o destino.";
  - nada é gravado.

### Duplicado

#### `UI-DUP-01`: "Abrir o existente" vai ao jogo já cadastrado (R16, S13)
- given: `FRESH_ACCOUNT` já tem Z1 no Switch (mesmo igdb); formulário de Z1 com Switch e De olho
- when: toca em "Salvar" e depois em "Abrir o existente"
- then:
  - o diálogo mostra "Você já cadastrou Z1 em Switch.";
  - a tela vai para `/jogos/<id do existente>`;
  - `games` continua com uma linha.

#### `UI-DUP-02`: "Cadastrar mesmo assim" grava o segundo
- given: o mesmo do UI-DUP-01
- when: toca em "Salvar" e depois em "Cadastrar mesmo assim"
- then:
  - `games` tem duas linhas de Z1 no Switch;
  - a tela vai para `/jogos/<id do novo>`.

#### `UI-DUP-03`: manual compara o título normalizado na mesma plataforma (R16)
- given: `FRESH_ACCOUNT` já tem "The Legend of Zelda" no Switch (com igdb)
- when: cadastra sem IGDB "  the legend of  zelda " no Switch e salva; depois o mesmo título no PS5
- then:
  - no Switch, o diálogo de duplicado aparece;
  - no PS5, o jogo é gravado sem diálogo.

#### `UI-DUP-05`: jogo do IGDB avisa sobre cadastro manual com o mesmo título (R16)
- given: `FRESH_ACCOUNT` já tem "z1" no Switch, cadastrado sem IGDB; formulário de Z1 com Switch e De olho
- when: toca em "Salvar"
- then:
  - o diálogo mostra "Você já cadastrou z1 em Switch.";
  - nada é gravado até a escolha.

#### `UI-DUP-04`: fechar o diálogo volta ao formulário sem gravar (S13, S20)
- given: o diálogo de duplicado aberto
- when: aperta Esc
- then:
  - o diálogo fecha e o formulário continua preenchido;
  - nada é gravado;
  - o foco volta ao botão "Salvar".

### Gravação

#### `UI-SAVE-01`: falha ao gravar mantém o formulário (S12)
- given: formulário de Z1 completo; a gravação em `games` responde 500 (rota interceptada)
- when: toca em "Salvar"
- then:
  - aparece "Não foi possível salvar. Tente de novo.";
  - o formulário continua com os valores escolhidos;
  - a tela continua em `/adicionar`.

#### `UI-SAVE-02`: sem internet não salva (S12)
- given: formulário de Z1 completo
- when: o navegador fica sem conexão
- then:
  - "Salvar" fica desabilitado;
  - a faixa "sem internet" da F02 aparece.

### Detalhe provisório

#### `UI-DETAIL-01`: mostra o jogo salvo (S14)
- given: `FRESH_ACCOUNT` tem um jogo ASSINATURA Game Pass, Na fila, categoria criada "Roguelike", lançamento `month 2027-05-01`, no PS5
- when: abre `/jogos/<id>`
- then:
  - aparecem o título, a plataforma PS5 com a cor dela, "Assinatura · Game Pass", "Na fila", "Roguelike" e "mai/2027";
  - há o botão Voltar.

#### `UI-DETAIL-02`: jogo inexistente ou de outra conta
- given: um id que não existe, e um id de jogo de outra conta
- when: abre `/jogos/<id>` com cada um
- then:
  - aparece "Jogo não encontrado." com um link para Backlog nos dois casos.

### Layout

#### `UI-LAYOUT-03`: tela em 390×844 sem rolagem lateral nem erro (S20)
- given: viewport 390×844, `FRESH_ACCOUNT`
- when: percorre a busca com resultados, o formulário de Z1 com Backlog + Assinatura + Outro, o formulário manual e o diálogo de duplicado
- then:
  - nenhuma rolagem horizontal;
  - nenhum erro no console;
  - todos os controles são alcançados com Tab, com rótulo acessível.

## Manual

**How to verify:** o dono segue `docs/F03-adicionar-jogo/cloud-check.md` na `PREVIEW_URL` e olha a tela no celular.

#### `MAN-CLOUD-09`: busca real e gravação na preview (S19)
- given: `TWITCH_CLIENT_ID` e `TWITCH_CLIENT_SECRET` definidos na Vercel e Redeploy feito; `OWNER_EMAIL` logado na `PREVIEW_URL`
- when: busca "zelda" com o filtro Switch, escolhe um resultado, escolhe De olho e salva
- then:
  - os resultados mostram capa, título, ano e plataformas reais;
  - o detalhe do jogo salvo abre com os dados.

#### `MAN-CLOUD-10`: a função publicada recusa sem sessão (S19)
- given: a `PREVIEW_URL` (com o bypass de proteção da Vercel, como no roteiro)
- when: `GET <PREVIEW_URL>/api/games-search?q=zelda` sem `Authorization`
- then:
  - status 401 `{ reason: 'unauthorized' }`.

#### `MAN-LOOK-02`: aparência da tela Adicionar jogo
- given: `PREVIEW_URL` no celular
- when: o dono percorre a busca, os formulários e o diálogo
- then:
  - a tela segue o tema (cor da plataforma, fontes, degradê) e é confortável de usar com uma mão.
- notes: subjective: human check
