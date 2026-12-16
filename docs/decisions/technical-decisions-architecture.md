---
features: [project]
status: decided
date: 2026-12-09
scope: "Arquitetura do SavePoint: forma, stack, dados, identidade, integração, transversais e entrega"
supersedes: []
---

# Technical decisions: Arquitetura

## TD-01: Forma do sistema

**Layer:** cross-layer
**Driver:** PRD "Entradas para a arquitetura": PWA (React + Vite), funções serverless da Vercel em `/api`, Supabase como banco; app pessoal de uma pessoa.
**Context:** Primeira decisão; todas as outras dependem dela. O PEDIDO já fixou o modelo (o mesmo de outros projetos pessoais do usuário).

**Options:**
- **A. Um deployável na Vercel (SPA PWA + funções `/api`) + Supabase gerenciado**: o front estático e as funções saem do mesmo repositório e do mesmo deploy; banco, autenticação e RLS no Supabase. Pros: menos peças, grátis no uso pessoal, padrão já conhecido pelo usuário. Cons: preso a dois fornecedores (Vercel e Supabase).
- **B. Front e backend separados (API própria em servidor)**: Pros: controle total. Cons: um servidor para manter e pagar, sem ganho para uma pessoa.

**Recommendation:** A, porque já está decidido no PEDIDO e é a forma com menos peças para um app pessoal.
**Decision:** A. Um deployável na Vercel (SPA PWA + funções `/api`) + Supabase gerenciado
**ADR:** ADR-0001 (docs/adrs/ADR-0001-vercel-spa-e-supabase.md)
**Trade-offs accepted:** dependência de Vercel e Supabase e dos limites dos planos gratuitos (ver TD-16, TD-17).
**Reversibility:** hard, trocar de plataforma exige refazer autenticação, RLS e deploy.
**ADR candidate:** yes, estrutural, será perguntado "por quê" e deve durar o projeto inteiro.

## TD-02: Regras de negócio no app e `/api` como proxy sem estado

**Layer:** cross-layer
**Driver:** As regras de data (R13 histórico, R14 adiamento, R15 Lançado, troca de ano no De olho) e as de atualização (A1 cadeado, A2 valor vazio) valem para qualquer caminho que mude um jogo: edição manual (F04), Atualizar (F05), importação (F14). "Atualizar tudo" (A3) precisa de progresso e Cancelar.
**Context:** Depende de TD-01. As chaves (IGDB, IA) e o CORS (HLTB, Metacritic) obrigam a ter `/api`, mas não obrigam o `/api` a gravar.

**Options:**
- **A. `/api` como proxy sem estado; o app aplica as regras e grava**: as funções só consultam fontes externas e devolvem dados brutos, sem acesso ao banco; um módulo de domínio em TypeScript puro, no app, aplica as regras; o app grava via `supabase-js` sob RLS; "Atualizar tudo" é um laço no app (uma chamada por jogo, ~1 s de intervalo). Pros: um único caminho de gravação; funções sem credencial de banco; regras testáveis com testes unitários; progresso e Cancelar triviais. Cons: as regras rodam no navegador.
- **B. `/api/refresh` lê e grava o jogo com o token do usuário** (desenho do PEDIDO): Pros: a atualização acontece num lugar só no servidor. Cons: regras de data com dois chamadores (edição manual no app e Atualizar na função), ou a edição manual também passa pela `/api`.
- **C. Regras no Postgres (triggers e funções)**: Pros: garantia em qualquer caminho de gravação. Cons: regras em plpgsql, mais difíceis de ler e testar; lógica dividida entre duas linguagens.

**Recommendation:** A, porque mantém um único caminho de gravação e deixa as regras numeradas em TypeScript testável, com o menor número de peças.
**Decision:** A. `/api` como proxy sem estado; o app aplica as regras e grava
**ADR:** ADR-0002 (docs/adrs/ADR-0002-regras-no-app-api-proxy.md)
**Trade-offs accepted:** as regras rodam no navegador (sob RLS, o usuário só alcança os próprios dados); as gravações de um jogo e do seu histórico vindas do app não têm transação de banco, e a spec da F05 define como manter a consistência; uma tarefa que precise rodar com o app fechado exigiria rever esta decisão.
**Reversibility:** moderate, mover o módulo de domínio para dentro de uma função é possível sem reescrevê-lo.
**ADR candidate:** yes, estrutural (define quem grava e onde ficam as regras), será perguntado "por que não no servidor?" e deve durar.
**Revisions:**
- 2026-12-16: na edição manual, a mudança de data que contaria como adiamento pergunta ao dono se foi adiado ou se é correção, e a correção não conta (R29); as demais regras de data continuam iguais em todos os caminhos. A consistência entre jogo e histórico, deixada para a spec da F05, fica resolvida pelo trigger (detalhe-jogo/TD-01). Why: corrigir um erro de digitação marcaria um adiamento que não existiu (decisão do dono na spec da F05).

