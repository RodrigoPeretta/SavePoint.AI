# Contract: F05 Atualizar: dados do IGDB e adiamento

## Prerequisites

**Runtime:** Windows com Docker rodando; Node 24 e npm 11; Chromium do Playwright. Pilha Supabase local e app subidos por `npm run env:start`, com a migração `game_refresh` aplicada.

**Data:**
- `FRESH_ACCOUNT`: conta nova por teste e2e, com Minhas plataformas no padrão (R4). Os jogos que um item diz existir são gravados antes da ação com o cliente da própria conta (`insertGame`, `updateGame`).
- `ACCOUNT_A`: conta da factory `createTestUser` (integração), com cliente `supabase-js` logado com a chave pública.
- `SCRATCH_DB`: banco descartável com as migrações até a anterior à `game_refresh`, onde ela é aplicada depois.
- `ANO`: o ano do runner (`runnerYear`). "ANO+1" é o ano seguinte.

**Files:**
- `tests/fixtures/igdb/game-regions.json`: resposta crua do IGDB com um jogo (id 1001) com capa, gêneros e, no Switch, registros do Japão, da Europa, mundial e do Brasil com datas diferentes. Used by: API-DATA-01, API-SEARCH-01.
- `tests/fixtures/games-search/zelda.json` (da F03, com `origin` em cada lançamento): `Z1` no Switch, gêneros `[adventure, rpg]`. Used by: UI-REFRESH-05, UI-REFRESH-06.

**Configuration:**
- `APP_URL`: a URL impressa pelo `env:start`, com `VITE_LOCAL_PASSWORD_LOGIN=true`.

**External:**
- IGDB, Twitch e Supabase Auth são simulados com MSW nos testes da `/api`. Nos e2e, `/api/game-data` e `/api/games-search` são respondidas por `page.route` (a rota padrão de `/api/game-data` responde `failed`/`source-down`), e `https://images.igdb.com/**` por um PNG 1×1. Nenhum item chama o IGDB de verdade.

## Gates

- **check**: `npm run check`. Passam typecheck, lint sem warnings, camadas, knip, unit, integração, e2e e build.
- **migrations**: `npm run db:check-migrations`. A migração nova não é destrutiva.
- **kit check**: `node .claude/check.mjs`. Gates, segredos, dependências e as regras (cada uma com testes que percebem quando o código quebra).

## Coverage

