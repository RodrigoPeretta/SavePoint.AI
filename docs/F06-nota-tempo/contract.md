# Contract: F06 Nota e tempo de jogo

## Prerequisites

**Runtime:** Windows com Docker rodando; Node 24 e npm 11; Chromium do Playwright. Pilha Supabase local e app subidos por `npm run env:start`, com a migração `score_and_playtime` aplicada.

**Data:**
- `FRESH_ACCOUNT`: conta nova por teste e2e, com Minhas plataformas no padrão (R4). Os jogos que um item diz existir são gravados antes da ação com o cliente da própria conta. Salvo indicação, são ligados ao IGDB, no Switch, sem nota, sem tempo e sem identificação.
- `ACCOUNT_A`: conta da factory `createTestUser` (integração), com cliente `supabase-js` logado com a chave pública.
- `SCRATCH_DB`: banco descartável com as migrações até a anterior à `score_and_playtime`, onde ela é aplicada depois.

**Files:**
- `tests/fixtures/metacritic/hades.html`: página reduzida com nome, ano 2020, nota geral 93, nota 92 no Switch e cartão "tbd" no Xbox One. Used by: API-SOURCE-01, API-SOURCE-04.
- `tests/fixtures/howlongtobeat/`: respostas de busca, de página de jogo e da página de desafio anti-robô. Used by: API-SOURCE-01, API-SOURCE-02, API-SOURCE-04.
- `tests/fixtures/igdb/time-to-beat.json`: tempos de um jogo, em segundos. Used by: API-SOURCE-01, API-SOURCE-02.

**Configuration:**
- `APP_URL`: a URL impressa pelo `env:start`, com `VITE_LOCAL_PASSWORD_LOGIN=true`. Used by: itens UI.

**External:**
- IGDB, Twitch, Metacritic, HowLongToBeat e Supabase Auth são simulados com MSW nos testes da `/api`. Nos e2e, `/api/game-data` é respondida por `page.route` e `https://images.igdb.com/**` por um PNG 1×1. Só MAN-REAL-01 chama os sites de verdade, pelo app local.

## Gates

- **check**: `npm run check`. Passam typecheck, lint sem warnings, camadas, knip, unit, integração, e2e e build.
- **migrations**: `npm run db:check-migrations`. A migração nova não é destrutiva.
- **kit check**: `node .claude/check.mjs`. Gates, segredos, dependências e as regras (cada uma com testes que percebem quando o código quebra).

## Coverage