## TD-03: Stack do front

**Layer:** frontend
**Driver:** PRD F02 (PWA instalável, tema por aba, cor por plataforma); PEDIDO: React + Vite, PWA.
**Context:** Depende de TD-01. Preferência declarada do usuário (React + Vite), confirmada.

**Options:**
- **A. TypeScript + React + Vite SPA, com vite-plugin-pwa, React Router, TanStack Query e Tailwind CSS**: Pros: padrão do ecossistema, cache e invalidação de dados do servidor prontos, tema por variáveis CSS. Cons: várias bibliotecas para manter atualizadas.
- **B. Framework full-stack (Next.js etc.)**: Cons: contraria a preferência declarada e não traz ganho para uma SPA com Supabase.

**Recommendation:** A, porque segue a preferência declarada e as bibliotecas padrão desse ecossistema.
**Decision:** A. TypeScript + React + Vite SPA, com vite-plugin-pwa, React Router, TanStack Query e Tailwind CSS
**ADR:** ADR-0003 (docs/adrs/ADR-0003-stack-do-front.md)
**Libraries:** typescript@~6.0 (ver Revisions), react@^19.3, vite@^8.4, vite-plugin-pwa@^2.0, react-router@^8.5, @tanstack/react-query@^5.108, tailwindcss@^4.3
**Trade-offs accepted:** sem renderização no servidor (irrelevante para um app pessoal logado); o service worker serve só para instalação e para a mensagem "sem internet", sem uso offline (fora do escopo da v1). Animações (F16), gráficos (F11), leitura de xlsx (F14) e IA (F13) ficam para a pesquisa de cada feature.
**Reversibility:** hard, trocar o framework de UI é reescrever o front.
**ADR candidate:** yes, estrutural, será perguntado "por quê" e deve durar.

**Revisions:**
- 2026-12-09: TypeScript fixado em ~6.0 (antes: ^7.0, ou ^5.9 se as ferramentas não suportassem a 7). Why: typescript-eslint 8.75 aceita TypeScript `>=4.8.4 <6.1.0`; a 6.0 é a versão mais próxima da 7 que as ferramentas suportam. Aprovado na proposta da base do projeto (project-base/TD-03). Voltar para a 7 quando o typescript-eslint a suportar.

## TD-04: Acesso a dados e schema

**Layer:** backend
**Driver:** PRD F01 ("nem por chamada direta ao banco"); TD-02 (o app grava direto no Supabase).
**Context:** Depende de TD-01 e TD-02.

**Options:**
- **A. `supabase-js` com tipos gerados pela Supabase CLI; schema em migrações SQL versionadas, com as políticas de RLS no mesmo SQL**: Pros: biblioteca padrão do Supabase; RLS revisável no repositório. Cons: SQL escrito à mão.
- **B. ORM (Drizzle, Prisma) para schema e consultas**: Cons: o ORM roda no servidor, e o app grava do navegador (TD-02); seria uma segunda forma de acesso.

**Recommendation:** A, porque é o caminho padrão do Supabase para um app que grava do navegador sob RLS.
**Decision:** A. `supabase-js` com tipos gerados; migrações SQL via Supabase CLI
**Libraries:** @supabase/supabase-js@^2.120, supabase (CLI)@^3.5
**Trade-offs accepted:** migrações e políticas escritas em SQL, sem ORM.
**Reversibility:** moderate, as consultas estão espalhadas pelo app, mas o schema é Postgres puro.
**ADR candidate:** no, consequência direta de TD-01 e TD-02, sem uma escolha independente para explicar.

## TD-05: Funções `/api`

