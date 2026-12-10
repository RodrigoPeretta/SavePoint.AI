# Spec: F02 Estrutura do app

_PRD: docs/PRD.md#f02. Decisões: architecture/TD-03, TD-06, TD-07, TD-15; project-base/TD-09; login-acesso/TD-01, TD-02; estrutura-app/TD-01, TD-02. Depende de: F01._

## 1. Visão geral

A F02 troca as telas provisórias da F01 pela casca definitiva do app. São elas:
- a navegação inferior com quatro abas, o botão "+" e o acesso a Configurações;
- o tema: degradê por aba, cor por plataforma e a fonte display Chakra Petch;
- as telas vazias com orientação;
- Configurações completas, com Minhas plataformas e Som guardados na conta;
- a mensagem de "sem internet";
- a PWA instalável (manifesto, ícones e um service worker só da casca).

Ela também paga duas dívidas:
- **TD-F01-01:** as rotas passam a ser carregadas sob demanda, para reduzir o bundle.
- **TD-F00-02:** a CSP é conferida de novo, agora com o service worker, o manifesto e a fonte.

Minhas plataformas segue estrutura-app/TD-01. O catálogo fixo fica no domínio e a conta guarda só a seleção, em `account_preferences.my_platforms`, onde nulo quer dizer que vale o padrão. O hook `useMyPlatforms()` é o que a F03 e os filtros vão usar.

Componentes tocados:
- App PWA: telas, componentes de `src/ui`, dados e domínio. O domínio recebe a primeira regra, as plataformas.
- Postgres: duas colunas novas em `account_preferences`.
- Build: vite-plugin-pwa, ícones e fonte.
- `vercel.json`: a CSP, se precisar.

## 2. Escopo

**Incluído:**
- Rotas `/` (Backlog), `/meus-jogos`, `/de-olho`, `/zerados`, `/configuracoes` e `/adicionar`, todas protegidas e carregadas sob demanda.
- Casca das abas: cabeçalho com o título e o link "Configurações", barra inferior com as quatro abas e o botão "+".
- Tela provisória "Adicionar jogo".
- Telas vazias das quatro listas.
- Tema: degradê por aba, cor por plataforma e fonte display.
- Configurações: Minhas plataformas, Som, Importar e Exportar (desabilitados), Sair e o cartão Ambiente.
- Faixa de sem internet e sessão preservada sem conexão.
- PWA: manifesto, ícones, service worker e as tags do `index.html`.
- Roteiro de conferência na nuvem `docs/F02-estrutura-app/cloud-check.md`.

**Excluído:**
- O conteúdo das listas, com jogos, filtros e contadores (F07, F08, F09, F10).
- O Adicionar jogo de verdade (F03).
- Importar (F14) e Exportar (F15).
- A aba Painel (F11).
- Os sons e as animações (F16): a F02 só guarda a preferência de Som.
- Plataformas criadas pelo usuário (estrutura-app/TD-01).
- Tema claro.
- Uso offline: só a casca e a mensagem (architecture/TD-03).

## 3. Requisitos

**Regras de negócio** (as mesmas de `docs/rules.md`; os testes levam o número):
- **R4** Uma conta sem escolha salva tem Minhas plataformas = Switch, Switch 2, PS5, PC, 3DS (nessa ordem do catálogo) e Som desligado.
- **R5** Plataforma removida de Minhas plataformas deixa de ser oferecida para novos jogos; os jogos já cadastrados nela não mudam e continuam nas listas e estatísticas. A F02 prova a parte "não é oferecida"; a parte dos jogos é provada nos contratos da F03 e da F07, porque a F02 não tem jogos.
- **R6** Minhas plataformas nunca fica vazia: desligar a última plataforma é recusado com "Mantenha pelo menos uma plataforma.", e o banco recusa gravar uma lista vazia.

**Outros requisitos:**