| Requirement | Source | Items |
|---|---|---|
| Atualizar preenche a nota da crítica da plataforma do cadastro e as horas Main + Extra e Main do HowLongToBeat. | PRD | SVC-SCORE-01, SVC-TIME-01, API-SOURCE-01, UI-REFRESH-01, MAN-REAL-01 |
| Jogo sem tempo no HowLongToBeat recebe o do IGDB, com a indicação de que veio do IGDB. | PRD | SVC-TIME-02, UI-REFRESH-02 |
| Jogo sem nota na plataforma do cadastro recebe a nota geral do Metacritic, com a indicação "nota geral". | PRD | SVC-SCORE-01, UI-REFRESH-02, UI-DONE-01 |
| Colar em "Editar" o link da página certa do Metacritic ou do HowLongToBeat faz o Atualizar usar essa página. | PRD | SVC-EDIT-02, UI-EDIT-02 |
| Após o primeiro acerto, o Atualizar seguinte usa a identificação guardada do HowLongToBeat, mesmo que o título do jogo tenha sido editado. | PRD | API-SOURCE-04, UI-REFRESH-01 |
| Falha na fonte da nota ou no HowLongToBeat deixa o campo como estava, marca "Atualização parcial" e permite preenchimento manual; tempo vazio recebe o do IGDB, com a indicação. | PRD | SVC-TIME-02, SVC-REFRESH-01, UI-REFRESH-03, UI-EDIT-01 |
| O resumo conta notas novas e tempos atualizados. | PRD | SVC-SUM-01, UI-ALL-01 |
| R17 cadeado de nota e de tempo | spec 3 | SVC-EDIT-01, UI-EDIT-01 |
| R18 ligar ao IGDB não mexe em nota e tempo | spec 3 | SVC-EDIT-04 |
| R25 cadeado no Atualizar | spec 3 | SVC-REFRESH-02, UI-EDIT-01 |
| R26 valor vazio na fonte | spec 3 | SVC-SCORE-02, SVC-TIME-01 |
| R32 jogo sem IGDB | spec 3 | UI-ALL-03 |
| R35 nota da plataforma e geral | spec 3 | SVC-SCORE-01, SVC-SCORE-02, UI-REFRESH-02, UI-DONE-01 |
| R36 tempo e reserva | spec 3 | SVC-TIME-01, SVC-TIME-02, UI-REFRESH-02 |
| R37 identificação | spec 3 | SVC-MATCH-01, SVC-MATCH-02, SVC-REFRESH-04, API-SOURCE-04 |
| R38 correção à mão e por link | spec 3 | SVC-EDIT-01, SVC-EDIT-02, SVC-EDIT-03, UI-EDIT-02 |
| S1 sessão, parâmetros e status por fonte | spec 3 | API-PARAM-01, API-SOURCE-01, API-SOURCE-05 |
| S2 ok, none, failed e skipped | spec 3 | API-SOURCE-01, API-SOURCE-02, API-SOURCE-05 |
| S3 desafio e identificação das requisições; busca do Metacritic não usada | spec 3 | API-SOURCE-01, API-SOURCE-02 |
| S4 identificação que não existe mais | spec 3 | API-SOURCE-04, SVC-REFRESH-04 |
| S5 falha ou lentidão isolada; tempo do IGDB | spec 3 | API-SOURCE-02, SVC-REFRESH-01, UI-REFRESH-03 |
| S6 marca parcial e idade | spec 3 | SVC-REFRESH-01, UI-REFRESH-03 |
| S7 uma linha por fonte com falha | spec 3 | UI-REFRESH-03, UI-REFRESH-04 |
| S8 mudanças de nota e tempo; limite de 1 h | spec 3 | SVC-REFRESH-03, UI-REFRESH-01, UI-REFRESH-02 |
| S9 contagens no resumo | spec 3 | SVC-SUM-01, UI-ALL-01 |
| S10 fonte pulada depois de 3 falhas | spec 3 | UI-ALL-02 |
| S11 correção durante a atualização vence | spec 3 | SVC-REFRESH-04, UI-ALL-04 |
| S12 nota, tempo e ausência no Detalhe | spec 3 | UI-REFRESH-01, UI-REFRESH-02, UI-REFRESH-05 |
| S13 links externos exatos | spec 3 | UI-REFRESH-01, UI-REFRESH-05 |
| S14 campos e recusas em "Editar" | spec 3 | SVC-EDIT-01, SVC-EDIT-02, UI-EDIT-01, UI-EDIT-03, UI-EDIT-04 |
| S15 Atualizar ao salvar link ou plataforma | spec 3 | UI-EDIT-02 |
| S16 cartão de Zerados | spec 3 | UI-DONE-01 |
| S17 dois tamanhos, teclado | spec 3 | UI-LAYOUT-01, UI-LOOK-01 |
| S18 jogos já cadastrados | spec 3 | SVC-DB-01 |
| Limites das colunas | spec 4.2 | SVC-DB-02 |
| Resposta só com `igdb` continua legível | spec 4.3 | API-SOURCE-05 |
| Prazos por fonte e do app | spec 4.4 | API-SOURCE-02; prazo de 60 s do app: — (reason: configuração; conferida na revisão) |
| Provas que faltavam do Atualizar (TD-F05-02) | spec 2 | UI-ALL-03, UI-REFRESH-04, UI-REFRESH-06 |

## Service

**How to verify:** testes unitários do domínio e testes de integração no Supabase local.

