# Contract: F02 Estrutura do app

## Prerequisites

**Runtime:** Windows com Docker rodando; Node 24 e npm 11; Chromium do Playwright. Pilha Supabase local `savepoint` e app subidos por `npm run env:start`, com as migrações da F02 aplicadas.
**Data:**
- `SEED_USER`: `dev@savepoint.local` / `savepoint-dev`, do seed (F01).
- `FRESH_ACCOUNT`: uma conta nova por teste e2e, sem linha em `account_preferences`, criada com e-mail na lista e senha pelo cliente admin de `tests/support/` e apagada no fim; entra pelo formulário local (`loginWithPassword`).
- `ACCOUNT_A`: uma conta da factory `createTestUser` (integração), com cliente `supabase-js` logado com a chave pública.
- `OWNER_EMAIL`: a conta Google do dono, autorizada na nuvem (F01).
**Files:** `docs/F02-estrutura-app/cloud-check.md` (roteiro de conferência na nuvem). Usado por: MAN-CLOUD-05, MAN-CLOUD-06, MAN-CLOUD-07, MAN-CLOUD-08.
**Configuration:**
- `APP_URL` = URL impressa pelo `env:start` (padrão `http://127.0.0.1:5173`), com `VITE_LOCAL_PASSWORD_LOGIN=true`.
- `PROD_PREVIEW_URL` = o build de produção (`npm run build`) servido por `npx vite preview` (porta livre), com o `.env.local` do `env:start` (mesmo Supabase local).
- `PREVIEW_URL` = deploy de preview da Vercel da branch `f02-estrutura-app`.
**External:** nenhuma fonte externa nos itens locais. Os itens MAN-CLOUD-* usam a Vercel, o Supabase da nuvem, um celular Android com Chrome e um iPhone com Safari.

## Gates

- **check**: `npm run check`. Typecheck, lint sem warnings, camadas, knip, unit, integração, e2e e build passam.
- **kit check**: `node .claude/check.mjs`. Gates, segredos, dependências e as regras R1–R6 (cada uma com testes que percebem quando o código quebra).

## Coverage

