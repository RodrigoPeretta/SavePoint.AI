# Contract: F17 Layout para computador e novo visual

## Prerequisites

**Runtime:** Windows com Docker rodando; Node 24 e npm 11; Chromium do Playwright. Pilha Supabase local e app no ar por `npm run env:start`, com o seed desta branch.

**Data:**
- `FRESH_ACCOUNT`: conta nova por teste, sem jogos, sem nome nem foto na sessão, com Minhas plataformas no padrão (R4). Entra pelo formulário local e é apagada no fim.
- `GOOGLE_LIKE_ACCOUNT`: conta nova cuja sessão traz `user_metadata` `{ "full_name": "Rodrigo Teste", "avatar_url": "https://photos.example.test/me.png" }`.
- `LONG_NAME_ACCOUNT`: como a anterior, com `full_name` de 80 caracteres sem espaços.
- `GAME_FULL`: jogo da conta no Switch 2, `COMPRADO`, `JOGANDO`, com capa em `https://images.igdb.com/`, título de 120 caracteres, uma zerada com nota e comentário e duas entradas no histórico.
- `GAME_PLAIN`: jogo da conta no 3DS, sem capa, fora do backlog.
- `GAME_UNKNOWN`: jogo da conta gravado direto no banco com a plataforma `dreamcast`, que não está no catálogo (o banco aceita; só o app confere).
- `SEED_USER`: usuário do seed, com nome "Dev SavePoint" e sem foto.

**Files:**
- `tests/fixtures/covers/white.png`, `black.png`, `red.png`: capas de 264×352 de uma cor só (branco, preto, vermelho puro). Usado por: UI-HERO-01, UI-HERO-02, UI-HERO-04.
- `tests/fixtures/games-search/zelda.json` (F03): resultados com Switch, PS5 e PC. Usado por: UI-PLAT-02, UI-DESK-01, E2E-KEYS-01, UI-FIT-01.

**Configuration:**
- `APP_URL`: URL impressa pelo `env:start`, com `VITE_LOCAL_PASSWORD_LOGIN=true`.
- `PHONE` = 390×844; `DESKTOP` = 1280×800.

**External:** nos e2e, `/api/games-search`, `https://images.igdb.com/**` e `https://photos.example.test/**` são respondidos por rotas do Playwright; nenhuma rede externa.

## Gates

- **check**: `npm run check`. Typecheck, lint sem avisos, camadas, knip, unit, integração, e2e e build passam, incluindo os testes da F01 à F04.
- **kit check**: `node .claude/check.mjs`. Gates, segredos, dependências e as regras de negócio, que esta feature não altera.

## Coverage