**Layer:** backend
**Driver:** PEDIDO 8.1–8.5; PRD F03 (busca), F05/F06 (Atualizar, A5 falha por fonte), F13 (IA).
**Context:** Depende de TD-01 e TD-02 (funções sem estado e sem banco).

**Options:**
- **A. Vercel Functions em TypeScript, runtime Node.js 24, uma função por responsabilidade (busca, dados do jogo, IA, keep-alive), cada fonte externa num adaptador isolado com resultado próprio; token Twitch em cache na memória da função**: Pros: falha de uma fonte não derruba as outras; poucas funções (dentro do limite de 12 do plano Hobby). Cons: o token Twitch é pedido de novo a cada cold start.
- **B. Uma função única com roteamento interno**: Cons: mistura responsabilidades sem ganho.

**Recommendation:** A, porque isola as fontes frágeis (HLTB, nota) e cabe no plano gratuito.
**Decision:** A. Vercel Functions Node.js 24, uma por responsabilidade, adaptadores isolados por fonte
**Trade-offs accepted:** novo pedido de token Twitch a cada cold start (o limite da Twitch comporta); a fonte da nota depende de Q1 e o provedor de IA de Q2.
**Reversibility:** moderate, os adaptadores são independentes do formato da função.
**ADR candidate:** no, detalha TD-01 sem uma escolha estrutural nova.

## TD-06: Isolamento por conta

**Layer:** backend
**Driver:** PRD seção 3 ("preparado para várias contas") e F01 ("uma conta não consegue ler nem alterar dados de outra, nem por chamada direta ao banco"); padrão "barato agora".
**Context:** Depende de TD-04 e TD-10.

**Options:**
- **A. Toda tabela de dados tem a conta dona; RLS em todas com "cada um só vê e altera o seu"**: Pros: a regra vale para o app e para chamada direta ao banco; preparado para mais pessoas sem construir nada para isso. Cons: toda tabela nova precisa de política.
- **B. Filtrar por conta só no app**: Cons: não atende ao critério "nem por chamada direta ao banco".

**Recommendation:** A, porque é a única que atende ao critério da F01.
**Decision:** A. Dono em toda tabela + RLS "cada um só o seu"
**ADR:** ADR-0004 (docs/adrs/ADR-0004-isolamento-por-conta-rls.md)
**Trade-offs accepted:** cada tabela nova exige política e teste de isolamento.
**Reversibility:** hard, retirar ou acrescentar dono depois é migrar todos os dados.
**ADR candidate:** yes, estrutural, será perguntado "por que dono num app de uma pessoa?" e deve durar.

## TD-07: Escolhas do usuário como dados da conta

**Layer:** cross-layer
**Driver:** PRD F02 (Minhas plataformas, Som), F03 (categorias criadas pelo usuário pertencem à conta); padrão "barato agora".
**Context:** Depende de TD-06.

**Options:**
- **A. Plataformas da conta, categorias criadas e preferência de Som guardadas como dados da conta (com dono e RLS)**: Pros: segue o PRD e vale para qualquer conta futura. Cons: nenhum relevante.
- **B. Listas fixas no código ou na configuração**: Cons: contraria F02 e F03.

**Recommendation:** A, porque o PRD já trata essas escolhas como da conta.
**Decision:** A. Escolhas do usuário como dados da conta
**Trade-offs accepted:** a lista padrão de plataformas (Switch, Switch 2, PS5, PC, 3DS) e os gêneros traduzidos do IGDB precisam ser semeados por conta ou combinados com dados de referência; a spec da F02 e da F03 decide como.
**Reversibility:** easy, são tabelas pequenas.
**ADR candidate:** no, padrão sem escolha estrutural.

## TD-08: Datas e fuso

**Layer:** cross-layer
**Driver:** PRD regra de adiamento (datas vagas, "último dia possível"), R15 (Lançado quando a data passa), F04/F07 ("mês atual", "data de compra = hoje"); padrão "barato agora".
**Context:** Depende de TD-02 (o domínio calcula as regras no app).

**Options:**
- **A. Instantes em UTC; "hoje" e "mês atual" pelo fuso do aparelho; data de lançamento guardada como precisão (dia, mês, trimestre, ano, TBD) + valor, com o "último dia possível" calculado pelo domínio**: Pros: compara datas vagas sem ambiguidade; "Lançado" muda na virada do dia local. Cons: o domínio precisa da função de último dia.
- **B. Data de lançamento como texto livre + data opcional (desenho do PEDIDO)**: Cons: comparação de datas vagas depende de interpretar texto.