| Requirement | Source | Items |
|---|---|---|
| O app pode ser instalado no celular (Android e iPhone) com nome e ícone SavePoint. | PRD | CLI-PWA-01, CLI-PWA-02, MAN-CLOUD-05, MAN-CLOUD-06 |
| A navegação inferior mostra Backlog · Meus jogos · De olho · Zerados; a aba Painel não aparece enquanto a F11 não existir. O botão "+" abre Adicionar jogo. | PRD | UI-NAV-01, UI-NAV-02, UI-NAV-03 |
| Tema escuro por padrão; o degradê do fundo muda de tom ao trocar de aba; cada plataforma tem sua cor de destaque; títulos usam a fonte display. | PRD | UI-THEME-01, UI-THEME-02, UI-THEME-03, MAN-LOOK-01 |
| Cada lista vazia mostra uma orientação de como adicionar jogos. | PRD | UI-EMPTY-01 |
| Configurações mostra Minhas plataformas (padrão Switch, Switch 2, PS5, PC, 3DS), Som (desligado), Importar, Exportar e Sair. | PRD | UI-SETTINGS-02, SVC-PLAT-01 |
| Plataforma removida de Minhas plataformas deixa de aparecer na escolha de plataforma ao adicionar jogo; jogos já cadastrados nela continuam nas listas e estatísticas. | PRD | SVC-PLAT-02, UI-SETTINGS-03; — parte "jogos continuam" (motivo: a F02 não tem jogos; coberto pelos contratos da F03 e da F07) |
| Sem conexão, o app mostra uma mensagem clara de que precisa de internet. | PRD | UI-OFFLINE-01, UI-OFFLINE-02, E2E-PWA-01, MAN-CLOUD-07 |
| R4 padrão de plataformas e Som desligado | spec 3 | SVC-PLAT-01, SVC-PLAT-05, UI-SETTINGS-02 |
| R5 plataforma removida não é oferecida para novos jogos | spec 3 | SVC-PLAT-02, UI-SETTINGS-03 |
| R6 Minhas plataformas nunca vazia (app e banco) | spec 3 | SVC-PLAT-03, SVC-PLAT-04, UI-SETTINGS-05 |
| S1 barra com quatro abas na ordem, sem Painel, `aria-current` | spec 3 | UI-NAV-01 |
| S2 tocar na aba abre a rota com o título | spec 3 | UI-NAV-02 |
| S3 "+" abre Adicionar jogo provisório com Voltar | spec 3 | UI-NAV-03 |
| S4 engrenagem Configurações; telas secundárias sem barra e com Voltar | spec 3 | UI-NAV-04 |
| S5 rotas novas protegidas pela guarda | spec 3 | UI-NAV-05 |
| S6 rotas sob demanda; build sem aviso de chunk > 500 kB | spec 3 | CLI-BUILD-01 |
| S7 tema escuro; degradê por aba por tokens | spec 3 | UI-THEME-01 |
| S8 cor por plataforma, `PlatformDot` | spec 3 | UI-THEME-03 |
| S9 fonte display Chakra Petch nos títulos, servida pelo app | spec 3 | UI-THEME-02 |
| S10 textos das telas vazias | spec 3 | UI-EMPTY-01 |
| S11 cartões de Configurações na ordem, Importar/Exportar desabilitados | spec 3 | UI-SETTINGS-02 |
| S12 catálogo inteiro com interruptores e cor | spec 3 | UI-SETTINGS-02, UI-THEME-03 |
| S13 gravação imediata, persiste ao recarregar | spec 3 | UI-SETTINGS-03, UI-SETTINGS-04 |
| S14 Som grava e persiste | spec 3 | UI-SETTINGS-06 |
| S15 falha de gravação: mensagem e volta ao estado anterior | spec 3 | UI-SETTINGS-07 |
| S16 faixa sem internet em qualquer tela, some ao voltar | spec 3 | UI-OFFLINE-01, UI-OFFLINE-02 |
| S17 sem conexão não encerra a sessão; token vence offline e renova ao voltar; abrir offline mostra a casca | spec 3 | E2E-OFFLINE-01, E2E-PWA-01 |
| S18 manifesto e tags do `index.html` | spec 3 | CLI-PWA-01 |
| S19 service worker só da casca, sem cache de `/api`/Supabase, sem script inline | spec 3 | CLI-PWA-02, E2E-PWA-01 |
| S20 ícones gerados por `npm run pwa:icons` e versionados | spec 3 | CLI-PWA-03 |
| S21 instalação no Android e no iPhone | spec 3 | MAN-CLOUD-05, MAN-CLOUD-06 |
| S22 sem erro de CSP na preview (TD-F00-02) | spec 3 | MAN-CLOUD-08 |
| S23 roteiro com aviso da proteção das previews da Vercel | spec 3 | MAN-CLOUD-05, MAN-CLOUD-06 (o roteiro é seguido nesses itens); conteúdo: conferência humana |
| S24 componentes e tokens, pt-BR, 390×844 sem rolagem, "+" não cobre a barra, sem erro no console | spec 3 | UI-LAYOUT-02; aparência: MAN-LOOK-01 (subjetivo) |

## Service (domínio e banco)
**How to verify:** testes unitários das funções de `src/domain/platforms/` e `supabase-js` com a chave pública contra a pilha local (contas da factory), em `tests/integration/`.

### Minhas plataformas

#### `SVC-PLAT-01`: sem escolha salva, vale o padrão (R4)
- given: seleção guardada nula (conta que nunca escolheu)
- when: resolve Minhas plataformas
- then:
  - o resultado é exatamente `switch`, `switch2`, `ps5`, `pc`, `3ds`, nessa ordem
  - uma seleção guardada com as mesmas chaves em outra ordem resolve na ordem do catálogo

#### `SVC-PLAT-02`: plataforma removida não é oferecida para novos jogos (R5)
- given: seleção guardada `switch`, `ps5`, `pc`
- when: desliga `ps5` e pede a lista oferecida para novos jogos
- then:
  - a lista oferecida é `switch`, `pc`
  - uma seleção guardada com uma chave desconhecida (`'dreamcast'`) a ignora na lista oferecida

#### `SVC-PLAT-03`: desligar a última plataforma é recusado (R6)
- given: seleção com uma só plataforma (`pc`)
- when: desliga `pc`
- then:
  - o resultado é recusa com motivo `'last-platform'`
  - a seleção continua `pc`
  - com duas plataformas (`pc`, `ps5`), desligar `ps5` é aceito e resulta em `pc` (limite)

#### `SVC-PLAT-04`: o banco recusa lista vazia (R6)
- given: `ACCOUNT_A` logada
- when: grava em `account_preferences` (upsert da própria linha) `my_platforms = {}`
- then:
  - a gravação é recusada por violação da constraint de lista não vazia
  - gravar `my_platforms = null` e `my_platforms = {pc}` é aceito