| Requirement | Source | Items |
|---|---|---|
| Toda tela nova ou alterada funciona em 390×844 e em 1280×800, sem rolagem lateral e sem conteúdo cortado, conferida nos dois tamanhos. | PRD (todas as telas) | UI-FIT-01, UI-FIT-02 |
| No computador, toda ação da tela pode ser feita por teclado, com foco visível. | PRD (todas as telas) | E2E-KEYS-01, E2E-KEYS-02, UI-KEYS-01, UI-KEYS-02 |
| Em 1280×800, as telas com a conta logada mostram a navegação lateral com as abas, Adicionar jogo, Configurações e o nome e a foto da conta Google; a navegação inferior e o "+" não aparecem. | PRD | UI-SIDE-01, UI-SIDE-02, UI-ACCT-01 |
| Conta sem foto, ou cuja foto não carrega, mostra a inicial do nome. | PRD | UI-ACCT-02, UI-ACCT-03 |
| Em 390×844, a navegação inferior e o "+" aparecem nas mesmas telas de antes; a navegação lateral não aparece. | PRD | UI-PHONE-01, UI-PHONE-02 |
| Entrada, listas vazias, Adicionar jogo, Detalhe, Configurações e o aviso de sem conexão funcionam nos dois tamanhos, sem rolagem lateral e sem conteúdo cortado; em 1280×800 o conteúdo aproveita a largura. | PRD | UI-FIT-01, UI-FIT-02, UI-DESK-01, UI-DESK-02, UI-DESK-03, UI-OFF-01 |
| O degradê tem um tom por aba e se dissolve no fundo, sem linha de corte visível, nos dois tamanhos. | PRD | UI-GRAD-01, UI-GRAD-02, MAN-LOOK-01 |
| A entrada mostra o logotipo completo (cartão de memória com cristal e o nome em letra pixelada); o ícone do app instalado, a aba do navegador, o cabeçalho e a navegação lateral mostram o simplificado. O disquete não aparece em lugar nenhum. | PRD | UI-LOGO-01, UI-LOGO-02, API-ICON-01, MAN-LOGO-01, MAN-CLOUD-01 |
| Em 16 px, dá para reconhecer o contorno do cartão e o cristal no logotipo simplificado. | PRD | MAN-LOGO-02 |
| O cristal do logotipo é o da imagem de referência (conferência do dono). | PRD | MAN-LOGO-01 |
| As abas e Configurações têm ícone; Zerei aparece em verde, e Abandonei, Sair e Excluir jogo em vermelho. | PRD | UI-ICON-01, UI-BTN-01, UI-BTN-02 |
| Em 1024 px de largura aparece o layout de computador; em 1023 px, o de celular. | PRD | UI-BREAK-01, UI-BREAK-02 |
| Em 390×844, o topo do Detalhe de um jogo com capa mostra a capa ampliada e desfocada, sem linha de corte com o fundo, e o texto é legível com capa clara e com capa escura; sem capa, ou com a capa que não carrega, mostra o degradê da aba de origem. | PRD | UI-HERO-01, UI-HERO-02, UI-HERO-03, UI-HERO-04 |
| Toda plataforma do catálogo aparece num selo de fundo cheio, com o nome completo em branco e uma cor que nenhuma outra usa, sem logotipo nem sigla. | PRD | UI-PLAT-01, UI-PLAT-02, UI-PLAT-03, UI-PLAT-04 |
| Os títulos das telas e o nome "SavePoint" ao lado do logotipo aparecem em letra pixelada, com os acentos corretos. | PRD | UI-TITLE-01, UI-TITLE-02 |
| A licença do conjunto de ícones está conferida e registrada. | PRD | API-LIC-01; a conferência está em layout-visual/TD-01 e TD-03 |
| O nome da plataforma está sempre escrito; a cor nunca é a única forma de reconhecê-la. | PRD | UI-PLAT-02, UI-PLAT-03, UI-PLAT-04 |
| Em 1280×800, dá para entrar, navegar, adicionar um jogo, editar e mudar o status no Detalhe e alterar as Configurações só com o teclado, sempre com o foco visível. | PRD | E2E-KEYS-01, E2E-KEYS-02 |
| A orientação de cada lista vazia cita o botão que existe naquele tamanho de tela. | PRD | UI-EMPTY-01, UI-EMPTY-02 |
| Os demais critérios da F01 à F04 continuam valendo sem mudança de comportamento. | PRD | gate `check` (testes da F01 à F04); UI-SIDE-03 |
| S1 corte por largura, sem perder o digitado | spec 3 | UI-BREAK-01, UI-BREAK-02 |
| S2 lateral em toda tela logada, ordem dos itens | spec 3 | UI-SIDE-01, UI-SIDE-02 |
| S3 item atual e aba de origem | spec 3 | UI-SIDE-01, UI-SIDE-02 |
| S4 origem guardada e Voltar | spec 3 | UI-SIDE-03 |
| S5 celular como hoje, com o logotipo no cabeçalho | spec 3 | UI-PHONE-01, UI-PHONE-02 |
| S6 ícones decorativos | spec 3 | UI-ICON-01 |
| S7 lateral parada e janela baixa | spec 3 | UI-SIDE-04, UI-SIDE-05 |
| S8 aviso de sem conexão | spec 3 | UI-OFF-01 |
| S9 nome da conta | spec 3 | UI-ACCT-01, UI-ACCT-02, UI-ACCT-04, SVC-ACCT-01 |
| S10 foto e inicial | spec 3 | UI-ACCT-01, UI-ACCT-03, SVC-ACCT-02 |
| S11 dados inesperados | spec 3 | SVC-ACCT-03 |
| S12 logotipo completo | spec 3 | UI-LOGO-01, MAN-LOGO-01 |
| S13 logotipo simplificado e PWA | spec 3 | UI-LOGO-02, API-ICON-01, MAN-CLOUD-01 |
| S14 selo de fundo cheio | spec 3 | UI-PLAT-01, UI-PLAT-04 |
| S15 nome sempre escrito, sem forma curta | spec 3 | UI-PLAT-02, UI-PLAT-04 |
| S16 onde o selo aparece | spec 3 | UI-PLAT-01, UI-PLAT-02, UI-PLAT-03, UI-PLAT-05, UI-PLAT-06 |
| S17 plataforma fora do catálogo | spec 3 | UI-PLAT-08 |
| S18 licença publicada | spec 3 | API-LIC-01 |
| S19 degradê | spec 3 | UI-GRAD-01, UI-GRAD-02 |
| S20 capa desfocada e contraste | spec 3 | UI-HERO-01, UI-HERO-02 |
| S21 sem capa, carregando, falha, não encontrado | spec 3 | UI-HERO-03, UI-HERO-04, UI-HERO-05 |
| S22 cor dos botões | spec 3 | UI-BTN-01, UI-BTN-02 |
| S23 contraste | spec 3 | UI-PLAT-07, UI-BTN-01, UI-BTN-02 |
| S24 largura e colunas | spec 3 | UI-DESK-01, UI-DESK-02, UI-DESK-03 |
| S25 ordem de leitura e Tab | spec 3 | UI-KEYS-02 |
| S26 textos das listas vazias | spec 3 | UI-EMPTY-01, UI-EMPTY-02 |
| S27 teclado e Pular para o conteúdo | spec 3 | UI-KEYS-01, UI-KEYS-02, E2E-KEYS-01, E2E-KEYS-02 |
| S28 sem rolagem lateral, corte ou erro no console | spec 3 | UI-FIT-01, UI-FIT-02 |
| S30 letra pixelada nos títulos | spec 3 | UI-TITLE-01, UI-TITLE-02 |
| S29 tokens, pt-BR, nada mais muda | spec 3 | gate `check` (lint de cor crua, testes da F01 à F04); aparência: MAN-LOOK-01 |
| Seed com nome e sem foto (spec 4) | spec 4 | UI-ACCT-02 |