### Nota

#### `SVC-SCORE-01`: nota da plataforma, nota geral e a troca entre elas
- given: jogo no PS5 sem nota; página com nota geral 82
- when: o Atualizar é aplicado
- then:
  - com nota 85 no PS5, grava 85 como nota da plataforma
  - sem nota no PS5, grava 82 como nota geral
  - jogo com nota geral 82 e página com 85 no PS5 passa a 85, da plataforma
  - jogo no Steam Deck usa a nota do PC

#### `SVC-SCORE-02`: nota guardada que a fonte não tem mais
- given: jogo com nota da plataforma 85
- when: a página só tem nota geral 82, ou não tem nota nenhuma
- then:
  - a nota continua 85, da plataforma
  - nota 88 digitada e destravada: vira 82, geral, no primeiro caso, e continua 88 no segundo

### Tempo

#### `SVC-TIME-01`: HowLongToBeat
- given: jogo sem tempo; IGDB com Main 20 e Main + Extra 30
- when: o HowLongToBeat responde com tempo
- then:
  - Main 23,6 e Main + Extra 48,7: grava os dois, do HowLongToBeat
  - só Main 22: grava só o Main, do HowLongToBeat, e Main + Extra fica vazio
  - jogo com tempo do IGDB 20 e 30 e HowLongToBeat só com Main 22: fica Main 22, sem Main + Extra
  - jogo com 23,6 e 48,7 do HowLongToBeat, que agora só tem Main 24: fica 24 e 48,7
  - 23,6 e 50,5 digitados e destravados, e HowLongToBeat só com Main 24: fica só Main 24

#### `SVC-TIME-02`: reserva do IGDB
- given: IGDB com Main 20 e Main + Extra 30
- when: o HowLongToBeat não traz tempo
- then:
  - respondeu que não tem: jogo sem tempo, ou com tempo antigo do IGDB, fica com 20 e 30, do IGDB
  - respondeu que não tem: tempo do HowLongToBeat não muda; tempo digitado e destravado vira 20 e 30, do IGDB
  - falhou ou foi pulado: jogo sem nenhum tempo recebe 20 e 30, do IGDB
  - falhou ou foi pulado: jogo com só um dos tempos, de qualquer origem, não muda

### Identificação

#### `SVC-MATCH-01`: nome e ano
- given: jogo do IGDB com nome e anos de lançamento
- when: os candidatos são comparados
- then:
  - "Ghost of Yōtei" casa com "Ghost of Yotei"; "Advance Wars 1+2: Re-Boot Camp" casa com "Advance Wars 1 + 2 Re-Boot Camp"; "God of War" não casa com "God of War III"
  - diferença de 1 ano é aceita e de 2 é recusada, em relação a qualquer ano de lançamento do jogo
  - "God of War" com lançamento em 2018 fica com o de 2018, não o de 2005
  - dois candidatos à mesma distância, ou falta de ano em um dos lados: nenhum

#### `SVC-MATCH-02`: endereço do Metacritic a partir do nome
- given: nomes do IGDB
- when: o endereço é montado
- then:
  - "Advance Wars 1+2: Re-Boot Camp" → `advance-wars-1-plus-2-re-boot-camp`
  - "Death Stranding: Director's Cut" → `death-stranding-directors-cut`
  - "Pokémon Legends: Z-A" → `pokemon-legends-z-a`
  - nome sem letra nem número latino não gera endereço

### Atualizar

#### `SVC-REFRESH-01`: cada fonte falha sozinha
- given: jogo com nota 90 e tempo 10 e 20 do HowLongToBeat
- when: o Atualizar é aplicado com uma ou mais fontes em falha
- then:
  - Metacritic em falha: a data nova do IGDB e o tempo novo são gravados, a nota fica 90 e só `metacritic` fica marcado
  - IGDB em falha e as outras `ok`: nota e tempo são gravados e só `igdb` fica marcado
  - falha só no tempo do IGDB marca `igdb` em jogo sem tempo com o HowLongToBeat `none`; não marca com tempo do HowLongToBeat guardado, nem com o tempo travado
  - fonte `skipped` mantém a marca que tinha; `none` a tira
  - "atualizado em" só não muda quando nenhuma fonte respondeu `ok` ou `none`