#### `SVC-PLAT-05`: Som nasce desligado (R4)
- given: `ACCOUNT_A` logada, sem linha em `account_preferences`
- when: insere a própria linha sem informar `sound_enabled` nem `my_platforms`
- then:
  - a linha tem `sound_enabled = false` e `my_platforms` nulo

## UI
**How to verify:** Playwright (Chromium) no `APP_URL`, logado pelo formulário local; itens de componente podem ser provados também por teste de componente.

### Navegação
**Shared given:** `SEED_USER` logado, salvo quando indicado.

#### `UI-NAV-01`: barra inferior com quatro abas, sem Painel
- when: abre `/`
- then:
  - a navegação "Navegação principal" tem exatamente os links Backlog, Meus jogos, De olho, Zerados, nessa ordem
  - não existe link "Painel" na página, e `/painel` leva a `/`
  - o link Backlog tem `aria-current="page"`
  - o botão "Adicionar jogo" está visível

#### `UI-NAV-02`: trocar de aba abre a rota e o título
- when: toca em Meus jogos, depois De olho, depois Zerados, depois Backlog
- then:
  - as URLs são `/meus-jogos`, `/de-olho`, `/zerados`, `/`, e o `h1` é o nome da aba em cada uma
  - em cada uma, só o link da aba atual tem `aria-current="page"`

#### `UI-NAV-03`: "+" abre Adicionar jogo e Voltar retorna à aba de origem
- given: aba De olho aberta
- when: toca em "Adicionar jogo"
- then:
  - a URL é `/adicionar`, o `h1` é "Adicionar jogo" e aparece "Chega na próxima versão."
  - a barra inferior e o "+" não aparecem
  - tocar em "Voltar" leva a `/de-olho`

#### `UI-NAV-04`: engrenagem abre Configurações
- given: aba Zerados aberta
- when: toca no link "Configurações" do cabeçalho
- then:
  - a URL é `/configuracoes` e o `h1` é "Configurações"
  - a barra inferior e o "+" não aparecem
  - tocar em "Voltar" leva a `/zerados`

#### `UI-NAV-05`: rotas novas exigem sessão
- given: navegador sem sessão
- when: abre `/meus-jogos`, `/de-olho`, `/zerados` e `/adicionar`
- then:
  - em todas, a URL vai para `/entrar` com "Entrar com Google"
  - nenhuma requisição a `/rest/v1/` é feita

### Tema
**Shared given:** `SEED_USER` logado.

#### `UI-THEME-01`: tema escuro e degradê por aba
- when: abre cada uma das quatro abas e depois Configurações
- then:
  - o `color-scheme` da página é `dark`
  - o fundo da casca é um degradê (`background-image` com `linear-gradient` ou `radial-gradient`) em cada aba
  - os quatro valores de degradê das abas são diferentes entre si
  - o degradê de Configurações é diferente dos quatro das abas (neutro)

#### `UI-THEME-02`: títulos com a fonte display
- **Substituído em parte pela F17 (2026-12-15):** o `h1` das telas usa Jersey 10; a Chakra Petch fica nos demais títulos. Vale F17 UI-TITLE-01 e UI-TITLE-02.
- when: abre `/`
- then:
  - o `font-family` calculado do `h1` começa por "Chakra Petch"
  - `document.fonts.check('700 1em "Chakra Petch"')` é verdadeiro depois do carregamento
  - o `font-family` calculado do texto da tela vazia não começa por "Chakra Petch"
  - o arquivo da fonte é servido pela origem do app (nenhuma requisição de fonte para outro domínio)

#### `UI-THEME-03`: cada plataforma tem a sua cor
- **Substituído pela F17 (2026-12-15):** selo de fundo cheio com o nome, uma cor por plataforma. Vale F17 UI-PLAT-01 a UI-PLAT-08.
- when: abre `/configuracoes`
- then:
  - cada plataforma de Minhas plataformas mostra um marcador de cor
  - os marcadores de Switch, PS5, PC e 3DS têm quatro cores diferentes entre si
  - os marcadores de Switch e Switch 2 têm tons de vermelho (componente vermelho maior que verde e azul)
  - o marcador de PS5 é azul (azul dominante), o de PC é verde (verde dominante)
  - as demais plataformas usam a mesma cor neutra

### Telas vazias

#### `UI-EMPTY-01`: cada lista vazia orienta como adicionar
- given: `FRESH_ACCOUNT` logada
- when: abre Backlog, Meus jogos, De olho e Zerados
- then:
  - Backlog: "Nenhum jogo ainda." e "Toque em + e escolha Backlog para colocar um jogo na fila."
  - Meus jogos: "Nenhum jogo na sua biblioteca." e "Toque em + e escolha Meus jogos ou Assinatura para registrar um jogo que você tem."
  - De olho: "Nenhum jogo de olho." e "Toque em + e escolha De olho para acompanhar um lançamento."
  - Zerados: "Nenhum jogo zerado ainda." e "Quando você zerar um jogo, ele aparece aqui. Comece adicionando jogos com o +."

