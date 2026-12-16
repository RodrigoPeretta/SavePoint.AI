# Arquitetura: SavePoint

_Última atualização: 2026-12-15. Decisões: `docs/decisions/technical-decisions-architecture.md`. ADRs: `docs/adrs/`._

## 1. Contexto e objetivos

O SavePoint é um app pessoal para celular e computador, usado no navegador ou instalado (PWA), que controla os jogos de olho de cada ano, a biblioteca, o backlog e os zerados. Ele substitui uma planilha anual (PRD §1–2). Na v1 tem um usuário, o dono, que entra com Google, mas os dados já ficam separados por conta (PRD §3).

Qualidades que moldam a arquitetura, a partir do PRD:
- **Isolamento por conta garantido no banco**, inclusive contra chamada direta (F01).
- **Dados externos sob demanda e falha isolada por fonte**: IGDB, HowLongToBeat e fonte da nota, onde "Atualização parcial" não bloqueia as outras (A5).
- **Regras de data únicas** (histórico, adiamento, Lançado, troca de ano) para todos os caminhos que mudam um jogo: edição (F04), Atualizar (F05) e importação (F14).
- **Custo zero e poucas peças**: uso pessoal em planos gratuitos.
- **Uso agradável no celular e no computador**: PWA, layout para os dois tamanhos (F17), tema por aba e, depois, animações (F16).

## 2. Visão geral

O sistema é um único deployável na Vercel (architecture/TD-01, ADR-0001). Ele reúne uma SPA instalável (PWA) e funções serverless em `/api`. Banco, autenticação e RLS ficam no Supabase.

O **app concentra as regras de negócio e é o único que grava no banco**, via `supabase-js` sob RLS (architecture/TD-02, ADR-0002). As funções `/api` são proxies sem estado para as fontes externas: guardam as chaves, contornam o CORS e não acessam o banco. Não há filas, workers nem tempo real (architecture/TD-12). Trabalho longo, como o Atualizar tudo, é um laço no app aberto.

```mermaid
flowchart LR
  user([Dono do app]) --> app[App PWA<br/>React + Vite<br/>telas, domínio, dados]
  app -->|login OAuth| auth[Supabase Auth]
  auth -->|OAuth| google[Google]
  auth -->|hook: conta autorizada?| db[(Supabase Postgres<br/>RLS por dono)]
  app -->|leitura e gravação sob RLS| db
  app -->|token da sessão| api[Funções /api<br/>Vercel, Node 24]
  api --> igdb[IGDB<br/>token Twitch]
  api --> hltb[HowLongToBeat]
  api --> score[Fonte da nota<br/>Metacritic ou OpenCritic, Q1]
  api -.->|F13, Q2| ai[Provedor de IA]
  cron[Vercel Cron diário] --> api
  api -->|keep-alive, chave pública| db
```

## 3. Componentes

| Componente | Responsabilidade | Fala com | Decisões |
|---|---|---|---|
| **App PWA: telas** | Navegação (Backlog, Meus jogos, De olho, Zerados, Painel), inferior no celular e lateral no computador (F17), Detalhe, Adicionar jogo, Configurações, tema por aba e por plataforma, mensagem "sem internet" | Domínio, Dados | TD-03 |
| **App PWA: domínio** | Regras puras em TypeScript: precisão e "último dia possível" da data, adiamento (R14), Lançado (R15), histórico (R13), troca de ano no De olho, cadeado (A1), valor vazio (A2), transições de posse e backlog, mapeamento e junção da importação (I1–I4), contadores e agregados das listas e do Painel (F07, F09–F11), filtro e ordenação do "Qual jogo agora?" modo simples (F12) | (nenhum, puro) | TD-02, TD-08 |
| **App PWA: dados** | Acesso ao Supabase (`supabase-js`, tipos gerados), carga da coleção da conta numa consulta, cache e invalidação (TanStack Query), filtro e ordenação no aparelho | Supabase Postgres, Supabase Auth | TD-04, TD-15 |
| **App PWA: orquestrador do Atualizar** | Atualizar um jogo e Atualizar tudo (sequência com ~1 s de intervalo, progresso, Cancelar, resumo A4), também usado no fim da importação (I5) | Funções `/api`, Domínio, Dados | TD-02, TD-12 |
| **App PWA: importação e exportação** | Leitura do xlsx ou CSV e da lista de títulos no navegador, tela de confirmação de baixa confiança, gravação; exportação CSV e JSON só da conta | Domínio, Dados, Funções `/api` (busca) | TD-02 |
| **Funções `/api`** | Uma função por responsabilidade: busca no IGDB, dados do jogo (um adaptador isolado por fonte, com status próprio), IA (F13) e keep-alive. Exigem o token da sessão; o token Twitch fica em cache na memória | IGDB, HLTB, fonte da nota, provedor de IA, Supabase Auth (conferir o token) | TD-05, TD-13, TD-14 |
| **Supabase Auth** | Login com Google, sessão (token de acesso + renovação), hook que barra contas fora da lista de autorizadas | Google, Postgres | TD-10, TD-11 |
| **Supabase Postgres** | Dados das contas; RLS "cada um só vê e altera o seu" em toda tabela; schema e políticas em migrações SQL | (nenhum) | TD-04, TD-06, TD-07 |
| **Vercel Cron** | Chamada diária ao keep-alive para o Supabase gratuito não pausar | Funções `/api` | TD-17 |