## Service (leitura da conta)

**How to verify:** testes unitários de `readAccount` em `src/data/`.

### Conta da sessão

#### `SVC-ACCT-01`: origem do nome
- given: usuários de sessão com combinações de `full_name`, `name` e e-mail `ana.souza@exemplo.com`
- when: a conta é lida
- then:
  - com `full_name`, o nome é ele
  - sem `full_name` (ausente, vazio ou só espaços) e com `name`, o nome é `name`
  - sem os dois, o nome é `ana.souza`

#### `SVC-ACCT-02`: origem da foto
- given: usuários com `avatar_url`, só `picture`, nenhum dos dois, e links `http:`, `javascript:` e `data:`
- when: a conta é lida
- then:
  - vale `avatar_url`; sem ele, `picture`
  - sem os dois, a foto é nula
  - link que não é `https:` resulta em foto nula

#### `SVC-ACCT-03`: dados inesperados
- given: `user_metadata` ausente, nulo, ou com número no lugar do nome e da foto
- when: a conta é lida
- then:
  - nenhum erro é lançado
  - o nome vem do e-mail e a foto é nula

## HTTP API (arquivos publicados)

**How to verify:** requisições a `APP_URL`; tamanhos lidos do PNG.

### Licença e ícones

#### `API-LIC-01`: licença dos desenhos
- given: o app no ar
- when: `GET /licenses/bootstrap-icons.txt`
- then:
  - responde 200 com texto
  - contém "The Bootstrap Authors" e o texto da licença MIT
  - não cita símbolos de plataforma, que o app não usa mais

#### `API-ICON-01`: ícones da PWA
- given: o build de produção
- when: os ícones citados no manifesto e no `index.html` são lidos
- then:
  - todos existem, com o tamanho declarado
  - `icon.svg` é o logotipo simplificado desta pasta
  - os PNGs mostram o logotipo simplificado, e o mascarável e o da Apple têm fundo opaco

## UI

**How to verify:** Playwright em `APP_URL`, nos tamanhos `PHONE` e `DESKTOP`; componentes isolados por Testing Library quando o item diz "componente". "Aparece" inclui a árvore de acessibilidade.

### Navegação lateral
**Shared given:** `FRESH_ACCOUNT` logada, `DESKTOP`.

#### `UI-SIDE-01`: lateral nas abas
- given: a conta na aba Backlog
- when: passa pelas quatro abas pela lateral
- then:
  - "Navegação lateral" mostra, nesta ordem, Adicionar jogo, Backlog, Meus jogos, De olho, Zerados e Configurações, sem Painel
  - cada aba abre a sua rota e o seu título
  - só a aba aberta tem `aria-current="page"`
  - navegação inferior, "+" e engrenagem do cabeçalho não aparecem