Navegação
- **S1** As telas das abas mostram uma barra inferior (`nav` "Navegação principal") com exatamente quatro links, nesta ordem: Backlog (`/`), Meus jogos (`/meus-jogos`), De olho (`/de-olho`), Zerados (`/zerados`). Não existe link nem rota do Painel. A aba da rota atual leva `aria-current="page"`.
- **S2** Tocar numa aba abre a sua rota, com o título da aba no cabeçalho (`h1`).
- **S3** As telas das abas têm um botão flutuante "+" (nome acessível "Adicionar jogo") que abre `/adicionar`. Essa é uma tela provisória com o título "Adicionar jogo", o texto "Chega na próxima versão." e um link "Voltar", que volta para a aba de onde veio (Backlog, se não houver origem). A F03 substitui essa tela.
- **S4** O cabeçalho das abas tem um link "Configurações" (ícone de engrenagem com nome acessível) para `/configuracoes`. Configurações e Adicionar jogo não mostram a barra inferior nem o "+" e têm o link "Voltar".
- **S5** Todas as rotas novas seguem a guarda da F01. Sem sessão, levam a `/entrar` sem nenhuma requisição a `/rest/v1/`. Com sessão, uma rota desconhecida leva a `/`.
- **S6** As páginas são carregadas sob demanda (`lazy` nas rotas), enquanto aparece "Carregando…". O `npm run build` não emite o aviso de chunk acima de 500 kB (dívida TD-F01-01).

Tema
- **S7** O tema é só escuro, com `color-scheme: dark` e fundo pelos tokens de `src/ui/theme.css`. O fundo da casca é um degradê com um tom próprio por aba: os quatro valores são diferentes entre si e mudam ao trocar de aba. Configurações e Adicionar jogo usam o degradê neutro. Os degradês são tokens de `theme.css`.
- **S8** Cada plataforma do catálogo tem um token de cor de destaque:
  - Switch e Switch 2: tons de vermelho;
  - PS5: azul;
  - PC: verde;
  - 3DS: cinza-azulado;
  - as demais: o token neutro `platform-other`.
  
  Só cor, sem logotipos. O componente `PlatformDot` mostra essa cor, e Configurações o usa ao lado de cada plataforma.
- **S9** Os títulos (`h1` e títulos de cartão) usam a fonte display Chakra Petch, servida pelo próprio app. O resto do texto usa a fonte do sistema.

Telas vazias
- **S10** Cada lista vazia mostra um título e uma orientação, com o componente `EmptyState`:

  | Aba | Título | Orientação |
  |---|---|---|
  | Backlog | Nenhum jogo ainda. | Toque em + e escolha Backlog para colocar um jogo na fila. |
  | Meus jogos | Nenhum jogo na sua biblioteca. | Toque em + e escolha Meus jogos ou Assinatura para registrar um jogo que você tem. |
  | De olho | Nenhum jogo de olho. | Toque em + e escolha De olho para acompanhar um lançamento. |
  | Zerados | Nenhum jogo zerado ainda. | Quando você zerar um jogo, ele aparece aqui. Comece adicionando jogos com o +. |

  Na F02 as quatro listas estão sempre vazias, porque ainda não há tabela de jogos.

Configurações
- **S11** Configurações (`/configuracoes`) mostra, nesta ordem, os cartões:
  - "Minhas plataformas";
  - "Som";
  - "Dados", com "Importar" e "Exportar" desabilitados, cada um com "Em breve";
  - "Conta", com "Sair";
  - "Ambiente", da F01.
- **S12** "Minhas plataformas" lista o catálogo inteiro, na ordem: Switch, Switch 2, PS5, PS4, Xbox Series, Xbox One, PC, Steam Deck, 3DS, Celular. Cada plataforma tem um interruptor (`role="switch"`, nome = nome da plataforma, `aria-checked`) e o `PlatformDot` dela.
- **S13** Tocar num interruptor grava na hora a seleção da conta. Durante a gravação, os interruptores ficam desabilitados. A escolha continua depois de recarregar e em outro aparelho, porque fica no banco.
- **S14** O interruptor "Som" grava `sound_enabled` na conta, na hora, e continua depois de recarregar. Nenhum som toca na F02.
- **S15** Se a gravação falhar, aparece "Não foi possível salvar. Tente de novo." e o interruptor volta ao estado anterior.

Sem internet
- **S16** Sem conexão (`navigator.onLine` falso ou evento `offline`), aparece em qualquer tela, inclusive na de entrada, uma faixa fixa (`role="alert"`) com "Sem conexão. O SavePoint precisa de internet para funcionar.". A faixa some quando a conexão volta (evento `online`).
- **S17** Ficar sem conexão não encerra a sessão. Se o token de acesso vencer enquanto o app está sem internet, a sessão continua, não aparece "Sua sessão expirou. Entre de novo." nem a tela de entrada, e a sessão é renovada quando a conexão volta. Abrir o app já sem conexão (pelo service worker) mostra a casca com a faixa, sem levar à tela de entrada.

