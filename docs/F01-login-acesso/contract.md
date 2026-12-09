# Contract: F01 Login e acesso

## Prerequisites

**Runtime:** Windows com Docker rodando; Node 24 e npm 11; Chromium do Playwright. Pilha Supabase local `savepoint` e app subidos por `npm run env:start`, com o hook `before_user_created` ligado.
**Data:**
- `SEED_USER`: `dev@savepoint.local` / `savepoint-dev`, criado pelo seed e presente na lista de contas autorizadas.
- `LISTED_EMAIL`: um e-mail novo, inserido em `private.authorized_emails` pelo teste e removido no fim, sem conta ainda.
- `UNLISTED_EMAIL`: um e-mail novo, fora da lista e sem conta.
- `ACCOUNT_A`, `ACCOUNT_B`: duas contas criadas pela factory `createTestUser` (registradas na lista e apagadas no fim), cada uma com um cliente `supabase-js` logado com a chave pública.
- `PREFS_A`: a linha de `account_preferences` de `ACCOUNT_A`, inserida por ela sem informar `user_id`.
- `OWNER_EMAIL`: o e-mail Google do dono, inserido na lista da nuvem pelo SQL do roteiro.
- `OTHER_GOOGLE`: uma conta Google qualquer, fora da lista da nuvem.
**Files:** `docs/F01-login-acesso/cloud-setup.md` (o roteiro de nuvem). Usado por: MAN-CLOUD-01, MAN-CLOUD-02, MAN-CLOUD-03, MAN-CLOUD-04.
**Configuration:** `.env.local` gerado pelo `env:start`, com `VITE_LOCAL_PASSWORD_LOGIN=true`. `APP_URL` = URL impressa pelo `env:start` (padrão `http://127.0.0.1:5173`). `SUPABASE_URL` = API do Supabase local do `.env.local`. `PREVIEW_URL` = URL do deploy de preview da Vercel da branch `f01-login-acesso`, configurado pelo roteiro (sem `VITE_LOCAL_PASSWORD_LOGIN`).
**External:** nenhuma fonte externa nos itens locais. Os itens MAN-CLOUD-* usam o Supabase da nuvem, o Google e a Vercel, configurados pelo usuário com o roteiro.

## Gates

- **check**: `npm run check`. Typecheck, lint sem warnings, camadas, knip, unit, integração, e2e e build passam.
- **kit check**: `node .claude/check.mjs`. Gates, segredos, dependências e as regras R1–R3 (cada uma com testes que percebem quando o código quebra).

## Coverage