#### `UI-SIDE-02`: lateral nas telas secundárias
- given: `GAME_PLAIN` aberto a partir de Zerados, com a origem guardada
- when: o Detalhe abre e, depois, Configurações e Adicionar jogo
- then:
  - a lateral aparece nas três telas
  - no Detalhe, Zerados tem `aria-current="true"`; aberto direto pela URL, é Backlog
  - em Configurações e em Adicionar jogo, o item delas tem `aria-current="page"`

#### `UI-SIDE-03`: Voltar leva à aba de origem
- given: a conta na aba De olho
- when: abre Adicionar jogo pela lateral, depois Configurações pela lateral, e clica em Voltar
- then:
  - volta para `/de-olho`

#### `UI-SIDE-04`: lateral parada
- given: o Detalhe de `GAME_FULL`, com conteúdo maior que a janela
- when: rola a página até o fim
- then:
  - a lateral continua inteira no mesmo lugar

#### `UI-SIDE-05`: janela baixa
- given: janela de 1280×360
- when: o foco chega a Configurações por Tab
- then:
  - o item fica visível dentro da janela

### Conta

#### `UI-ACCT-01`: nome e foto
- given: `GOOGLE_LIKE_ACCOUNT` logada, `DESKTOP`, e a foto respondendo 200
- when: o Backlog abre
- then:
  - a lateral mostra "Rodrigo Teste" e a foto
  - a requisição da foto não leva o cabeçalho `Referer`

#### `UI-ACCT-02`: sem foto
- given: `SEED_USER` logado, `DESKTOP`
- when: o Backlog abre
- then:
  - a lateral mostra "Dev SavePoint" e a inicial "D"

#### `UI-ACCT-03`: foto que não carrega
- given: `GOOGLE_LIKE_ACCOUNT` logada, `DESKTOP`, e a foto respondendo 403
- when: o Backlog abre
- then:
  - aparece a inicial "R", sem imagem quebrada

#### `UI-ACCT-04`: nome longo
- given: `LONG_NAME_ACCOUNT` logada, `DESKTOP`
- when: o Backlog abre
- then:
  - o nome é cortado com reticências, sem alargar a lateral
  - o nome completo está no `title`

### Celular
**Shared given:** `FRESH_ACCOUNT` logada, `PHONE`.

#### `UI-PHONE-01`: abas
- given: a conta no Backlog
- when: passa pelas quatro abas
- then:
  - navegação inferior, "+" e engrenagem aparecem em todas
  - a lateral e "Pular para o conteúdo" não aparecem
  - o cabeçalho mostra o logotipo simplificado e "SavePoint" acima do título da aba

#### `UI-PHONE-02`: telas secundárias
- given: `GAME_PLAIN` cadastrado
- when: abre Adicionar jogo, Configurações e o Detalhe
- then:
  - navegação inferior, "+" e lateral não aparecem
  - "Voltar" aparece e leva à aba de origem

### Corte de largura
**Shared given:** `FRESH_ACCOUNT` logada.

#### `UI-BREAK-01`: 1023 e 1024 px
- given: o Backlog com janela de 1023×800
- when: a largura passa para 1024
- then:
  - em 1023, aparecem a navegação inferior e o "+", e a lateral não
  - em 1024, aparece a lateral, e os outros dois não

#### `UI-BREAK-02`: o que foi digitado fica
- given: "Cadastrar sem IGDB" aberto em `DESKTOP`, com o título "Jogo teste" digitado
- when: a janela passa para `PHONE` e volta
- then:
  - o título continua "Jogo teste" nos dois momentos

### Logotipo

#### `UI-LOGO-01`: entrada
- given: ninguém logado, em `PHONE` e em `DESKTOP`
- when: a entrada abre
- then:
  - o título da página é a imagem do logotipo completo, com nome acessível "SavePoint"
  - a imagem carrega, inteira dentro da janela

#### `UI-LOGO-02`: simplificado
- given: `FRESH_ACCOUNT` logada
- when: o Backlog abre em `PHONE` e em `DESKTOP`
- then:
  - o logotipo simplificado aparece ao lado de "SavePoint", no cabeçalho e na lateral, respectivamente
  - o ícone da aba do navegador aponta para o mesmo desenho