| Requirement | Source | Items |
|---|---|---|
| Atualizar no Detalhe preenche data da plataforma do cadastro, capa e categoria sugerida a partir do IGDB. | PRD | SVC-REFRESH-01, UI-REFRESH-01 |
| Salvar um jogo novo ligado ao IGDB dispara o Atualizar dele. | PRD | UI-REFRESH-05 |
| Campo com cadeado não muda após o Atualizar, mesmo com valor diferente na fonte. | PRD | SVC-REFRESH-02, UI-REFRESH-02 |
| Valor vazio na fonte não apaga valor existente. | PRD | SVC-REFRESH-03 |
| Mudança de data acrescenta uma entrada ao histórico. | PRD | SVC-DB-01, UI-REFRESH-01 |
| Data 15/03/2026 → 20/05/2026 marca "Adiado (1×)"; uma segunda mudança para depois marca "Adiado (2×)". | PRD | SVC-DELAY-01, SVC-DELAY-02, UI-REFRESH-01 |
| "T3 2026" → 15/09/2026 não é adiamento; "2026" → 31/12/2026 não é adiamento; 15/03/2026 → "2026" é adiamento; qualquer data → "TBD" é adiamento. | PRD | SVC-DELAY-01 |
| Jogo adiado e depois antecipado continua com o selo "Adiado (n×)" até lançar. | PRD | SVC-DELAY-02 |
| Quando a data de lançamento passa, o selo vira "Lançado". | PRD | SVC-DELAY-03, UI-REFRESH-08 |
| Com datas de várias regiões, vale a ordem Brasil, mundial, América do Norte, Europa, outras; na mesma região, o lançamento completo vence o acesso antecipado e a data mais precisa vence a mais vaga, na busca e no Atualizar. Um "TBD" só vale quando nenhuma região tem data para a plataforma. | PRD | SVC-REGION-01, SVC-REGION-02, SVC-REFRESH-03, API-DATA-01, API-SEARCH-01 |
| Se a região usada muda entre duas atualizações, a data muda e entra no histórico; só conta como adiamento se a região anterior também adiou e a data mostrada é adiamento. | PRD | SVC-REGION-03, SVC-REGION-04, SVC-DB-01, UI-REFRESH-10 |
| Mudar a data à mão de um jeito que contaria como adiamento pergunta "Foi adiado ou é correção?"; a correção entra no histórico e não conta no selo. | PRD | SVC-FIX-01, UI-FIX-01, UI-FIX-02 |
| Categoria diferente da sugerida, escolhida ao adicionar, não muda no Atualizar. | PRD | SVC-CAT-01, UI-REFRESH-05 |
| Jogo De olho na lista de 2028 antecipado para 2027 aparece na lista de 2027; jogo De olho sem data que ganha uma data de 2028 aparece na lista de 2028. | PRD | SVC-YEAR-01; a lista na tela é contrato da F07 (aqui se prova o ano gravado) |
| Jogo De olho na lista de 2027 adiado para 2028 aparece na lista de 2028; jogo De olho na lista de 2027 que vira "TBD" aparece na lista de 2028. | PRD | SVC-YEAR-01, UI-REFRESH-01; a lista na tela é contrato da F07 (aqui se prova o ano gravado e mostrado no Detalhe) |
| O botão em Configurações atualiza todos os jogos da conta, mostra "n de N" e pode ser cancelado mantendo os já atualizados. (Que o Atualizar tudo de cada lista respeita os filtros dela é provado na F07, na F08 e na F09.) | PRD | UI-ALL-01, UI-ALL-02; filtros da lista: contratos da F07, da F08 e da F09 |
| Fechar o app no meio do Atualizar tudo mantém os jogos já atualizados, como no Cancelar. | PRD | UI-ALL-04 |
| No fim aparece o resumo das mudanças; tocar nele lista o que mudou por jogo. | PRD | SVC-SUM-01, UI-ALL-03 |
| Falha numa fonte marca o jogo "Atualização parcial" e não impede as outras fontes. | PRD | SVC-REFRESH-04, API-DATA-02, UI-REFRESH-03; com mais de uma fonte, contrato da F06 |
| Cada jogo mostra "Atualizado há X dias"; jogo sem IGDB é pulado com aviso. | PRD | SVC-AGE-01, SVC-SUM-01, UI-REFRESH-08, UI-ALL-03 |
| R14 adiamento e contador | spec 3 | SVC-DELAY-01, SVC-DELAY-02 |
| R15 lançado | spec 3 | SVC-DELAY-03, UI-REFRESH-08 |
| R25 cadeado | spec 3 | SVC-REFRESH-02, UI-REFRESH-02 |
| R26 valor vazio; TBD explícito muda | spec 3 | SVC-REFRESH-03 |
| R27 ordem de regiões; TBD só sem nenhuma data | spec 3 | SVC-REGION-01, SVC-REGION-02, SVC-REGION-03, SVC-REFRESH-03, API-DATA-01, API-SEARCH-01 |
| R28 troca de origem só conta se a anterior também adiou | spec 3 | SVC-REGION-03, SVC-REGION-04, API-DATA-01, UI-REFRESH-10 |
| R29 correção à mão | spec 3 | SVC-FIX-01, UI-FIX-01, UI-FIX-02 |
| R30 ano da lista | spec 3 | SVC-YEAR-01, SVC-YEAR-02, UI-REFRESH-01, UI-FIX-01 |
| R31 categoria trocada ao adicionar | spec 3 | SVC-CAT-01, UI-REFRESH-05 |
| R32 sem IGDB | spec 3 | SVC-SUM-01, UI-ALL-03 |
| S1 sessão, parâmetro, status por fonte | spec 3 | API-DATA-01, API-DATA-02, API-DATA-04 |
| S2 fora do ar e não encontrado | spec 3 | API-DATA-02 |
| S3 botão e "Atualizando…" | spec 3 | UI-REFRESH-01 |
| S4 lista do que mudou | spec 3 | UI-REFRESH-01, UI-REFRESH-02 |
| S5 falha do IGDB e marca que sai | spec 3 | SVC-REFRESH-04, UI-REFRESH-03 |
| S6 falha ao chegar na `/api` ou ao gravar | spec 3 | UI-REFRESH-09 |
| S7 idade e jogo sem IGDB | spec 3 | SVC-AGE-01, UI-REFRESH-01, UI-REFRESH-08 |
| S8 automático ao salvar e ao ligar | spec 3 | UI-REFRESH-05, UI-REFRESH-06 |
| S9 edição durante a atualização vence | spec 3 | UI-REFRESH-07 |
| S10 selos | spec 3 | SVC-DELAY-02, SVC-DELAY-03, UI-REFRESH-08 |
| S11 marca "adiado" no histórico | spec 3 | UI-REFRESH-01, UI-FIX-02 |
| S12 diálogo e "Voltar" | spec 3 | UI-FIX-01, UI-FIX-02, UI-FIX-03 |
| S13 todos os jogos, sequência, intervalo | spec 3 | UI-ALL-01, UI-ALL-03 |
| S14 faixa em todas as telas | spec 3 | UI-ALL-01, UI-LAYOUT-01 |
| S15 Cancelar, sair, fechar | spec 3 | UI-ALL-02, UI-ALL-04 |
| S16 um por vez | spec 3 | UI-ALL-01 |
| S17 falha não para; sem conexão para | spec 3 | UI-ALL-03, UI-ALL-05 |
| S18 resumo e lista | spec 3 | SVC-SUM-01, UI-ALL-02, UI-ALL-03 |
| S19 jogos anteriores à F05 | spec 3 | SVC-DB-02 |
| S20 troca de plataforma | spec 3 | SVC-REGION-03 |
| S21 tamanhos, teclado, anúncio; aparência | spec 3 | UI-LAYOUT-01, UI-LOOK-01 |