#### `SVC-REFRESH-02`: cadeados de nota e de tempo
- given: jogo com nota 70 e tempo 5 e 8, digitados e com cadeado
- when: o Atualizar traz nota 93 e tempo 23,6 e 48,7
- then:
  - com os dois cadeados, nada muda
  - sem o cadeado da nota, só a nota muda; sem o do tempo, só os dois tempos mudam

#### `SVC-REFRESH-03`: o que conta como mudança
- given: jogo com tempo 23,6 e 48,7 do HowLongToBeat e nota 90
- when: o Atualizar traz valores novos
- then:
  - 24,5 e 49,6 são gravados e não aparecem nas mudanças
  - 24,6 e 48,7 aparecem (mudança de exatamente 1 h)
  - de 4,1 para 5,1 também aparece
  - uma das horas que não existia e tempo que trocou de fonte aparecem, seja qual for a diferença
  - nota 91 aparece; a mesma nota não aparece

#### `SVC-REFRESH-04`: identificação que mudou
- given: o pedido saiu com o id 100 do HowLongToBeat e o endereço `a` do Metacritic
- when: a resposta é aplicada
- then:
  - se o jogo já tem o id 200 no banco, o tempo e o id da resposta são descartados e a nota é gravada
  - se a resposta traz outra página (a 100 não existe mais) só com Main 24, o jogo com 30 e 48,7 fica só com Main 24, e o aviso de página trocada está nas mudanças
  - se traz outra página do Metacritic só com nota geral 82, a nota 85 da plataforma vira 82, geral
  - a nota gravada é a da plataforma que o jogo tem no momento de gravar

### Resumo

#### `SVC-SUM-01`: contagens novas
- given: resultados de um Atualizar tudo
- when: o resumo é montado
- then:
  - "1 adiado · 3 notas novas · 1 tempo atualizado · 1 falha", nessa ordem
  - singular e plural: "1 nota nova", "2 tempos atualizados"
  - jogo com nota nova e HowLongToBeat em falha conta em "nota nova" e em "falha"
  - jogo com duas fontes em falha conta uma vez em "falha"

### Editar

#### `SVC-EDIT-01`: nota e horas à mão
- given: jogo com nota 93 da plataforma e tempo 23,6 e 48,7 do HowLongToBeat, sem cadeado
- when: "Editar" é validado
- then:
  - nota 0 e nota 100 são aceitas; -1, 101 e 8,5 são recusadas
  - horas "48,7", "48.7", 0,1 e 9999,9 são aceitas; 0, 10000 e 1,25 são recusadas
  - mudar a nota põe o cadeado dela e tira a origem; mudar uma das horas põe o cadeado do tempo e tira a origem
  - apagar a nota também põe o cadeado; apagar a nota e colar link novo do Metacritic na mesma gravação não põe; salvar sem mudar não muda origem nem cadeado

#### `SVC-EDIT-02`: links aceitos e recusados
- given: o formulário "Editar"
- when: um link é validado
- then:
  - `https://www.metacritic.com/game/hades/` e `https://www.metacritic.com/game/hades/critic-reviews/?platform=pc` dão `hades`
  - `https://howlongtobeat.com/game/62941` dá 62941
  - link de outro site, de outra seção do mesmo site ou sem `https://` é recusado
  - campo vazio tira a identificação

#### `SVC-EDIT-03`: valor antigo ao trocar link ou plataforma
- given: jogo com nota 93 e tempo 23,6 e 48,7 automáticos, com identificação
- when: "Editar" é salvo
- then:
  - link novo do HowLongToBeat apaga os dois tempos e mantém a nota; link novo do Metacritic apaga a nota e mantém os tempos
  - plataforma nova apaga a nota e mantém os tempos
  - valor com cadeado não é apagado; nota digitada e destravada não é apagada ao trocar a plataforma
  - link novo com a nota digitada na mesma gravação guarda a nota digitada, com cadeado