| Requirement | Source | Items |
|---|---|---|
| Sem login, nenhuma tela além da de entrada e nenhum dado ficam acessíveis. | PRD | UI-ACCESS-01, SVC-ISO-04 |
| "Entrar com Google" com a conta autorizada abre o app; com outra conta Google mostra "Acesso não autorizado" e nenhum dado. | PRD | UI-LOGIN-01, UI-LOGIN-02, SVC-ALLOW-01, SVC-ALLOW-02, MAN-CLOUD-01, MAN-CLOUD-02 |
| A lista de contas autorizadas começa só com a conta do dono. | PRD | SVC-ALLOW-05, MAN-CLOUD-03 |
| Fechar e reabrir o app mantém a sessão, sem pedir login. | PRD | E2E-SESSION-01 |
| "Sair" nas Configurações encerra a sessão e volta à tela de entrada. | PRD | E2E-LOGOUT-01 |
| Todo dado gravado fica ligado à conta que o cadastrou; uma conta não consegue ler nem alterar dados de outra, nem por chamada direta ao banco. | PRD | SVC-OWNER-01, SVC-OWNER-02, SVC-ISO-01, SVC-ISO-02, SVC-ISO-03 |
| R1 só entra quem está na lista; fora da lista não é criada e vê "Acesso não autorizado" | spec 3 | SVC-ALLOW-01, SVC-ALLOW-02, SVC-ALLOW-03, UI-LOGIN-02 |
| R2 cada conta só lê, altera e apaga o seu; sem login, nada | spec 3 | SVC-ISO-01, SVC-ISO-02, SVC-ISO-03, SVC-ISO-04, SVC-ISO-05 |
| R3 dado gravado ligado à conta que gravou | spec 3 | SVC-OWNER-01, SVC-OWNER-02 |
| S1 lista em `private`, inalcançável por `anon` e `authenticated` | spec 3 | SVC-ALLOW-04 |
| S2 hook permite da lista, recusa com 403 `not_authorized` | spec 3 | SVC-ALLOW-01, SVC-ALLOW-02 |
| S3 migração vazia, seed só `dev@savepoint.local`, dono por SQL na nuvem | spec 3 | SVC-ALLOW-05, MAN-CLOUD-03 |
| S4 hook ligado no local e na nuvem | spec 3 | SVC-ALLOW-02, MAN-CLOUD-02 |
| S5 `account_preferences` com dono | spec 3 | SVC-OWNER-01, SVC-GUARD-01 |
| S6 convenção de dono em toda tabela de `public`, teste estrutural | spec 3 | SVC-GUARD-01, SVC-GUARD-02 |
| S7 guarda de rotas, sem requisição de dados sem sessão | spec 3 | UI-ACCESS-01, UI-ACCESS-02 |
| S8 "Entrar com Google" inicia OAuth Google (PKCE) voltando ao app | spec 3 | UI-LOGIN-01 |
| S9 erro de volta: "Acesso não autorizado" ou erro genérico | spec 3 | UI-LOGIN-02, UI-LOGIN-03 |
| S10 formulário de senha só com a variável local | spec 3 | UI-LOGIN-04, UI-LOGIN-05, UI-LOGIN-06, MAN-CLOUD-01 |
| S11 tela provisória "Backlog" depois do login | spec 3 | UI-LOGIN-04 |
| S12 sessão persistente, "Carregando…" sem a tela de entrada | spec 3 | E2E-SESSION-01, E2E-SESSION-02 |
| S13 sessão expirada volta à entrada com mensagem | spec 3 | E2E-SESSION-03 |
| S14 Configurações com "Sair" e cartão "Ambiente" | spec 3 | E2E-LOGOUT-01, UI-SETTINGS-01 |
| S15 só componentes base, pt-BR, 390×844 sem rolagem, sem erro no console | spec 3 | UI-LAYOUT-01; aparência: MAN-CLOUD-01 (subjetivo, conferência humana) |
| S16 factory registra e-mail na lista e espera o Auth | spec 3 | — (motivo: infraestrutura de teste; exercida por todos os itens SVC-OWNER/SVC-ISO e conferida pela revisão) |
| S17 roteiro de nuvem completo | spec 3 | MAN-CLOUD-01, MAN-CLOUD-02, MAN-CLOUD-03, MAN-CLOUD-04 |
| S18 conferência na nuvem (dono entra sem erro de CSP, outra conta barrada e não criada, lista só com o dono, senha recusada) | spec 3 | MAN-CLOUD-01, MAN-CLOUD-02, MAN-CLOUD-03, MAN-CLOUD-04 |

## Service (banco e Auth na pilha local)
**How to verify:** `supabase-js` com a chave pública contra o `SUPABASE_URL` local (contas da factory) e SQL via `pg` no banco local; testes em `tests/integration/`.

### Lista de contas autorizadas

#### `SVC-ALLOW-01`: e-mail da lista cria a conta
- given: `LISTED_EMAIL` na lista, sem conta
- when: um cliente anônimo chama `auth.signUp` com `LISTED_EMAIL` e uma senha
- then:
  - a chamada não devolve erro e devolve um usuário com esse e-mail
  - existe uma linha em `auth.users` com esse e-mail