## Service (domínio e banco)

**How to verify:** testes unitários de `src/domain/` com `today` fixo e fuso `America/Sao_Paulo`; para o banco, testes de `tests/integration/`.

### Adiamento e lançado

#### `SVC-DELAY-01`: o que conta como adiamento (R14)
- given: mudanças registradas em 2026-01-10, com a mesma origem
- when: cada mudança é avaliada
- then:
  - contam: 15/03/2026 → 20/05/2026; 15/03/2026 → 16/03/2026; 15/03/2026 → "2026"; mar/2026 → "T1 2026"; "2026" → TBD;
  - não contam: "T3 2026" → 15/09/2026; "T3 2026" → 30/09/2026; "2026" → 31/12/2026; 20/05/2026 → 15/03/2026; TBD → 20/05/2026;
  - 15/03/2019 → 20/05/2019 não conta (pela data nova, já lançou).

#### `SVC-DELAY-02`: contador e selo (R14)
- given: um histórico com 15/03/2026 → 20/05/2026 → 10/09/2026 → 01/08/2026, registrado até 2026-02-10
- when: o selo é calculado em 2026-02-11
- then:
  - depois da segunda data, "Adiado (1×)"; depois da terceira, "Adiado (2×)";
  - depois da antecipação para 01/08/2026, continua "Adiado (2×)";
  - um histórico sem adiamento e ainda não lançado não tem selo.

#### `SVC-DELAY-03`: quando está lançado (R15)
- given: hoje = 2026-09-30
- when: o selo é calculado
- then:
  - 30/09/2026 e "T3 2026" estão lançados; 01/10/2026, "2026" e TBD não;
  - jogo com 2 adiamentos e lançado tem o selo "Lançado", não "Adiado".

### Região do IGDB

#### `SVC-REGION-01`: ordem de regiões (R27)
- given: registros de uma plataforma em várias regiões, o do Japão com a data mais cedo
- when: a data é escolhida, tirando a região vencedora a cada vez
- then:
  - a ordem é Brasil, mundial, América do Norte, Europa, Austrália, Nova Zelândia, Japão, Ásia, Coreia, China, sem região;
  - TBD do Brasil com data mundial, mesmo vaga ("2027"): vale a mundial; TBD do Brasil com data só no Japão: vale a do Japão;
  - TBD em todas as regiões com registro: o lançamento é TBD, com a origem da primeira delas;
  - nome de região desconhecido vale como sem região; sem nenhum registro legível, não há data.

#### `SVC-REGION-02`: desempate dentro da região (R27)
- given: registros da mesma região
- when: a data é escolhida
- then:
  - lançamento completo "2027" vence acesso antecipado 15/03/2026, e sem situação informada vale como completo;
  - entre completos, 20/05/2027 vence "2027", que vence TBD; entre dois dias, o mais cedo;
  - registros cancelados ("Cancelled", "Canceled") e "Offline" são ignorados;
  - "Early-Access", "early access" e "Early Access" são tratados igual.