**Recommendation:** A, porque a regra de adiamento compara precisões diferentes.
**Decision:** A. UTC + fuso do aparelho; lançamento como precisão + valor
**Trade-offs accepted:** o fuso vem do aparelho, não de uma preferência guardada (um usuário, um fuso).
**Reversibility:** moderate, mudar o formato da data de lançamento exige migrar histórico.
**ADR candidate:** no, regra de modelagem detalhada nas specs da F03 e da F05.

## TD-09: Dados externos

**Layer:** cross-layer
**Driver:** PRD F06 (guardar a identificação do HLTB no primeiro acerto), F04 ("Ligar ao IGDB"); padrão "barato agora".
**Context:** Depende de TD-05.

**Options:**
- **A. Guardar os ids externos (IGDB, HLTB, identificação da página da nota) após o primeiro acerto; capa como link para o CDN do IGDB**: Pros: não depende de busca por título depois; nada de armazenamento de imagens. Cons: capa some se o CDN do IGDB mudar a URL.
- **B. Buscar por título toda vez; copiar capas para um bucket**: Cons: buscas instáveis; armazenamento sem necessidade.

**Recommendation:** A, porque o PRD já pede o id do HLTB e o upload de capa está fora da v1.
**Decision:** A. Guardar ids externos; capa por link do CDN do IGDB
**Trade-offs accepted:** dependência do CDN do IGDB para as capas (o Atualizar renova o link).
**Reversibility:** easy.
**ADR candidate:** no, padrão sem escolha estrutural.

## TD-10: Autenticação e sessão

**Layer:** cross-layer
**Driver:** PRD F01 (login só com Google, sessão persistente, sair, sessão expirada volta à entrada).
**Context:** Depende de TD-01 (Supabase).

**Options:**
- **A. Supabase Auth com o provedor Google; sessão padrão do Supabase (token de acesso curto + token de renovação guardados no aparelho, renovados sozinhos)**: Pros: integrado ao RLS (`auth.uid()`), sem servidor de sessão. Cons: o token fica no armazenamento do navegador.
- **B. Auth.js ou outro provedor externo**: Cons: exige backend de sessão e uma ponte para o RLS do Supabase.

**Recommendation:** A, porque o RLS do Supabase depende da identidade do Supabase Auth.
**Decision:** A. Supabase Auth com Google; sessão padrão renovada sozinha
**ADR:** ADR-0005 (docs/adrs/ADR-0005-supabase-auth-google.md)
**Trade-offs accepted:** token no armazenamento do navegador (mitigado por não haver conteúdo de terceiros no app); só Google como forma de entrada.
**Reversibility:** hard, a identidade é a chave de dono de todos os dados (TD-06).
**ADR candidate:** yes, estrutural, será perguntado "por quê" e deve durar.

## TD-11: Lista de contas autorizadas

**Layer:** backend
**Driver:** PRD F01 (lista de contas autorizadas começa só com o dono; conta não autorizada vê "Acesso não autorizado" e nenhum dado).
**Context:** Depende de TD-06 e TD-10.

**Options:**
- **A. Tabela de e-mails autorizados conferida por um auth hook "before user created" do Supabase**: conta fora da lista não é criada; o app mostra "Acesso não autorizado" com o erro devolvido no retorno do login. Pros: nenhum usuário estranho no banco. Cons: depende do hook estar disponível no plano gratuito.
- **B. Usuário criado normalmente; RLS e `/api` conferem a tabela em cada acesso**: Pros: não depende do hook. Cons: contas não autorizadas ficam registradas.

**Recommendation:** A, com B como alternativa se o hook não estiver disponível no plano gratuito (validar na F01). Em qualquer caso, o RLS por dono (TD-06) garante que nenhuma conta veja dados de outra.
**Decision:** A. Tabela de e-mails + auth hook "before user created" (alternativa B se o hook não estiver disponível; validar na F01)
**Trade-offs accepted:** a lista é mantida por SQL ou migração, sem tela de administração (fora da v1).
**Reversibility:** moderate, trocar A por B é mudar a política, sem migrar dados.
**ADR candidate:** no, mecanismo com validação pendente na F01; não muda a estrutura além de TD-10.
**Validation (F01, 2026-12-09):** confirmada a alternativa A. O hook "Before User Created" como função Postgres do schema `private` (`private.before_user_created_hook`) foi aceito pelo painel no plano gratuito e barrou contas fora da lista (MAN-CLOUD-02); a alternativa B não é necessária.