## 4. Fluxos principais

### 4.1 Login e acesso (F01, base de todas as features)

O app usa o Supabase Auth com Google (TD-10). Uma conta fora da lista de autorizadas não é criada (TD-11). A alternativa, se o hook não estiver disponível no plano gratuito, é o RLS mais a `/api` conferirem a lista; isso é validado na F01. Nas próximas aberturas, a sessão guardada é renovada sozinha.

```mermaid
sequenceDiagram
  actor U as Dono
  participant App as App PWA
  participant Auth as Supabase Auth
  participant G as Google
  participant DB as Postgres
  U->>App: Entrar com Google
  App->>Auth: iniciar login OAuth
  Auth->>G: autenticação
  G-->>Auth: conta Google
  Auth->>DB: hook "before user created": e-mail autorizado?
  alt autorizado
    Auth-->>App: sessão (token de acesso + renovação)
    App->>DB: carregar coleção da conta (RLS por dono)
    App-->>U: aba Backlog
  else não autorizado
    Auth-->>App: erro
    App-->>U: "Acesso não autorizado"
  end
```

### 4.2 Adicionar jogo com IGDB e Atualizar automático (F03 → F05)

A busca passa pela `/api`, que guarda a chave do IGDB. O app grava o jogo e, por ser um jogo novo ligado ao IGDB, dispara o Atualizar dele (F05). As regras aplicadas são as do fluxo 4.3.

```mermaid
sequenceDiagram
  actor U as Dono
  participant App as App PWA
  participant API as /api busca
  participant IGDB
  participant DB as Postgres
  U->>App: busca por título (+ plataforma)
  App->>API: termo, plataforma, token da sessão
  API->>IGDB: busca (token Twitch em cache)
  IGDB-->>API: resultados
  API-->>App: capa, título, ano, plataformas
  U->>App: escolhe plataforma, destino, categoria
  App->>App: domínio: aviso de duplicado, ano da lista De olho
  App->>DB: grava o jogo (RLS por dono)
  App->>App: dispara Atualizar deste jogo (fluxo 4.3)
```

### 4.3 Atualizar um jogo e Atualizar tudo (F05, F06; usado por F07, F08, F09, F14)

O app percorre os jogos da lista em tela, com os filtros aplicados, um por vez, com cerca de 1 s de intervalo, mostrando progresso e com Cancelar (A3). Para cada jogo, a `/api` consulta as fontes de forma isolada e devolve dados e status por fonte (A5). O domínio no app aplica cadeado, valor vazio, histórico, adiamento, Lançado e troca de ano, e então grava (TD-02). Antes da F06, só o IGDB entra.

```mermaid
sequenceDiagram
  actor U as Dono
  participant App as App PWA
  participant API as /api dados do jogo
  participant Src as IGDB / HLTB / nota
  participant DB as Postgres
  U->>App: Atualizar tudo
  loop cada jogo da lista em tela, ~1 s entre jogos, até Cancelar
    App->>API: ids externos, plataforma, título, token da sessão
    API->>Src: uma consulta por fonte, isoladas
    Src-->>API: dados ou falha
    API-->>App: dados + status por fonte
    App->>App: domínio: cadeado, vazio, histórico, adiamento, Lançado, troca de ano
    App->>DB: grava jogo e histórico (RLS por dono)
    App-->>U: progresso "n de N"
  end
  App-->>U: resumo (adiados, notas novas, tempos, falhas)
```

### 4.4 Importação da planilha (F14)