#### `SVC-REGION-03`: troca de origem sem adiamento na origem anterior não conta (R28)
- given: um jogo com data 15/03/2027 de uma origem conhecida e, para cada caso, uma data nova 20/05/2027
- when: o Atualizar é aplicado
- then:
  - de mundial para Brasil, e de acesso antecipado para completo na mesma região, com a origem anterior parada, antecipada ou fora da resposta: a data muda, com a marca de que não conta;
  - de origem não registrada para qualquer região: não conta;
  - mundial → mundial: conta; data digitada à mão → IGDB: conta;
  - trocar a plataforma em "Editar" sem mudar a data deixa a origem como não registrada.

#### `SVC-REGION-04`: troca de origem em que a anterior também adiou (R28)
- given: um jogo com data 15/03/2027 de origem mundial, e uma resposta em que vale a data do Brasil e que traz também o registro mundial
- when: o Atualizar é aplicado
- then:
  - mundial e Brasil em 20/09/2027: vale a do Brasil e conta;
  - mundial só mais vago ("mar/2027") ou TBD, com o Brasil mais tarde: conta;
  - mundial em 20/09/2027 e Brasil em 10/03/2027: a data muda e não é adiamento; Brasil em 15/03/2027: só a origem muda, sem mudança a mostrar;
  - só a origem anterior, na plataforma do jogo, é comparada (Steam Deck lê a do PC);
  - acesso antecipado e completo da mesma região são origens separadas, e vários registros da mesma origem se desempatam pela R27.

### Data mudada à mão

#### `SVC-FIX-01`: quando perguntar (R29)
- given: um jogo com 15/03/2027 e hoje = 2026-12-16
- when: o formulário "Editar" é validado com outra data
- then:
  - 20/05/2027, "2027" e TBD pedem a resposta; 01/02/2027 e a mesma data não pedem; 10/01/2020 não pede;
  - respondida como correção, a gravação leva a marca de que não conta; como adiamento, leva a de que conta;
  - nos dois casos o lançamento ganha cadeado (R17).

### Aplicar a atualização

#### `SVC-REFRESH-01`: data, capa e categoria vindas do IGDB
- given: um jogo do PS5 sem cadeados, com dados diferentes dos do IGDB, que tem datas para PS5 e Switch
- when: o Atualizar é aplicado
- then:
  - o lançamento é o do PS5, com a origem; a capa e a categoria são as do IGDB (R11);
  - as mudanças listadas são exatamente essas três; aplicar de novo não lista nenhuma.

#### `SVC-REFRESH-02`: cadeado (R25)
- given: um jogo com lançamento, capa e categoria travados, um de cada vez e todos juntos
- when: o Atualizar é aplicado com três valores diferentes
- then:
  - o campo travado fica igual e não aparece nas mudanças; os destravados mudam;
  - os cadeados não mudam.

#### `SVC-REFRESH-03`: valor vazio e TBD explícito (R26)
- given: um jogo com data do Brasil, capa e categoria, sem cadeados
- when: o IGDB vem sem registro para a plataforma, sem capa e sem gênero conhecido; depois, com TBD no Brasil e nenhuma data em outra região; e, à parte, com TBD só em outra região
- then:
  - no primeiro caso nada muda;
  - no segundo a data vira TBD e conta como adiamento (R14);
  - no terceiro a data vira TBD e não conta, porque a origem mudou (R28).

#### `SVC-REFRESH-04`: falha de fonte
- given: um jogo atualizado ontem
- when: o Atualizar é aplicado com o IGDB em `failed`
- then:
  - nenhum dado do jogo nem a data da última atualização muda; o IGDB entra nas fontes com falha;
  - uma atualização seguinte com `ok` grava o instante e limpa a falha.

### Ano da lista

#### `SVC-YEAR-01`: a lista segue a data (R30)
- given: hoje = 2026-12-16 e jogos De olho
- when: o lançamento muda
- then:
  - lista 2027: 15/10/2027 → 10/02/2028 vai para 2028; lista 2028: "2028" → 20/11/2027 vai para 2027;
  - lista 2027: TBD → mar/2028 vai para 2028; 15/10/2027 → TBD vai para 2028.