#### `SVC-ALLOW-02`: e-mail fora da lista é recusado e não deixa conta
- given: `UNLISTED_EMAIL`, sem conta
- when: um cliente anônimo chama `auth.signUp` com `UNLISTED_EMAIL`
- then:
  - a chamada devolve erro com status 403 e mensagem contendo `not_authorized`
  - não existe linha em `auth.users` com esse e-mail

#### `SVC-ALLOW-03`: comparação sem diferenciar maiúsculas
- given: `LISTED_EMAIL` na lista (em minúsculas), sem conta
- when: `auth.signUp` com `LISTED_EMAIL` escrito com letras maiúsculas
- then:
  - a chamada não devolve erro e a conta é criada

#### `SVC-ALLOW-04`: a lista é inalcançável para as contas e o anônimo
- given: `ACCOUNT_A` logada; um cliente anônimo
- when: cada um tenta ler e inserir em `authorized_emails`, pela API (schema `private`) e por SQL com o papel `anon` e com o papel `authenticated`
- then:
  - a API recusa o acesso ao schema `private` para os dois
  - o SQL com `anon` e com `authenticated` falha por falta de permissão
  - a lista continua com o mesmo conteúdo

#### `SVC-ALLOW-05`: a lista começa só com a conta do seed no local
- given: banco recém-recriado por `npm run env:reset`
- when: consulta `select email from private.authorized_emails` como dono do banco
- then:
  - o resultado é exatamente `dev@savepoint.local`
  - nenhuma migração em `supabase/migrations/` insere e-mail na lista

### Dono do dado

#### `SVC-OWNER-01`: gravar sem dono liga à conta logada
- given: `ACCOUNT_A` logada, sem linha em `account_preferences`
- when: `ACCOUNT_A` insere em `account_preferences` sem informar `user_id`
- then:
  - a inserção é aceita
  - a linha gravada tem `user_id` igual ao id de `ACCOUNT_A`

#### `SVC-OWNER-02`: gravar com o dono de outra conta é recusado
- given: `ACCOUNT_A` e `ACCOUNT_B` logadas; `ACCOUNT_B` sem linha
- when: `ACCOUNT_A` insere em `account_preferences` com `user_id` = id de `ACCOUNT_B`
- then:
  - a inserção é recusada por violação de política (RLS)
  - não existe linha com o `user_id` de `ACCOUNT_B`

### Isolamento por conta
**Shared given:** `PREFS_A` existe; `ACCOUNT_B` logada.

#### `SVC-ISO-01`: uma conta não lê dados de outra
- when: `ACCOUNT_B` lê `account_preferences` filtrando pelo `user_id` de `ACCOUNT_A`
- then:
  - o resultado é vazio

#### `SVC-ISO-02`: uma conta não altera dados de outra
- when: `ACCOUNT_B` faz `update` em `account_preferences` onde `user_id` = id de `ACCOUNT_A` (mudando `updated_at`)
- then:
  - nenhuma linha é afetada
  - `PREFS_A`, lida por `ACCOUNT_A`, continua com o `updated_at` original

#### `SVC-ISO-03`: uma conta não apaga dados de outra
- when: `ACCOUNT_B` faz `delete` em `account_preferences` onde `user_id` = id de `ACCOUNT_A`
- then:
  - `PREFS_A` continua existindo quando lida por `ACCOUNT_A`

#### `SVC-ISO-04`: sem login, nenhum dado
- when: um cliente anônimo (chave pública, sem sessão) lê `account_preferences`
- then:
  - a leitura é recusada ou volta vazia, sem nenhuma linha de `PREFS_A`

#### `SVC-ISO-05`: a conta lê e altera o próprio dado
- when: `ACCOUNT_A` lê e depois altera `updated_at` da sua linha
- then:
  - a leitura devolve `PREFS_A`
  - a alteração afeta 1 linha

### Convenção das tabelas

#### `SVC-GUARD-01`: toda tabela de `public` segue a convenção
- given: banco local com todas as migrações
- when: o teste estrutural varre o catálogo de `public`
- then:
  - toda tabela tem RLS ligado
  - toda tabela tem `user_id uuid not null` com padrão `auth.uid()` e FK para `auth.users` com `on delete cascade`
  - toda política de toda tabela é só `to authenticated`
  - `anon` não tem nenhum privilégio de tabela
  - `account_preferences` está entre as tabelas varridas