A planilha é lida no navegador. O domínio normaliza e junta os registros (I1, I2, I4). A ligação com o IGDB usa a mesma busca do fluxo 4.2, e os acertos de baixa confiança passam pela tela de confirmação (I3). Depois de gravar, o app roda o Atualizar tudo nos importados (fluxo 4.3, I5). Reimportar só acrescenta jogos novos.

```mermaid
sequenceDiagram
  actor U as Dono
  participant App as App PWA
  participant API as /api busca
  participant DB as Postgres
  U->>App: escolhe xlsx ou CSV
  App->>App: lê o arquivo; domínio: mapeia "Comprado?", normaliza (I1), junta (I2, I4)
  loop cada título
    App->>API: busca no IGDB
    API-->>App: resultados + confiança
  end
  App-->>U: tela de confirmação (baixa confiança)
  U->>App: confirma, escolhe outro ou importa sem IGDB
  App->>DB: grava só jogos novos (título + plataforma)
  App->>App: Atualizar tudo nos importados (fluxo 4.3)
  App-->>U: resumo: importados, juntados, sem IGDB
```

## 5. Modelo conceitual de dados

Toda entidade de dados tem a conta dona e RLS "cada um só vê e altera o seu" (TD-06, ADR-0004). As escolhas do usuário são dados da conta (TD-07). Datas são instantes em UTC; "hoje" segue o fuso do aparelho; a data de lançamento é guardada como precisão + valor (TD-08). Os ids externos são guardados após o primeiro acerto, e a capa é um link do CDN do IGDB (TD-09).

- **Conta**: identidade do Supabase Auth; é o dono de tudo.
- **Conta autorizada**: e-mails que podem entrar. Não pertence a uma conta: é mantida por SQL e não é lida pelo app.
- **Jogo**: um título numa plataforma. Tem posse (De olho com ano da lista, Comprado com planejado ou não, Assinatura com serviço, Não tenho) e backlog independentes, data de lançamento, campos vindos de fontes com cadeado por campo, ids externos, notas, tempos, marcações ("Esperando promoção") e datas de status.
- **Histórico de data de lançamento**: cada mudança de data de um jogo (R13); base do contador de adiamentos.
- **Categoria**: os gêneros do IGDB traduzidos mais as categorias criadas pela conta. A forma de semear os gêneros fica para a spec da F03.
- **Plataforma da conta**: Minhas plataformas (padrão Switch, Switch 2, PS5, PC, 3DS).
- **Preferências da conta**: Som (e futuras).

```mermaid
erDiagram
  CONTA ||--o{ JOGO : possui
  CONTA ||--o{ CATEGORIA : cria
  CONTA ||--o{ PLATAFORMA_DA_CONTA : escolhe
  CONTA ||--o| PREFERENCIAS : tem
  JOGO ||--o{ HISTORICO_DATA : registra
  CATEGORIA ||--o{ JOGO : classifica
```

## 6. Interfaces públicas

Funções `/api`, chamadas só pelo app, sempre com o token da sessão (TD-05, TD-10):

| Função | O quê | Quem chama |
|---|---|---|
| Busca no IGDB | Procura jogos por título, com filtro de plataforma | Adicionar jogo (F03), Ligar ao IGDB (F04), importação (F14) |
| Dados do jogo | Para um jogo identificado por ids externos, plataforma e título, devolve dados e status por fonte: IGDB (F05), nota e HLTB (F06) | Orquestrador do Atualizar |
| Sugestão por IA | Escolhe até 5 jogos entre os candidatos, com justificativa (F13, provedor em Q2) | Qual jogo agora? (F13) |
| Motivo do adiamento | Busca e resume a notícia do adiamento com link (F13, provedor em Q2) | Detalhe (F13) |
| Keep-alive | Consulta leve ao Supabase com a chave pública | Vercel Cron, diário (TD-17) |

O app lê e grava as entidades da seção 5 direto no Supabase, sob RLS (TD-04). Não há eventos nem jobs além do cron diário.

## 7. Aspectos transversais

- **Fronteiras de segurança:** o RLS no Postgres é a fronteira dos dados (TD-06). A `/api` é a fronteira das chaves externas e exige sessão válida, para não virar um proxy aberto (TD-05, TD-10). O navegador recebe só a URL e a chave pública do Supabase, e **nenhuma chave `service_role`** existe no app nem nas funções (TD-13).
- **Identidade:** Supabase Auth com Google, sessão renovada sozinha e lista de contas autorizadas por hook (TD-10, TD-11, ADR-0005).
- **Configuração e segredos:** as chaves de IGDB/Twitch e de IA ficam nas variáveis de ambiente da Vercel (TD-13). Ambiente local e arquivos de env ficam para o project-base.
- **Erros e logs:** status por fonte em cada atualização, "Atualização parcial" e resumo no app; logs no console das funções (Vercel), sem monitoramento externo (TD-14).
- **Desempenho:** a coleção inteira é carregada numa consulta, com filtro e ordenação no aparelho (TD-15). As chamadas às fontes são espaçadas em ~1 s (A3).
- **Datas:** UTC no banco; "hoje", "mês atual" e "Lançado" pelo fuso do aparelho (TD-08).
- **Offline:** fora do escopo. O service worker serve à instalação e à mensagem "sem internet" (TD-03).