#### `SVC-YEAR-02`: quando a lista não muda (R30)
- given: hoje = 2026-12-16
- when: o lançamento muda
- then:
  - jogo de 2027 posto à mão na lista de 2028: 15/03/2027 → 20/05/2027 fica em 2028;
  - ano novo fora da faixa (antes de 2000 ou depois de 2036) não muda a lista; 2036 muda;
  - jogo Comprado com ano da lista guardado não muda o ano.

### Categoria, resumo e idade

#### `SVC-CAT-01`: categoria trocada ao adicionar (R31)
- given: um resultado do IGDB com sugestão "Aventura"
- when: o jogo é montado para salvar
- then:
  - com "Aventura", sem cadeado; com "RPG" ou com categoria criada pela conta, cadeado na categoria;
  - sem sugestão do IGDB, cadeado na categoria escolhida; cadastro sem IGDB, sem cadeado.

#### `SVC-SUM-01`: resumo do Atualizar tudo (R32)
- given: resultados de vários jogos, com 2 adiados, 1 data nova que não é adiamento, 1 capa nova, 3 jogos sem IGDB e 1 falha
- when: o resumo é montado
- then:
  - o texto é "2 adiados · 1 data nova · 1 capa nova · 3 sem IGDB · 1 falha";
  - o singular aparece com 1 ("1 adiado"); tipos zerados não aparecem; sem nada, "Nada mudou.";
  - cancelado em 7 de 31, começa por "Cancelado em 7 de 31";
  - jogos sem IGDB não entram na lista a atualizar.

#### `SVC-AGE-01`: "Atualizado há X dias"
- given: hoje = 2026-12-16 no fuso do aparelho
- when: o texto é calculado
- then:
  - hoje 00:10 → "Atualizado hoje"; ontem 23:50 → "Atualizado há 1 dia"; 2026-12-04 → "Atualizado há 12 dias"; nunca → "Nunca atualizado".

### Banco

#### `SVC-DB-01`: histórico com a marca, e limites das colunas novas (R13, R28)
- given: um jogo de `ACCOUNT_A` com 15/03/2027
- when: a conta grava 20/05/2027 com a marca de que não conta, depois 10/09/2027 com a de que conta, depois só o título
- then:
  - o histórico tem 3 entradas, com as marcas `true`, `false`, `true`;
  - fonte com falha fora da lista conhecida e origem em formato inválido são recusadas pelo `check`.

#### `SVC-DB-02`: jogos anteriores à F05 (S19)
- given: `SCRATCH_DB` com jogos: ligado ao IGDB com data e sem cadeado; ligado com cadeado no lançamento; ligado com categoria criada; sem IGDB com categoria criada
- when: a migração `game_refresh` é aplicada
- then:
  - o primeiro fica com a origem não registrada; o segundo e o sem IGDB, com origem nula;
  - o ligado com categoria criada ganha cadeado na categoria, sem perder nem repetir outros; o sem IGDB não ganha;
  - nenhum jogo ganha entrada nova no histórico, e as antigas podem contar.

## HTTP API

**How to verify:** chamadas ao handler com `Request`, com Auth, Twitch e IGDB simulados por MSW; 401 e 400 também pelo app no ar.

### Dados do jogo

#### `API-DATA-01`: dados do IGDB pela ordem de regiões
- given: sessão válida e o IGDB respondendo `game-regions.json`
- when: `GET /api/game-data?igdbId=1001`
- then:
  - 200 com `sources.igdb.status` = `ok`, capa, gêneros e o lançamento do Switch do Brasil, com `origin` = `brazil`;
  - a consulta ao IGDB pede o id 1001, a região e a situação de cada registro;
  - plataforma sem registro legível não aparece em `releases`;
  - `releasesByOrigin` traz a data de cada origem do Switch, com completo e antecipado separados e o desempate da R27; resposta sem o campo é aceita pelo app.

#### `API-DATA-02`: IGDB fora do ar, ou sem o jogo
- given: sessão válida
- when: o IGDB responde 500, estoura o tempo, responde fora do formato, ou faltam as credenciais; e, à parte, responde uma lista vazia
- then:
  - nas falhas, 200 com `sources.igdb` = `{ "status": "failed", "reason": "source-down" }`;
  - um aviso no log com a fonte e o motivo, sem o token;
  - com a lista vazia, 200 com `reason` = `not-found`.