## TD-12: Assincronia

**Layer:** cross-layer
**Driver:** PRD A3 (Atualizar tudo com progresso e Cancelar), I5 (Atualizar após importar); push e offline fora do escopo.
**Context:** Depende de TD-02 (o laço do Atualizar tudo fica no app).

**Options:**
- **A. Sem filas, workers nem tempo real; trabalho longo orquestrado pelo app aberto**: Pros: nenhuma infraestrutura extra. Cons: fechar o app interrompe o Atualizar tudo (o que já foi atualizado fica).
- **B. Fila com worker em segundo plano**: Cons: infraestrutura sem necessidade para uma pessoa.

**Recommendation:** A, porque o PRD já define o Atualizar tudo como algo acompanhado na tela, com Cancelar.
**Decision:** A. Sem filas, workers nem tempo real
**Trade-offs accepted:** o Atualizar tudo só roda com o app aberto.
**Reversibility:** moderate, acrescentar um worker depois exigiria levar regras para o servidor (rever TD-02).
**ADR candidate:** no, é consequência de TD-02, registrada no ADR dela.

## TD-13: Segredos e configuração

**Layer:** cross-layer
**Driver:** PEDIDO 2 (chaves fora do navegador); PRD F01.
**Context:** Depende de TD-02 e TD-05.

**Options:**
- **A. Chaves de IGDB/Twitch e de IA só nas variáveis de ambiente da Vercel; o navegador recebe só a URL e a chave pública do Supabase; nenhuma chave `service_role` no app nem nas funções**: Pros: nada que dê acesso total ao banco existe fora do painel do Supabase. Cons: nenhum relevante.
- **B. Funções com `service_role`**: Cons: desnecessário, porque as funções não acessam o banco (TD-02); ampliaria o estrago de um vazamento.

**Recommendation:** A, porque as funções não precisam de banco.
**Decision:** A. Chaves só na Vercel; navegador só com chave pública; nenhuma `service_role`
**Trade-offs accepted:** a função de keep-alive (TD-17) usa só a chave pública.
**Reversibility:** easy.
**ADR candidate:** no, regra de segurança sem escolha estrutural.

## TD-14: Erros e logs

**Layer:** cross-layer
**Driver:** PRD A4 (resumo), A5 (falha por fonte, "Atualização parcial"), F05/F06 Erros.
**Context:** Depende de TD-05.

**Options:**
- **A. Cada função devolve o status de cada fonte; o app mostra "Atualização parcial" e o resumo; logs no console das funções (logs da Vercel); sem monitoramento externo na v1**: Pros: zero infraestrutura. Cons: retenção curta dos logs no plano Hobby.
- **B. Serviço de monitoramento (Sentry etc.)**: Cons: mais uma conta e configuração para um usuário.

**Recommendation:** A, porque o próprio usuário vê as falhas no resumo do Atualizar.
**Decision:** A. Status por fonte; logs da Vercel; sem monitoramento externo
**Trade-offs accepted:** logs de curta retenção; investigar uma quebra antiga de fonte exige reproduzir.
**Reversibility:** easy.
**ADR candidate:** no.

## TD-15: Carga de dados no app

**Layer:** frontend
**Driver:** PRD F07–F10 (listas com filtros e ordenação), "Atualizar tudo respeita os filtros"; volume de uma pessoa (centenas de jogos).
**Context:** Depende de TD-03 (TanStack Query) e TD-04.

**Options:**
- **A. Carregar a coleção da conta numa consulta e filtrar e ordenar no aparelho**: Pros: listas e filtros instantâneos; a lista em tela é exatamente o que o Atualizar tudo percorre. Cons: não escala para dezenas de milhares de jogos.
- **B. Filtros e paginação no banco**: Cons: mais consultas e código sem necessidade neste volume.