### Títulos

#### `UI-TITLE-01`: letra pixelada
- given: `FRESH_ACCOUNT` logada, em `PHONE` e em `DESKTOP`
- when: abre as quatro abas, Adicionar jogo e Configurações
- then:
  - o título de cada tela e o "SavePoint" do cabeçalho ou da lateral usam a Jersey 10, carregada do próprio app
  - "Configurações" mostra "ç" e "õ" na mesma fonte
  - a fonte não é engrossada pelo navegador (peso normal)

#### `UI-TITLE-02`: o que continua na fonte display
- given: `GAME_FULL` no Detalhe e uma lista vazia
- when: cada tela abre
- then:
  - o nome do jogo, os títulos dos cartões e o da lista vazia continuam em Chakra Petch

### Ícones e botões

#### `UI-ICON-01`: ícones das abas
- given: `FRESH_ACCOUNT` logada, em `PHONE` e em `DESKTOP`
- when: o Backlog abre
- then:
  - cada aba, e Configurações na lateral, tem um ícone visível
  - o nome acessível de cada link é só o texto (ex.: "Meus jogos")

#### `UI-BTN-01`: Zerei e Abandonei
- given: `GAME_FULL` (Jogando) no Detalhe
- when: os botões de status são lidos
- then:
  - Zerei é verde e Abandonei é vermelho; Tirar do backlog é neutro
  - o texto de cada um tem contraste de pelo menos 4,5:1

#### `UI-BTN-02`: Sair e Excluir jogo
- given: Configurações e o Detalhe de `GAME_PLAIN`
- when: os botões são lidos, e "Excluir jogo" abre a confirmação
- then:
  - Sair, Excluir jogo e o botão que confirma a exclusão são vermelhos
  - o texto de cada um tem contraste de pelo menos 4,5:1

### Plataformas

#### `UI-PLAT-01`: selo no Detalhe
- given: `GAME_FULL` (Switch 2)
- when: o Detalhe abre
- then:
  - o selo tem o fundo cheio na cor da plataforma e o texto "Switch 2" em branco, sem símbolo
  - o leitor de tela recebe "Switch 2" uma vez só

#### `UI-PLAT-02`: selos nos resultados
- given: Adicionar jogo com a busca respondendo a fixture, que traz um jogo de Switch e PS5; e um resultado com as dez plataformas, em `PHONE` e em `DESKTOP`
- when: os resultados aparecem
- then:
  - há um selo por plataforma, na ordem do catálogo, com o nome completo, sem símbolo nem sigla
  - o nome acessível do resultado contém "Switch" e "PS5"
  - com as dez plataformas, os selos quebram linha dentro do cartão, sem corte nem rolagem lateral

#### `UI-PLAT-03`: Configurações e filtros
- given: `FRESH_ACCOUNT` em Configurações e em Adicionar jogo
- when: Minhas plataformas e os chips de filtro são lidos
- then:
  - cada uma das dez plataformas aparece em Minhas plataformas como selo, com o nome, ao lado da chave
  - cada chip de plataforma tem o fundo cheio na cor dela e o nome, sem símbolo
  - o nome acessível de chaves e chips é só o nome da plataforma

#### `UI-PLAT-04`: as dez plataformas (componente e tela)
- given: o selo de cada plataforma do catálogo
- when: é mostrado
- then:
  - cada um mostra só o nome completo, uma vez, sem símbolo
  - as dez cores de fundo são diferentes entre si e são as de layout-visual/TD-03

#### `UI-PLAT-05`: chip escolhido
- given: os chips de filtro em Adicionar jogo, com "Todas" escolhido
- when: "PS5" é escolhido
- then:
  - "PS5" ganha um contorno claro que os outros chips não têm, e "Todas" o perde
  - o estado escolhido também é anunciado pelo leitor de tela
  - com o foco do teclado no chip, o indicador de foco aparece além do contorno

#### `UI-PLAT-06`: campos de seleção
- given: o formulário de um jogo
- when: o campo Plataforma é lido
- then:
  - as opções têm só o nome da plataforma

#### `UI-PLAT-07`: contraste
- given: os selos em Configurações, no Detalhe e nos resultados, e os chips de filtro escolhidos ou não
- when: as cores são medidas
- then:
  - o texto tem pelo menos 4,5:1 com o fundo do selo ou do chip