#### `SVC-EDIT-04`: ligar ao IGDB
- given: jogo sem IGDB com nota 70 e tempo digitados, com cadeado
- when: é ligado ao IGDB
- then:
  - nota, tempo e os cadeados deles não mudam
  - jogo sem nota e sem tempo não ganha esses cadeados

### Banco

#### `SVC-DB-01`: jogo anterior à migração
- given: `SCRATCH_DB` com um jogo com cadeado em capa e falha em `igdb`
- when: a migração é aplicada
- then:
  - o jogo continua igual, sem nota, sem tempo e sem identificação
  - os cadeados `score` e `playtime` e as falhas `metacritic` e `hltb` passam a ser aceitos

#### `SVC-DB-02`: limites das colunas
- given: `ACCOUNT_A` com um jogo
- when: grava valores pela API do Supabase
- then:
  - nota 0 e 100 são aceitas; -1 e 101 são recusadas
  - tempo 0 é recusado; 48,7 volta como 48,7
  - origem de nota sem nota e origem de tempo sem tempo são recusadas
  - endereço do Metacritic com barra é recusado

## HTTP API

**How to verify:** a função chamada com `Request`, com as fontes em MSW.

#### `API-PARAM-01`: sessão e parâmetros
- given: `/api/game-data`
- when: chega um pedido recusável
- then:
  - sem sessão: 401 `unauthorized`
  - `hltb=abc`, `hltb=0`, `metacritic=../x` ou `skip=outra`: 400 `invalid-parameter`
  - `igdbId` inválido: 400 `invalid-id`
  - nenhuma fonte é chamada em nenhum desses casos

#### `API-SOURCE-01`: primeira consulta, sem identificação
- given: as três fontes no ar, com Hades
- when: `GET /api/game-data?igdbId=<Hades>`
- then:
  - `metacritic` `ok`, com `slug` `hades`, geral 93, `switch` 92 e sem `xbox-one`
  - `hltb` `ok`, com id 62941, Main 23,6 e Main + Extra 48,7
  - `igdb.data.playtime` `ok`, em horas com uma casa
  - as requisições aos dois sites se identificam como SavePoint, e nenhuma vai à busca do Metacritic

#### `API-SOURCE-02`: falhas e ausências
- given: IGDB no ar
- when: um dos dois sites falha, ou não tem o jogo
- then:
  - página de desafio, 403, 500, resposta ilegível e falta de resposta em 10 s dão `failed`/`source-down` naquela fonte
  - jogo sem página nos dois sites dá `none` nos dois
  - consulta de tempo do IGDB em erro: `igdb` continua `ok` e `playtime` é `failed`
  - nos três casos, as outras fontes continuam `ok`, e a resposta é 200

#### `API-SOURCE-04`: identificação guardada
- given: pedido com `metacritic=hades&hltb=62941`
- when: a função consulta os sites
- then:
  - abre direto as duas páginas, sem busca por título, mesmo com outro nome no IGDB
  - página 404 e candidato aceito pelo nome: `ok` com a identificação nova
  - página 404 e nenhum candidato: `failed`/`not-found`

#### `API-SOURCE-05`: fontes não consultadas
- given: a função no ar
- when: a fonte é pulada
- then:
  - `skip=hltb` dá `hltb` `skipped`, sem requisição ao site
  - IGDB em falha e sem identificação: `metacritic` e `hltb` `skipped`; com identificação, são consultados
  - uma resposta só com `igdb` é lida pelo app com as outras como `skipped`

## UI

**How to verify:** e2e no Chromium, com `FRESH_ACCOUNT`, em 1280×800 salvo indicação, com `/api/game-data` por `page.route`.