#### `SVC-GUARD-02`: o teste estrutural aponta uma tabela fora do padrão
- given: um banco descartável com as migrações e uma tabela extra em `public` sem RLS e sem `user_id`
- when: o mesmo teste estrutural roda nesse banco
- then:
  - ele falha nomeando a tabela extra

## UI
**How to verify:** Playwright (Chromium) no `APP_URL` do `env:start`; os itens de página isolada podem ser provados também por teste de componente.

### Acesso sem login

#### `UI-ACCESS-01`: sem sessão, só a tela de entrada
- given: navegador sem sessão guardada
- when: abre `/`, depois `/configuracoes`, depois `/rota-que-nao-existe`
- then:
  - em todos, a URL fica em `/entrar` e aparece o título "SavePoint" com o botão "Entrar com Google"
  - não aparece "Backlog", "Configurações" nem "Sair"
  - nenhuma requisição a `/rest/v1/` é feita

#### `UI-ACCESS-02`: com sessão, a entrada leva ao app
- given: `SEED_USER` logado
- when: abre `/entrar`, depois `/rota-que-nao-existe`
- then:
  - nos dois, a URL vai para `/` e aparece o título "Backlog"

### Entrada

#### `UI-LOGIN-01`: "Entrar com Google" inicia o OAuth do Google
- given: tela de entrada, sem sessão
- when: clica em "Entrar com Google"
- then:
  - o navegador vai para `<SUPABASE_URL>/auth/v1/authorize` com `provider=google`
  - a URL leva `redirect_to` apontando para a origem do app
  - a URL leva o desafio PKCE (`code_challenge`)

#### `UI-LOGIN-02`: volta do Google barrada pelo hook mostra "Acesso não autorizado"
- given: sem sessão
- when: abre `/entrar` com os parâmetros de erro que o Supabase Auth produz quando o hook recusa (descrição contendo `not_authorized`)
- then:
  - aparece "Acesso não autorizado"
  - o botão "Entrar com Google" continua disponível
  - não aparece "Backlog" e nenhuma requisição a `/rest/v1/` é feita

#### `UI-LOGIN-03`: outro erro na volta mostra a mensagem genérica
- given: sem sessão
- when: abre `/entrar` com parâmetros de erro sem o marcador (ex.: `error=server_error`)
- then:
  - aparece "Não foi possível entrar. Tente de novo."
  - não aparece "Acesso não autorizado"

#### `UI-LOGIN-04`: login local com senha abre o app na tela Backlog
- given: `VITE_LOCAL_PASSWORD_LOGIN=true`; sem sessão
- when: preenche "E-mail" e "Senha" com `SEED_USER` e clica em "Entrar com senha"
- then:
  - a URL vai para `/`
  - aparece o título "Backlog", o texto "Nenhum jogo ainda." e o link "Configurações"

#### `UI-LOGIN-05`: senha errada mostra erro e fica na entrada
- given: `VITE_LOCAL_PASSWORD_LOGIN=true`; sem sessão
- when: preenche `dev@savepoint.local` com uma senha errada e clica em "Entrar com senha"
- then:
  - aparece "E-mail ou senha incorretos."
  - a URL continua em `/entrar`

#### `UI-LOGIN-06`: sem a variável, o formulário de senha não existe
- given: `VITE_LOCAL_PASSWORD_LOGIN` ausente
- when: a tela de entrada é exibida
- then:
  - "Entrar com Google" aparece
  - não existem os campos "E-mail" e "Senha" nem o botão "Entrar com senha"
- notes: provado por teste de componente com o env desligado; na nuvem, também em MAN-CLOUD-01.

### Configurações