#### `UI-PLAT-08`: plataforma fora do catálogo
- given: `GAME_UNKNOWN` aberto no Detalhe
- when: a tela carrega
- then:
  - a plataforma aparece como o texto "dreamcast", sem selo colorido
  - não há erro no console

### Degradê
**Shared given:** `FRESH_ACCOUNT` logada.

#### `UI-GRAD-01`: um tom por aba
- given: `PHONE` e depois `DESKTOP`
- when: passa pelas quatro abas e por Configurações
- then:
  - cada aba tem um tom próprio no topo do conteúdo, diferente das outras
  - Configurações usa o neutro

#### `UI-GRAD-02`: sem linha de corte
- given: cada aba em `PHONE` e em `DESKTOP`
- when: a coluna de pixels numa faixa sem conteúdo é lida do topo à base da área de conteúdo
- then:
  - a diferença entre pixels vizinhos é de no máximo 4 por canal (de 0 a 255)
  - a base é a cor de fundo do tema

### Topo do Detalhe no celular
**Shared given:** `PHONE`, jogo da conta aberto no Detalhe.

#### `UI-HERO-01`: capa desfocada
- given: `GAME_FULL` com a capa respondida por `red.png`
- when: o Detalhe abre
- then:
  - o fundo do topo fica avermelhado, e a cor some até a cor de fundo do tema
  - fora do conteúdo, a diferença entre pixels vizinhos na vertical é de no máximo 6 por canal
  - a imagem de fundo não é anunciada pelo leitor de tela; a capa do jogo continua anunciada
  - em `DESKTOP`, esse fundo não aparece

#### `UI-HERO-02`: texto legível
- given: `GAME_FULL` com a capa respondida por `white.png` e depois por `black.png`
- when: o Detalhe abre
- then:
  - "Voltar", o título e os textos sobre a capa desfocada têm contraste de pelo menos 4,5:1 nos dois casos

#### `UI-HERO-03`: sem capa
- given: `GAME_PLAIN` aberto com origem em Zerados, e depois direto pela URL
- when: o Detalhe abre
- then:
  - com origem, o topo tem o degradê de Zerados
  - sem origem, o do Backlog

#### `UI-HERO-04`: capa que demora e capa que falha
- given: `GAME_FULL` com origem em De olho e a capa presa, sem resposta
- when: a capa responde 404 (e, em outra execução, `red.png`)
- then:
  - enquanto espera, o topo tem o degradê de De olho
  - com 404, o degradê fica e o cartão mostra a inicial do título, sem imagem quebrada
  - com `red.png`, o fundo passa a ser a capa

#### `UI-HERO-05`: jogo não encontrado
- given: uma URL de jogo que não existe
- when: o Detalhe abre
- then:
  - aparece "Jogo não encontrado." sobre o degradê do Backlog

### Telas no computador
**Shared given:** conta logada, `DESKTOP`.

#### `UI-DESK-01`: Adicionar jogo
- given: a busca respondendo três resultados
- when: os resultados aparecem
- then:
  - eles ocupam duas ou mais colunas
  - a área de conteúdo tem pelo menos 880 px de largura

#### `UI-DESK-02`: Detalhe
- given: `GAME_FULL`
- when: o Detalhe abre
- then:
  - o cartão do jogo e o Status ficam à esquerda; Zeradas, histórico e links, à direita
  - as duas colunas começam na mesma altura
  - em `PHONE`, tudo fica em uma coluna

#### `UI-DESK-03`: Configurações e entrada
- given: Configurações e, sem login, a entrada
- when: cada uma abre
- then:
  - Minhas plataformas ocupa duas ou mais colunas
  - a entrada fica centralizada na horizontal, sem lateral

### Listas vazias
**Shared given:** `FRESH_ACCOUNT` logada.

#### `UI-EMPTY-01`: computador
- given: `DESKTOP`
- when: cada aba abre
- then:
  - aparece o texto de S26 da aba, que cita "Adicionar jogo"
  - o texto do celular não aparece

#### `UI-EMPTY-02`: celular
- given: `PHONE`
- when: cada aba abre
- then:
  - aparece o texto de antes da F17, que cita o "+"
  - o texto do computador não aparece

### Sem conexão