### Detalhe

#### `UI-REFRESH-01`: nota e tempo chegam no Atualizar
- given: jogo sem nota e sem tempo; a resposta traz nota 93 no Switch, 23,6 e 48,7 h e as identificações
- when: toca em "Atualizar"
- then:
  - o painel lista "Nota da crítica: 93" e "Tempo: 48,7 h (Main + Extra) · 23,6 h (Main)"
  - o Detalhe mostra "93", "Main + Extra: 48,7 h" e "Main: 23,6 h", sem "nota geral" nem "Fonte: IGDB", e continua assim ao recarregar
  - os links Metacritic e HowLongToBeat abrem as páginas exatas
  - depois de editar o título, o próximo pedido leva as identificações guardadas

#### `UI-REFRESH-02`: nota geral e tempo do IGDB
- given: a resposta traz só nota geral 82, `hltb` `none` e tempo do IGDB 20 e 30,5
- when: toca em "Atualizar"
- then:
  - o Detalhe mostra "82 (nota geral)", "Main + Extra: 30,5 h", "Main: 20 h" e "Fonte: IGDB"
  - o painel mostra " (nota geral)" e " (IGDB)" nas mudanças
  - não há "Atualização parcial"

#### `UI-REFRESH-03`: uma fonte fora do ar e depois de volta
- given: jogo com nota 90; a resposta traz data nova, Metacritic em falha e HowLongToBeat em falha, com tempo do IGDB
- when: toca em "Atualizar"
- then:
  - a data nova aparece, a nota continua 90 e o tempo aparece com "Fonte: IGDB"
  - aparecem "O Metacritic não respondeu.", "O HowLongToBeat não respondeu." e "Atualização parcial"
  - na atualização seguinte, com tudo `ok`, a marca e as mensagens saem e o tempo passa a ser o do HowLongToBeat

#### `UI-REFRESH-04`: o que não existe mais
- given: jogo com identificações guardadas
- when: a resposta traz `not-found` no IGDB e nos dois sites
- then:
  - aparecem "O IGDB não tem mais este jogo.", "A página do Metacritic não existe mais. Troque o link em Editar." e o mesmo para o HowLongToBeat
  - "Nada mudou." não aparece

#### `UI-REFRESH-05`: jogo sem nota e sem tempo
- given: jogo com IGDB, sem valores e sem identificação
- when: abre o Detalhe
- then:
  - mostra "Sem nota" e "Sem tempo", cada um com a orientação de colar o link em Editar
  - jogo sem IGDB mostra "Sem nota" e "Sem tempo", sem a orientação
  - os links externos levam à busca dos sites

#### `UI-REFRESH-06`: sem conexão
- given: jogo com IGDB e o navegador sem conexão
- when: tenta "Atualizar" no Detalhe e "Atualizar todos os jogos" em Configurações
- then:
  - os dois botões estão desligados e nenhum pedido sai

### Atualizar tudo

#### `UI-ALL-01`: resumo com notas e tempos
- given: três jogos: um ganha nota e tempo, um ganha só nota com o HowLongToBeat em falha, um não muda
- when: "Atualizar todos os jogos" termina
- then:
  - a faixa mostra "2 notas novas · 1 tempo atualizado · 1 falha"
  - "Ver mudanças" mostra, no segundo jogo, a nota e "O HowLongToBeat não respondeu."

#### `UI-ALL-02`: site que parou de responder é pulado
- given: cinco jogos; o HowLongToBeat falha em todos
- when: "Atualizar todos os jogos" roda
- then:
  - os pedidos do quarto e do quinto jogo levam `skip` com o HowLongToBeat, e os três primeiros não
  - o resumo mostra uma vez "O HowLongToBeat parou de responder e foi pulado em 2 jogos."
  - as notas dos cinco jogos são gravadas