**Recommendation:** A, porque o volume de uma pessoa cabe com folga e simplifica as listas.
**Decision:** A. Coleção inteira numa consulta; filtro e ordenação no aparelho
**Trade-offs accepted:** se o volume crescer muito, será preciso paginar.
**Reversibility:** moderate, as listas passariam a consultar o banco por filtro.
**ADR candidate:** no.

## TD-16: Entrega

**Layer:** repository
**Driver:** PRD "Entradas para a arquitetura" (Vercel, Supabase); `AGENTS.md` (integração develop, remoto com PR).
**Context:** Depende de TD-01.

**Options:**
- **A. Vercel Hobby + Supabase Free; produção sai de `main`; preview da Vercel por PR**: Pros: grátis; previews para conferir antes do merge. Cons: limites dos planos gratuitos (pausa do Supabase, 12 funções por deploy, sem backups no Supabase Free).
- **B. Planos pagos desde o início**: Cons: custo sem necessidade agora.

**Recommendation:** A, porque o uso é pessoal e os limites estão mitigados (TD-17, F15).
**Decision:** A. Vercel Hobby + Supabase Free; produção em `main`; previews por PR
**Trade-offs accepted:** sem backups no Supabase Free (mitigado pela exportação da F15); o ambiente local fica para o project-base.
**Reversibility:** moderate, mudar de plano é simples; mudar de fornecedor é TD-01.
**ADR candidate:** no.

## TD-17: Pausa do Supabase gratuito

**Layer:** backend
**Driver:** PRD seção 10 (o Supabase gratuito pausa o projeto após cerca de uma semana sem uso).
**Context:** Depende de TD-16 e TD-05.

**Options:**
- **A. Cron diário da Vercel chamando `/api/keepalive`, que faz uma consulta leve ao Supabase com a chave pública**: Pros: grátis, versionado no `vercel.json`. Cons: a efetividade precisa ser conferida após o primeiro deploy.
- **B. GitHub Actions agendado**: Cons: o GitHub desliga workflows agendados após 60 dias sem commits.
- **C. Supabase Pro**: Cons: US$ 25/mês.
- **D. Aceitar a pausa e reativar à mão**: Cons: app fora do ar até a reativação.

**Recommendation:** A, porque é grátis e não depende de atividade no repositório.
**Decision:** A. Cron diário da Vercel em `/api/keepalive`
**Trade-offs accepted:** se a consulta com a chave pública não contar como atividade, rever a opção.
**Reversibility:** easy.
**ADR candidate:** no.

## Summary

| ID | Decision | Recommendation | Choice | Reversibility | ADR |
|----|----------|----------------|--------|---------------|-----|
| TD-01 | Forma do sistema | A | A. Vercel (SPA PWA + `/api`) + Supabase | hard | yes |
| TD-02 | Regras de negócio e gravação | A | A. Domínio no app; `/api` proxy sem estado | moderate | yes |
| TD-03 | Stack do front | A | A. TS + React + Vite + PWA + Router + Query + Tailwind | hard | yes |
| TD-04 | Acesso a dados e schema | A | A. supabase-js + migrações SQL | moderate | no |
| TD-05 | Funções `/api` | A | A. Node 24, uma por responsabilidade, adaptadores | moderate | no |
| TD-06 | Isolamento por conta | A | A. Dono + RLS | hard | yes |
| TD-07 | Escolhas do usuário | A | A. Dados da conta | easy | no |
| TD-08 | Datas e fuso | A | A. UTC + fuso do aparelho; precisão + valor | moderate | no |
| TD-09 | Dados externos | A | A. Ids guardados; capa por link | easy | no |
| TD-10 | Autenticação e sessão | A | A. Supabase Auth + Google | hard | yes |
| TD-11 | Lista de contas autorizadas | A | A. Tabela + auth hook (fallback B) | moderate | no |
| TD-12 | Assincronia | A | A. Sem filas, workers, tempo real | moderate | no |
| TD-13 | Segredos e configuração | A | A. Chaves só na Vercel; sem service_role | easy | no |
| TD-14 | Erros e logs | A | A. Status por fonte; logs da Vercel | easy | no |
| TD-15 | Carga de dados no app | A | A. Coleção inteira; filtro no aparelho | moderate | no |
| TD-16 | Entrega | A | A. Vercel Hobby + Supabase Free | moderate | no |
| TD-17 | Pausa do Supabase gratuito | A | A. Cron diário da Vercel | easy | no |