#### `UI-OFF-01`: aviso nos dois tamanhos
- given: `FRESH_ACCOUNT` logada no Backlog, em `PHONE` e em `DESKTOP`
- when: a conexão cai
- then:
  - o aviso "Sem conexão. O SavePoint precisa de internet para funcionar." aparece no topo
  - ele não cobre o título da tela nem, em `DESKTOP`, algum item da lateral
  - em `DESKTOP`, Configurações continua alcançável
  - quando a conexão volta, o aviso some

### Teclado
**Shared given:** `FRESH_ACCOUNT` logada, `DESKTOP`.

#### `UI-KEYS-01`: Pular para o conteúdo
- given: o Backlog recém-aberto
- when: aperta Tab uma vez e Enter
- then:
  - depois do Tab, "Pular para o conteúdo" está visível e com foco
  - depois do Enter, o próximo Tab vai para o primeiro controle do conteúdo, não para a lateral

#### `UI-KEYS-02`: foco em toda tela
- given: cada tela logada, com `GAME_FULL` no Detalhe
- when: percorre a tela inteira por Tab
- then:
  - todo controle habilitado recebe foco, sem armadilha
  - cada foco tem indicador visível e fica inteiro dentro da janela, sem nada por cima
  - a ordem vai da lateral ao conteúdo e, no Detalhe, da coluna esquerda à direita

### Encaixe

#### `UI-FIT-01`: todas as telas, dois tamanhos
- given: entrada, quatro abas, Adicionar jogo (busca com resultados, formulário, cadastro sem IGDB), Detalhe de `GAME_FULL` e de `GAME_PLAIN` (leitura e Editar) e Configurações
- when: cada uma abre em `PHONE` e em `DESKTOP`
- then:
  - não há rolagem lateral
  - nenhum texto ou controle fica cortado ou fora da janela na horizontal
  - não há erro no console

#### `UI-FIT-02`: diálogos
- given: o Detalhe de `GAME_FULL`
- when: abre Mudar posse, Zerei, Abandonei e Excluir em `PHONE` e em `DESKTOP`
- then:
  - cada diálogo cabe na janela, com rolagem própria se precisar
  - nenhum item da lateral fica por cima dele

## E2E (só com o teclado)

**How to verify:** Playwright em `DESKTOP`, sem nenhum clique: só Tab, Shift+Tab, setas, Espaço, Enter, Esc e digitação. A cada passo, o elemento com foco tem indicador visível.

### Fluxos por teclado

#### `E2E-KEYS-01`: do login ao status
- given: `FRESH_ACCOUNT` sem login e a busca respondendo a fixture
- when: entra, abre Adicionar jogo pela lateral, busca, escolhe um resultado, salva no Backlog, edita o título e marca Zerei
- then:
  - cada etapa é concluída sem o mouse
  - o Detalhe mostra o título novo e "Zerado"
  - ao fechar cada diálogo, o foco volta ao conteúdo da tela

#### `E2E-KEYS-02`: Configurações
- given: `FRESH_ACCOUNT` logada no Backlog
- when: abre Configurações pela lateral, liga PS4, liga Som e sai
- then:
  - PS4 e Som ficam ligados e gravados
  - Sair leva à tela de entrada

## Manual

**How to verify:** pelo dono, na conferência final; capturas do avaliador servem de apoio.

#### `MAN-LOGO-01`: fidelidade do logotipo
- given: a entrada em `PHONE` e em `DESKTOP`
- when: o dono compara com `docs/design/logo.png`
- then:
  - cartão, cristal, cores, brilho e letra pixelada correspondem à imagem
  - o disquete não aparece em nenhuma tela
- notes: subjective: human check

#### `MAN-LOGO-02`: 16 px
- given: a aba do navegador com o app aberto
- when: o dono olha o ícone
- then:
  - dá para reconhecer o contorno do cartão e o cristal
- notes: subjective: human check

#### `MAN-LOOK-01`: visual geral
- given: as telas nos dois tamanhos e as imagens `celular.png` e `computador.png`
- when: o dono compara
- then:
  - o visual corresponde às imagens, fora o que a spec exclui
  - nenhuma linha de corte é visível no degradê nem na capa desfocada
- notes: subjective: human check

#### `MAN-CLOUD-01`: conta Google e app instalado
- given: a prévia publicada na Vercel e a conta Google do dono
- when: o dono entra e instala o app no celular e no computador
- then:
  - a lateral mostra o nome e a foto da conta Google
  - o app instalado tem o ícone novo
- notes: human check; um app já instalado pode precisar ser reinstalado para trocar o ícone