#### `UI-ALL-03`: nada para atualizar e coleção ilegível
- given: contas sem jogo com IGDB
- when: toca em "Atualizar todos os jogos"
- then:
  - conta vazia: "Nenhum jogo para atualizar."
  - conta só com 2 jogos sem IGDB: "2 sem IGDB", sem nenhum pedido a `/api/game-data`
  - com a leitura dos jogos em erro: "Não foi possível ler os jogos. Tente de novo."

#### `UI-ALL-04`: link trocado no meio da sequência
- given: "Atualizar todos os jogos" em andamento no primeiro de dois jogos; o segundo tem o id 100 do HowLongToBeat
- when: antes da vez dele, o link do segundo passa para o id 200
- then:
  - o pedido do segundo jogo leva o id 200
  - no fim, o jogo tem o id 200 e o tempo dessa página

### Editar

#### `UI-EDIT-01`: nota e horas à mão
- given: jogo com nota 93 e tempo automáticos
- when: em "Editar", muda a nota para 88 e o Main + Extra para "50,5" e salva
- then:
  - o Detalhe mostra "88" e "Main + Extra: 50,5 h", com "Destravar" em cada um
  - um Atualizar com outros valores não os muda
  - depois de destravar a nota, o Atualizar seguinte a muda

#### `UI-EDIT-02`: colar o link da página certa
- given: jogo com nota 60 e tempo 5 h de páginas erradas
- when: em "Editar", cola os links certos dos dois sites e salva
- then:
  - um Atualizar começa sozinho e leva as identificações coladas
  - o Detalhe passa a mostrar a nota e o tempo da resposta
  - se esse Atualizar falha, o jogo fica "Sem nota" e "Sem tempo", com os links guardados
  - trocar só a plataforma também começa um Atualizar: a nota passa a ser a da plataforma nova, e o tempo não muda

#### `UI-EDIT-03`: recusas
- given: o formulário "Editar"
- when: salva com nota 101, horas 0 e um link de outro site em cada campo de link
- then:
  - cada campo mostra a sua mensagem da S14
  - nada é gravado e o que foi digitado continua no formulário

#### `UI-EDIT-04`: formulário aberto durante a atualização
- given: "Editar" aberto durante um Atualizar que traz nota e tempo
- when: muda só o título e salva depois que a atualização termina
- then:
  - a nota e o tempo novos ficam, sem cadeado

### Zerados

#### `UI-DONE-01`: nota da crítica no cartão
- given: três zeradas no ano atual: nota da crítica 93 da plataforma com nota pessoal 8; nota geral 82; sem nota da crítica
- when: abre Zerados
- then:
  - o primeiro cartão mostra "Crítica: 93" e "Nota: 8/10"
  - o segundo mostra "Crítica: 82 (geral)"
  - o terceiro não mostra "Crítica"
  - a média do topo continua só com as notas pessoais

### Telas

#### `UI-LAYOUT-01`: dois tamanhos e teclado
- given: jogo com nota geral, tempo do IGDB, os dois cadeados e duas fontes em falha
- when: abre o Detalhe, "Editar" e Zerados em 390×844 e em 1280×800
- then:
  - não há rolagem lateral nem conteúdo cortado
  - os cinco campos novos e os dois "Destravar" são alcançados e usados só pelo teclado, com foco visível

#### `UI-LOOK-01`: aparência
- given: Detalhe com nota e tempo, "Editar" e Zerados, em 390×844 e 1280×800
- when: cada tela é capturada
- then:
  - nota e tempo seguem o estilo das outras linhas do Detalhe
  - "nota geral" e "Fonte: IGDB" são legíveis e menos destacados que o valor
  - no cartão de Zerados, a nota da crítica e a pessoal não se confundem
- notes: visual: screenshot

## Manual

**How to verify:** o dono, no app local, com as chaves do IGDB em `.env.local`.

#### `MAN-REAL-01`: fontes de verdade
- given: o app local no ar
- when: atualiza um jogo conhecido
- then:
  - a nota e o tempo batem com as páginas abertas pelos links do Detalhe
- notes: subjective: human check