#### `API-DATA-04`: sem sessão ou com id inválido
- given: nenhuma chamada ao IGDB esperada
- when: a função é chamada sem token, com token recusado, e com `igdbId` ausente, `0`, `-1`, `1.5` e `abc`
- then:
  - sem sessão: 401 `{ "reason": "unauthorized" }`, mesmo com id inválido;
  - com sessão: 400 `{ "reason": "invalid-id" }`;
  - o IGDB não é consultado.

### Busca

#### `API-SEARCH-01`: a busca usa a mesma ordem de regiões
- given: sessão válida e o IGDB respondendo `game-regions.json`
- when: `GET /api/games-search?q=zelda`
- then:
  - o lançamento do Switch e o `origin` são os mesmos de API-DATA-01.

## UI

**How to verify:** Playwright em `APP_URL` com `FRESH_ACCOUNT`; em 1280×800, salvo quando o item diz outro tamanho.

### Atualizar um jogo

#### `UI-REFRESH-01`: adiamento para outro ano
- given: jogo De olho na lista de ANO+1, com data 15/10/ANO+1 de origem mundial; o IGDB responde 10/02/ANO+2, mundial
- when: toca em "Atualizar" no Detalhe
- then:
  - "Atualizando…" enquanto espera, e um segundo toque não faz outra chamada;
  - aparecem "Lançamento: 15/10/ANO+1 → 10/02/ANO+2 (adiado)" e "Lista De olho: ANO+1 → ANO+2";
  - o Detalhe mostra o selo "Adiado (1×)", a lista de ANO+2 e "Atualizado hoje";
  - o histórico ganha a data nova, com a marca "adiado".

#### `UI-REFRESH-02`: nada muda com tudo travado
- given: jogo com lançamento, capa e categoria travados e o IGDB com valores diferentes
- when: toca em "Atualizar"
- then:
  - aparece "Nada mudou."; os três valores e os cadeados continuam;
  - o Detalhe mostra "Atualizado hoje".

#### `UI-REFRESH-03`: IGDB fora do ar e depois de volta
- given: jogo ligado ao IGDB, com a fonte em `failed`/`source-down`
- when: toca em "Atualizar"; depois, com a fonte em `ok`, toca de novo
- then:
  - na primeira: "O IGDB não respondeu. O jogo ficou como estava.", a marca "Atualização parcial" e os dados iguais, também depois de recarregar;
  - na segunda: a marca sai.

#### `UI-REFRESH-05`: jogo novo se atualiza sozinho
- given: a busca responde `zelda.json` e `/api/game-data` responde os mesmos dados de `Z1`
- when: adiciona `Z1` no Switch trocando a categoria sugerida por outra
- then:
  - `/api/game-data` é chamada uma vez com o id do jogo;
  - o Detalhe mostra "Atualizado hoje", sem "Adiado" e com uma só entrada no histórico;
  - a categoria escolhida continua, com cadeado.

#### `UI-REFRESH-06`: jogo recém-ligado se atualiza sozinho
- given: jogo sem IGDB, com TBD; a busca responde `zelda.json`
- when: conclui "Ligar ao IGDB" com `Z1`
- then:
  - `/api/game-data` é chamada uma vez e o Detalhe passa a "Atualizado hoje".

#### `UI-REFRESH-07`: edição feita durante a atualização vence
- given: a resposta de `/api/game-data`, com outra data, fica presa
- when: com o Atualizar em curso, a conta muda a data do jogo e o cadeado dela direto no banco, e a resposta é solta
- then:
  - a data gravada durante a espera continua, com cadeado;
  - os campos sem cadeado são atualizados.

#### `UI-REFRESH-08`: Detalhe de jogo lançado e de jogo sem IGDB
- given: um jogo do IGDB com dois adiamentos no histórico e data de ontem, e um jogo sem IGDB
- when: abre o Detalhe de cada um
- then:
  - no primeiro, aparece o selo "Lançado" e não aparece "Adiado";
  - no segundo, aparece "Ligue ao IGDB para atualizar." e não há botão "Atualizar".

#### `UI-REFRESH-09`: sem resposta da `/api`
- given: jogo ligado ao IGDB e `/api/game-data` falhando na rede
- when: toca em "Atualizar"
- then:
  - aparece "Não foi possível atualizar. Tente de novo.", o botão volta e o jogo não ganha "Atualização parcial".