### Configurações
**Shared given:** `FRESH_ACCOUNT` logada, em `/configuracoes`.

#### `UI-SETTINGS-02`: Configurações com o padrão de uma conta nova (R4)
- when: a tela termina de carregar
- then:
  - os cartões aparecem nesta ordem: "Minhas plataformas", "Som", "Dados", "Conta", "Ambiente"
  - há dez interruptores de plataforma na ordem Switch, Switch 2, PS5, PS4, Xbox Series, Xbox One, PC, Steam Deck, 3DS, Celular; ligados exatamente Switch, Switch 2, PS5, PC e 3DS
  - o interruptor "Som" está desligado
  - "Importar" e "Exportar" aparecem desabilitados, cada um com "Em breve"
  - o botão "Sair" aparece

#### `UI-SETTINGS-03`: desligar uma plataforma grava e persiste (R5)
- when: desliga "PS5"
- then:
  - o interruptor "PS5" fica desligado
  - depois de recarregar a página, "PS5" continua desligado e os outros quatro do padrão continuam ligados
  - a linha de `account_preferences` da conta, lida por ela, tem `my_platforms` sem `ps5`

#### `UI-SETTINGS-04`: ligar uma plataforma fora do padrão grava e persiste
- when: liga "Steam Deck"
- then:
  - depois de recarregar, "Steam Deck" continua ligado junto com as cinco do padrão

#### `UI-SETTINGS-05`: a última plataforma não pode ser desligada (R6)
- given: só "PC" ligado (as outras desligadas antes pela tela)
- when: tenta desligar "PC"
- then:
  - aparece "Mantenha pelo menos uma plataforma."
  - "PC" continua ligado, também depois de recarregar

#### `UI-SETTINGS-06`: Som grava e persiste
- when: liga "Som"
- then:
  - depois de recarregar, "Som" continua ligado
  - a linha da conta tem `sound_enabled = true`

#### `UI-SETTINGS-07`: falha ao salvar mostra erro e desfaz
- given: as gravações em `/rest/v1/account_preferences` falham (requisição interceptada e abortada ou respondida com 500)
- when: desliga "PS5"
- then:
  - aparece "Não foi possível salvar. Tente de novo."
  - o interruptor "PS5" volta a ficar ligado

### Sem internet

#### `UI-OFFLINE-01`: faixa ao perder a conexão e some ao voltar
- given: `SEED_USER` logado na aba Backlog
- when: o navegador fica sem conexão (`context.setOffline(true)`), depois volta (`false`)
- then:
  - sem conexão, aparece o alerta "Sem conexão. O SavePoint precisa de internet para funcionar."
  - a tela Backlog continua visível e a URL não muda
  - com a conexão de volta, o alerta some

#### `UI-OFFLINE-02`: faixa também na tela de entrada
- given: navegador sem sessão, em `/entrar`
- when: o navegador fica sem conexão
- then:
  - aparece o alerta "Sem conexão. O SavePoint precisa de internet para funcionar."
  - "Entrar com Google" continua visível

### Layout

#### `UI-LAYOUT-02`: telas da F02 no celular
- given: viewport 390×844, `SEED_USER` logado
- when: abre as quatro abas, Adicionar jogo e Configurações
- then:
  - nenhuma tela tem rolagem horizontal
  - o botão "Adicionar jogo" não se sobrepõe a nenhum link da barra inferior (caixas sem interseção)
  - não aparece erro no console nem erro de página

## CLI (build)
**How to verify:** rodar o comando e inspecionar a saída e o `dist/`; o avaliador confere (pode haver teste automatizado equivalente).

#### `CLI-BUILD-01`: rotas sob demanda e bundle dividido
- when: `npm run build`
- then:
  - termina com código 0
  - a saída não traz o aviso de chunk maior que 500 kB
  - o `dist/assets/` tem chunks JS separados para as páginas (mais de um arquivo JS além do de entrada)

#### `CLI-PWA-01`: manifesto e tags de instalação
- when: `npm run build`
- then:
  - `dist/manifest.webmanifest` tem `name` e `short_name` "SavePoint", `lang` "pt-BR", `start_url` "/", `display` "standalone", `theme_color` e `background_color` iguais ao fundo do tema
  - os ícones do manifesto incluem 192×192 e 512×512 PNG e um 512×512 com `purpose` `maskable`, e os arquivos existem no `dist/`
  - `dist/index.html` tem `<link rel="manifest" ... crossorigin="use-credentials">`, `apple-touch-icon` 180×180 (arquivo existente), `meta name="theme-color"` e as metas de app do iOS