## 8. Entrega

Vercel Hobby (SPA e funções no mesmo deploy) e Supabase Free (TD-16). A produção sai de `main`, e a Vercel gera uma preview por PR. O cron diário mantém o Supabase ativo (TD-17). Schema e políticas são aplicados por migrações SQL da Supabase CLI (TD-04). Ambiente local, CI e gates ficam para o project-base (F00).

## 9. Riscos e perguntas em aberto

| Risco | Impacto | Mitigação ou "aceito" |
|---|---|---|
| Metacritic e HowLongToBeat barram as funções publicadas na Vercel ou mudam a página e o endpoint | alto | Adaptador isolado por fonte com status próprio (TD-05, TD-14); ids guardados (TD-09); preenchimento manual; teste da função publicada antes da F06 para responder Q1 |
| Supabase gratuito pausa após ~7 dias sem uso | médio | Cron diário de keep-alive (TD-17); conferir após o primeiro deploy |
| Auth hook "before user created" indisponível no plano gratuito | médio | Alternativa por RLS + `/api` conferindo a lista (TD-11); validar na F01. O RLS por dono já impede que uma conta veja dados de outra |
| Gravação de jogo + histórico vinda do app sem transação de banco | baixo | Resolvido pelo trigger do histórico (detalhe-jogo/TD-01, ADR-0008) |
| Supabase Free sem backups | médio | Exportação CSV/JSON (F15) |
| TypeScript 7 ainda sem suporte nas ferramentas de lint e teste | baixo | Fixado em ~6.0 (revisão de TD-03); voltar para a 7 quando o typescript-eslint suportar |
| Volume crescer além do que cabe numa consulta | baixo | Aceito (TD-15); paginar se acontecer |
| Atualizar tudo interrompido ao fechar o app | baixo | Aceito (TD-12); o que já foi atualizado fica |
| Jogo recém-anunciado sem dados no IGDB; importação liga ao jogo errado | médio | Cadastro manual e "Ligar ao IGDB" (F03, F04); tela de confirmação (F14) |

Perguntas em aberto (do PRD): **Q1** fonte da nota (até a onda 7) e **Q2** provedor de IA (até a onda 9). Nenhuma das duas muda a forma do sistema: entram como adaptadores na `/api`.

## 10. Índice de decisões

| Ref | Decisão | ADR |
|---|---|---|
| architecture/TD-01 | Um deployável na Vercel (SPA PWA + `/api`) + Supabase | ADR-0001 |
| architecture/TD-02 | Regras de negócio no app; `/api` proxy sem estado; Atualizar tudo no app | ADR-0002 |
| architecture/TD-03 | Stack do front (TS, React, Vite, PWA, Router, Query, Tailwind) | ADR-0003 |
| architecture/TD-04 | `supabase-js` + migrações SQL | — |
| architecture/TD-05 | Funções `/api`: Node 24, uma por responsabilidade, adaptadores por fonte | — |
| architecture/TD-06 | Dono em toda tabela + RLS | ADR-0004 |
| architecture/TD-07 | Escolhas do usuário como dados da conta | — |
| architecture/TD-08 | UTC + fuso do aparelho; lançamento como precisão + valor | — |
| architecture/TD-09 | Ids externos guardados; capa por link | — |
| architecture/TD-10 | Supabase Auth com Google; sessão padrão | ADR-0005 |
| architecture/TD-11 | Lista de contas autorizadas por auth hook | — |
| architecture/TD-12 | Sem filas, workers nem tempo real | — |
| architecture/TD-13 | Segredos só na Vercel; sem `service_role` | — |
| architecture/TD-14 | Status por fonte; logs da Vercel | — |
| architecture/TD-15 | Coleção inteira; filtro no aparelho | — |
| architecture/TD-16 | Vercel Hobby + Supabase Free; produção em `main` | — |
| architecture/TD-17 | Cron diário de keep-alive | — |