PWA
- **S18** O build gera o manifesto com:
  - `name` e `short_name` "SavePoint";
  - `lang` "pt-BR", `start_url` "/", `display` "standalone";
  - `theme_color` e `background_color` iguais ao fundo do tema;
  - ícones PNG 192×192 e 512×512 e um 512×512 `maskable`.
  
  O `index.html` aponta para o manifesto com `crossorigin="use-credentials"` (necessário nas previews protegidas da Vercel). Ele também traz `apple-touch-icon` 180×180, `meta name="theme-color"` e as metas de app do iOS.
- **S19** O service worker é gerado pelo vite-plugin-pwa (`generateSW`, `registerType: 'autoUpdate'`):
  - pré-carrega só a casca: HTML, JS, CSS, fonte e ícones;
  - usa `index.html` como fallback de navegação, exceto em `/api/`;
  - não guarda em cache nenhuma resposta da `/api` nem do Supabase;
  - é registrado por um arquivo de script externo, sem script inline no `index.html` (CSP `script-src 'self'`).
- **S20** Os ícones saem de um SVG provisório (`public/` ou `assets/`, nas cores do tema), gerados por um script `npm run pwa:icons` com `@vite-pwa/assets-generator`. Os PNGs gerados são versionados.
- **S21** O app pode ser instalado no Android (Chrome) e no iPhone (Safari, "Adicionar à Tela de Início"), com o nome e o ícone SavePoint, e abre em tela cheia na aba Backlog.
- **S22** Na preview da Vercel não aparece erro de CSP no console: nem do service worker, nem do manifesto, nem da fonte (dívida TD-F00-02). Se precisar, a CSP do `vercel.json` é ajustada.
- **S23** O roteiro `docs/F02-estrutura-app/cloud-check.md` cobre:
  - abrir a preview;
  - conferir o console;
  - instalar no Android e no iPhone;
  - conferir o ícone, o nome e a abertura em tela cheia;
  - conferir a faixa de sem internet (modo avião).
  
  Ele também avisa que a proteção de acesso das previews da Vercel (Vercel Authentication) pode bloquear o manifesto, os ícones e a instalação no celular, e explica como contornar:
  - o manifesto já é pedido com credenciais;
  - no celular, entrar na Vercel pelo mesmo navegador ou abrir a preview por um link de compartilhamento da Vercel (bypass);
  - em último caso, desligar a proteção da preview só durante a conferência e religá-la depois.

Geral
- **S24** As telas da F02 usam os componentes de `src/ui/` e os tokens do tema, com os textos em pt-BR. No celular (390×844) não têm rolagem horizontal, o "+" não cobre a barra inferior e não aparece erro no console.

## 4. Design

**Componentes**
- `src/domain/platforms/catalog.ts`: `PLATFORM_CATALOG`, a lista ordenada de `{ key, name }`, com o tipo `PlatformKey`, uma união de literais: `'switch' | 'switch2' | 'ps5' | 'ps4' | 'xbox-series' | 'xbox-one' | 'pc' | 'steam-deck' | '3ds' | 'mobile'`. A F03 acrescenta o id do IGDB.
- `src/domain/platforms/my-platforms.ts`:
  - `DEFAULT_MY_PLATFORMS` (R4);
  - `resolveMyPlatforms(stored: readonly string[] | null): PlatformKey[]`: devolve o padrão quando nulo, ignora chaves desconhecidas e segue a ordem do catálogo;
  - `togglePlatform(current, key, on): Result<PlatformKey[], 'last-platform'>` (R6);
  - `platformsForNewGame(stored)`: a lista oferecida para novos jogos (R5), na F02 igual a `resolveMyPlatforms`.
  
  As três funções são puras e imutáveis.
- `src/data/preferences.ts`:
  - `usePreferences()`: consulta a linha de `account_preferences` da conta; sem linha, devolve `{ myPlatforms: null, soundEnabled: false }`, validada com Zod;
  - `useMyPlatforms()`: devolve as `PlatformKey[]` resolvidas e é o que a F03 vai usar;
  - `useSetMyPlatforms()` e `useSetSound()`: mutações com `upsert` em `user_id` que invalidam a consulta.