#### `CLI-PWA-02`: service worker só da casca, sem script inline
- when: `npm run build`
- then:
  - existe `dist/sw.js`, e a lista de pré-carregamento contém `index.html`, os JS/CSS do app e o arquivo da fonte
  - o service worker não tem regra de cache para `/api/` nem para o domínio do Supabase, e o fallback de navegação exclui `/api/`
  - `dist/index.html` não tem `<script>` inline (só scripts com `src` da própria origem)

#### `CLI-PWA-03`: ícones gerados pelo script
- when: `npm run pwa:icons`
- then:
  - termina com código 0 e gera os PNGs a partir do SVG do ícone
  - `git status` não mostra diferença nos PNGs versionados (os versionados são os gerados)

## E2E
**How to verify:** Playwright; E2E-OFFLINE-01 no `APP_URL` logado pelo formulário local; E2E-PWA-01 no `PROD_PREVIEW_URL` (avaliador).

#### `E2E-OFFLINE-01`: token vence sem internet e a sessão continua
- given: `SEED_USER` logado na aba Backlog; o navegador fica sem conexão
- when: o token de acesso vence enquanto continua sem conexão (relógio adiantado ou expiração da sessão guardada adulterada), e depois a conexão volta
- then:
  - durante a falta de conexão, não aparece "Sua sessão expirou. Entre de novo.", a URL não vai para `/entrar` e a sessão guardada continua no armazenamento
  - com a conexão de volta, a sessão é renovada (o token de acesso guardado muda e não está vencido)
  - a tela Backlog continua aberta, sem passar pela tela de entrada

#### `E2E-PWA-01`: build de produção com service worker abre sem conexão
- given: `PROD_PREVIEW_URL` aberto com `SEED_USER` logado, e o service worker ativo controlando a página
- when: o navegador fica sem conexão e a página é recarregada
- then:
  - a casca do app aparece (barra inferior e título da aba), servida pelo service worker
  - aparece o alerta "Sem conexão. O SavePoint precisa de internet para funcionar."
  - a URL não vai para `/entrar` e não aparece "Sua sessão expirou. Entre de novo."
- notes: só avaliador (build de produção servido por `npx vite preview`).

## Manual (nuvem e aparência)
**How to verify:** o usuário segue `docs/F02-estrutura-app/cloud-check.md` no `PREVIEW_URL`, durante a conferência humana.

#### `MAN-CLOUD-05`: instalar no Android
- given: `PREVIEW_URL` aberto no Chrome do Android, logado com `OWNER_EMAIL` (com o contorno da proteção da preview do roteiro, se necessário)
- when: instala o app (menu "Instalar app" ou "Adicionar à tela inicial")
- then:
  - o ícone na tela inicial é o do SavePoint, com o nome "SavePoint"
  - abrir pelo ícone mostra o app em tela cheia (sem barra do navegador) na aba Backlog

#### `MAN-CLOUD-06`: instalar no iPhone
- given: `PREVIEW_URL` aberto no Safari do iPhone, logado com `OWNER_EMAIL`
- when: "Compartilhar" → "Adicionar à Tela de Início"
- then:
  - o ícone é o do SavePoint, com o nome "SavePoint"
  - abrir pelo ícone mostra o app em tela cheia na aba Backlog

#### `MAN-CLOUD-07`: sem internet no celular
- given: app instalado e aberto no celular
- when: liga o modo avião
- then:
  - aparece "Sem conexão. O SavePoint precisa de internet para funcionar."
  - desligar o modo avião faz a mensagem sumir, sem pedir login

#### `MAN-CLOUD-08`: sem erro de CSP na preview
- given: `PREVIEW_URL` aberto num navegador de computador, logado
- when: navega pelas quatro abas e Configurações com o console aberto
- then:
  - nenhum erro de CSP (service worker, manifesto, fonte, ícones)
  - o service worker aparece registrado e ativo (DevTools > Application)

#### `MAN-LOOK-01`: aparência de menu de console
- given: app aberto no celular
- when: percorre as quatro abas, Adicionar jogo e Configurações
- then:
  - o tema escuro, o degradê de cada aba, as cores das plataformas e a fonte dos títulos agradam
  - o "+" e a barra inferior são confortáveis de tocar
- notes: subjetivo: conferência humana.