#### `UI-REFRESH-10`: adiamento com troca de região (R28)
- given: jogo com data mundial 15/03/ANO+1, e a resposta com Brasil e mundial em 20/09/ANO+1
- when: toca em "Atualizar" e, depois do resultado, toca de novo, com a mesma resposta
- then:
  - na primeira vez aparece "(adiado)" na mudança, o selo "Adiado (1×)" e a marca no histórico;
  - na segunda aparece "Nada mudou.", o selo continua em 1× e o histórico continua com duas entradas.

### Data mudada à mão

**Shared given:** jogo De olho na lista de ANO+1, com data 15/10/ANO+1, e o formulário "Editar" aberto.

#### `UI-FIX-01`: foi adiado
- when: muda a data para 10/02/ANO+2, toca em "Salvar" e em "Foi adiado"
- then:
  - antes da resposta nada é gravado;
  - o Detalhe mostra "Adiado (1×)", a lista de ANO+2 e o cadeado no lançamento.

#### `UI-FIX-02`: é correção
- when: muda a data para 20/11/ANO+1, toca em "Salvar" e em "É correção"
- then:
  - o histórico ganha a data nova, sem a marca "adiado";
  - não há selo "Adiado".

#### `UI-FIX-03`: voltar ao formulário
- when: muda a data para 20/11/ANO+1 e o título, toca em "Salvar" e em "Voltar"
- then:
  - o formulário continua aberto com o que foi digitado, e nada foi gravado.

### Atualizar todos

#### `UI-ALL-01`: progresso acompanha a navegação
- given: 4 jogos com IGDB e 1 sem
- when: toca em "Atualizar todos os jogos" em Configurações e vai para outra aba
- then:
  - a faixa mostra "Atualizando n de 4" subindo, também na outra aba e no Detalhe de um jogo;
  - as chamadas são uma por vez, com pelo menos 1 s entre o fim de uma e o começo da outra;
  - de volta a Configurações, o botão não começa outro.

#### `UI-ALL-02`: cancelar
- given: 4 jogos com IGDB, com data nova para todos
- when: toca em "Cancelar" durante o segundo
- then:
  - nenhuma chamada nova é feita e o resumo começa por "Cancelado em";
  - os já atualizados ficam com a data nova; os outros, com a antiga.

#### `UI-ALL-03`: resumo, lista e falha no meio
- given: 3 jogos com IGDB (o primeiro adiado, o segundo com a fonte fora do ar, o terceiro com capa nova) e 1 sem IGDB
- when: o Atualizar tudo termina e toca em "Ver mudanças"
- then:
  - o resumo é "1 adiado · 1 capa nova · 1 sem IGDB · 1 falha";
  - a lista mostra cada jogo com o que mudou, a falha e o sem IGDB;
  - tocar no título de um jogo abre o Detalhe dele; "Fechar" tira a faixa.

#### `UI-ALL-04`: fechar ou sair no meio
- given: o Atualizar tudo em curso, com o primeiro jogo já atualizado
- when: recarrega a página; num segundo caso, toca em "Sair"
- then:
  - o primeiro jogo continua atualizado; nenhuma chamada nova é feita e a faixa não aparece.

#### `UI-ALL-05`: sem conexão no meio
- given: 4 jogos com IGDB e o Atualizar tudo em curso
- when: a conexão cai depois do primeiro
- then:
  - a sequência para e a faixa mostra "Sem conexão: parou em 1 de 4.";
  - o primeiro jogo continua atualizado.

### Layout

#### `UI-LAYOUT-01`: dois tamanhos e teclado
- given: 390×844 e 1280×800, com o Atualizar tudo em curso, depois com o resumo, e o Detalhe com selo, "Atualização parcial" e o diálogo da data
- when: percorre as telas, em 1280×800 só com o teclado
- then:
  - sem rolagem lateral nem conteúdo cortado; a faixa não cobre a navegação nem o "+";
  - dá para atualizar, cancelar, ver as mudanças, fechar e responder ao diálogo por teclado, com foco visível, e o foco não se perde quando a faixa muda;
  - o começo, o fim e a falha são anunciados (papel `status` ou `alert`);
  - nenhum erro no console.

#### `UI-LOOK-01`: aparência
- given: Detalhe com "Adiado (2×)", Detalhe "Lançado", faixa em curso, resumo e lista de mudanças, em 390×844 e 1280×800
- when: cada tela é capturada
- then:
  - os selos e a faixa seguem o estilo da F17 e se leem bem sobre o topo do Detalhe;
  - o selo "Adiado" chama mais atenção que "Lançado".
- notes: visual: screenshot