- `src/lib/use-online.ts`: `useOnline()`, com `useSyncExternalStore` sobre `navigator.onLine` e os eventos `online` e `offline`.
- `src/data/auth.ts`: ajuste para que uma falha de renovação por rede (sem conexão) não vire `expired` nem `signed-out` (S17). A F01 definiu "expirada" como "havia sessão guardada e a renovação falhou sem clicar em Sair"; a F02 restringe isso à recusa do servidor, porque falha de rede não conta.
- `src/app/router.tsx`: as rotas de S1 a S5, com `lazy`. A casca das abas é uma rota de layout (`src/app/TabsLayout.tsx`) com cabeçalho, `Outlet`, `BottomNav` e o "+". O `data-tab` da casca escolhe o degradê.
- `src/app/App.tsx`: monta o `OfflineBanner` acima do roteador, para valer em todas as telas.
- Novos componentes em `src/ui/`:
  - `BottomNav`: links de `react-router`, com `aria-current`;
  - `FloatingActionButton`;
  - `EmptyState`;
  - `Toggle`: `role="switch"`, primitivo Radix Switch se servir, envolvido;
  - `PlatformDot`: mapeia a `PlatformKey` para a classe do token;
  - `OfflineBanner`.
  
  `PageShell` ganha um `headerAction` (a engrenagem ou o "Voltar") e deixa a `nav` para a rota de layout.
- Páginas:
  - `src/pages/home/HomePage.tsx`: Backlog; continua sendo o arquivo de referência "Página" da guideline;
  - `src/pages/my-games/MyGamesPage.tsx`;
  - `src/pages/watching/WatchingPage.tsx`;
  - `src/pages/completed/CompletedPage.tsx`;
  - `src/pages/add-game/AddGamePage.tsx`;
  - `src/pages/settings/SettingsPage.tsx`: ampliada.
- `src/ui/theme.css`:
  - degradês `--gradient-tab-backlog`, `--gradient-tab-meus-jogos`, `--gradient-tab-de-olho` e `--gradient-tab-zerados`, mais o neutro (o antigo `biblioteca` sai);
  - `--color-platform-ps4`, `--color-platform-xbox-series`, `--color-platform-xbox-one`, `--color-platform-steam-deck` e `--color-platform-mobile`, todos com o valor do token `--color-platform-other` (cinza neutro), ou só o token `other`, à escolha do desenvolvedor;
  - `--font-display: 'Chakra Petch', …`.
- `src/main.tsx` (ou `theme.css`): importa os pesos usados de `@fontsource/chakra-petch`, 600 e 700.
- `vite.config.ts`: `VitePWA({...})` conforme S18 e S19, com `useCredentials: true` e `devOptions` desligado.
- `pwa-assets.config.ts` (raiz) e o script `pwa:icons` no `package.json`. Os PNGs e o SVG ficam em `public/`.
- `index.html`: as tags de S18.
- `vercel.json`: a CSP só muda se a conferência mostrar erro (S22).

**Dados**
- Uma migração nova (`npx supabase migration new account_preferences_platforms_sound`) faz o seguinte:
  - `alter table public.account_preferences add column my_platforms text[]`, nulo quer dizer padrão;
  - `add column sound_enabled boolean not null default false`;
  - `add constraint account_preferences_my_platforms_not_empty check (my_platforms is null or cardinality(my_platforms) >= 1)`, do R6.
  
  As políticas da F01 continuam valendo, e o teste estrutural (S6 da F01) continua passando.
- `src/data/database.types.ts` é regenerado.

**Interfaces**
- Nenhuma função `/api` nova ou alterada. O app lê e grava `account_preferences` direto, sob RLS (architecture/TD-04).

**Decisões aplicadas**
- architecture/TD-03: vite-plugin-pwa, e um service worker só para a instalação e a mensagem de sem internet.
- architecture/TD-07 e estrutura-app/TD-01: a seleção de plataformas e o Som são dados da conta; o catálogo fica no código.
- login-acesso/TD-01: a tabela continua no padrão de dono e RLS.
- project-base/TD-09: tokens e componentes próprios, e o Radix envolvido em `src/ui`.
- estrutura-app/TD-02: Chakra Petch via `@fontsource`, ícones com assets-generator.

## 5. Estratégia de testes

- **Unit** (Vitest):
  - Regras R4, R5 e R6 em `src/domain/platforms/*.test.ts`, com o número no nome. Cada uma testa o caso aceito, o recusado e o limite: com duas plataformas, remover uma é aceito; com uma, é recusado com `'last-platform'`.
  - `resolveMyPlatforms` com chave desconhecida.
  - Componentes (`BottomNav`, `Toggle`, `EmptyState`, `OfflineBanner`) por papel e texto.
  - `SettingsPage` com o Supabase simulado: falha de gravação e mensagem do R6.
  - A configuração do manifesto, se ela for extraída para um módulo testável.
- **Integração** (`tests/integration/`):
  - a constraint do R6 no banco, por `supabase-js` com uma conta da factory (lista vazia recusada, nula aceita);
  - `sound_enabled` com padrão falso numa linha inserida sem ele;
  - o teste estrutural da F01 continua passando.