#### `UI-SETTINGS-01`: Configurações mostra Sair e o estado do ambiente
- given: `SEED_USER` logado, banco no ar
- when: clica em "Configurações" na tela Backlog
- then:
  - a URL vai para `/configuracoes` e aparece o título "Configurações"
  - aparece o botão "Sair"
  - o cartão "Ambiente" mostra app ok e banco ok

### Layout

#### `UI-LAYOUT-01`: telas sem rolagem horizontal e sem erro no console
- given: viewport 390×844
- when: abre a tela de entrada, entra com `SEED_USER` e abre Configurações
- then:
  - nenhuma das três telas tem rolagem horizontal
  - não aparece erro no console nem erro de página

## E2E
**How to verify:** Playwright no `APP_URL`, com o login feito pelo formulário local (helper de `tests/support/`).

### Sessão

#### `E2E-SESSION-01`: fechar e reabrir mantém a sessão
- given: `SEED_USER` entrou pelo formulário; o estado do navegador (`storageState`) foi guardado e a página fechada
- when: um novo contexto com o mesmo estado abre `/`
- then:
  - aparece o título "Backlog" sem passar pela tela de entrada
  - nenhum formulário de login é mostrado

#### `E2E-SESSION-02`: restaurar a sessão não mostra a tela de entrada
- given: estado do navegador com sessão válida de `SEED_USER`
- when: abre `/` e observa a página desde o primeiro desenho até o título "Backlog"
- then:
  - o botão "Entrar com Google" nunca aparece nesse intervalo
  - "Carregando…" pode aparecer antes do título "Backlog"

#### `E2E-SESSION-03`: sessão expirada volta à entrada com mensagem
- given: estado do navegador com a sessão de `SEED_USER` adulterada (token de acesso vencido e token de renovação inválido)
- when: abre `/`
- then:
  - a URL vai para `/entrar`
  - aparece "Sua sessão expirou. Entre de novo."
  - não aparece "Backlog"

### Sair

#### `E2E-LOGOUT-01`: Sair encerra a sessão e volta à entrada
- given: `SEED_USER` logado em `/configuracoes`
- when: clica em "Sair"
- then:
  - a URL vai para `/entrar` e aparece "Entrar com Google", sem mensagem de erro ou de sessão expirada
  - a sessão guardada no navegador foi apagada
  - abrir `/` de novo mostra a tela de entrada

## Manual (nuvem)
**How to verify:** o usuário segue `docs/F01-login-acesso/cloud-setup.md` e confere no `PREVIEW_URL` e no painel do Supabase, durante a conferência humana.

#### `MAN-CLOUD-01`: o dono entra com Google na nuvem
- given: roteiro aplicado; `OWNER_EMAIL` na lista da nuvem
- when: no `PREVIEW_URL`, clica em "Entrar com Google" e escolhe a conta `OWNER_EMAIL`
- then:
  - o app abre na tela Backlog
  - o console não mostra erro de CSP (dívida TD-F00-02)
  - a tela de entrada não mostra o formulário de senha
  - fechar e reabrir a aba entra direto
- notes: subjetivo (aparência das telas): conferência humana.

#### `MAN-CLOUD-02`: outra conta Google é barrada e não é criada (TD-11 validada)
- given: roteiro aplicado, com o hook ligado no painel
- when: no `PREVIEW_URL`, clica em "Entrar com Google" e escolhe `OTHER_GOOGLE`
- then:
  - a tela de entrada mostra "Acesso não autorizado"
  - `OTHER_GOOGLE` não aparece em Authentication > Users do painel

#### `MAN-CLOUD-03`: a lista da nuvem tem só o dono
- given: roteiro aplicado
- when: no SQL Editor do painel, `select email from private.authorized_emails`
- then:
  - o resultado é só `OWNER_EMAIL`

#### `MAN-CLOUD-04`: login por senha desligado na nuvem
- given: roteiro aplicado
- when: tenta um cadastro por e-mail e senha contra o Supabase da nuvem (pelo comando do roteiro)
- then:
  - a chamada é recusada (provedor de e-mail desligado)