- **E2E** (Playwright, app do `env:start`):
  - navegação, "+", engrenagem e degradê;
  - fonte, telas vazias e Configurações;
  - faixa de sem internet com `context.setOffline`;
  - token vencendo sem internet (E2E-OFFLINE-01): o tester pode adiantar o relógio com `page.clock` ou adulterar a expiração da sessão guardada antes de cortar a rede;
  - layout a 390×844.
  
  Os testes que mudam preferências usam uma conta nova por teste, criada e apagada pelo cliente admin de `tests/support/`. Não usam `SEED_USER`, para não sujar o banco local. O login reusa `loginWithPassword`. Os e2e da F01 que conferem a tela provisória (o link "Configurações" e "Nenhum jogo ainda.") continuam valendo com a nova casca e só são ajustados onde o texto ou o papel mudou. Nenhum deles é teste de regra.
- **Só avaliador:**
  - itens CLI-PWA e CLI-BUILD (rodar `npm run build` e inspecionar o `dist/`);
  - E2E-PWA-01 (build de produção servido por `npx vite preview` e Playwright avulso).
- **Conferência humana:** os itens MAN, incluindo a aparência (subjetiva).

## 6. Premissas e escolhas locais

- `/` continua sendo o Backlog, como na F01, para não quebrar o destino do login nem os itens da F01.
- Configurações fica atrás de uma engrenagem no cabeçalho, porque a barra inferior tem só as quatro abas do PRD. Configurações e Adicionar jogo são telas secundárias, sem a barra inferior.
- O "+" abre uma tela provisória em `/adicionar` em vez de ficar desabilitado: o PRD diz que o "+" abre Adicionar jogo, e a F03 só troca o conteúdo da rota.
- Importar e Exportar aparecem desabilitados com "Em breve". As features que vão chegar trocam por ações reais.
- A gravação de preferências é imediata a cada toque, sem botão "Salvar", porque são poucos campos e o uso é no celular.
- `my_platforms` nulo quer dizer padrão, para que a regra do padrão (R4) viva no domínio e não fique repetida num default de coluna. A ordem exibida é sempre a do catálogo, nunca a da gravação.
- As plataformas fora das cinco do PRD usam uma cor neutra, porque o PRD só define essas cinco.
- A faixa de sem internet não bloqueia a tela: o conteúdo continua visível, e as consultas falham com os estados de erro de cada tela.
- O service worker não entra no servidor de desenvolvimento (`devOptions` desligado): a instalação e a abertura sem internet são conferidas no build de produção e na preview.
- Uma sessão que o servidor recusa ao renovar continua sendo "expirada", como na F01. Só a falha de rede deixa de contar.

## As built

- Configuração dos ícones em `pwa-assets.config.mjs`, não `.ts`: um `.ts` na raiz fica fora de todo tsconfig e a lint com tipos o rejeita (e2d7811).
- `@vite-pwa/assets-generator` em ^1 (1.0.4), como pede TD-02, embora a 2.0.0 exista.
- Páginas carregadas com `React.lazy` + `Suspense` (não a propriedade `lazy` da rota) e grupos de vendor (react, supabase) em `vite.config.ts`: só o lazy deixava um chunk de entrada de 653 kB; o maior agora tem 314 kB (b30eb8f; resolve TD-F01-01).
- A lista das abas vive em `src/ui/BottomNav.tsx` (`MAIN_TABS`): `BottomNav` não recebe props e `ui` não importa `app` (b30eb8f).
- `PlatformDot` repete as chaves do catálogo: a regra `ui-imports-ui-and-lib` do dependency-cruiser proíbe `ui` → `domain` (1f444d7; R-ARCH-01 contestado e aceito no human check).
- Interruptor é um `button` com `role="switch"`, sem Radix; mostra o valor pendente enquanto grava e o guardado no resto, voltando sozinho na falha (94b9142).
- O upsert de `account_preferences` não envia `user_id`: usa o default `auth.uid()` da coluna (d2e6753).
- Tipo `Result` compartilhado em `src/domain/result.ts` (0ac89ab).
- Sessão "mantida offline" (S17): detectada pela sessão guardada que sobrevive à falha de restauração, porque o supabase-js 2.120 só a remove quando o servidor recusa a renovação; um listener de `online` pede renovação (712804e). A recusa do servidor depois de voltar a conexão termina em "expirada", fixado por `src/data/auth.reconnect.test.tsx` (755e0de; R-CODE-02 contestado).
- E2E-OFFLINE-01 compara a validade do token renovado com o relógio real do runner, não com o relógio da página adiantado (41e92ea).
