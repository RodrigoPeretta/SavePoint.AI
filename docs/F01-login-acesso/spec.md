# Spec: F01 Login e acesso

_PRD: docs/PRD.md#f01. Decisões: architecture/TD-06, TD-10, TD-11, TD-13; login-acesso/TD-01, TD-02; project-base/TD-07, TD-13. Depende de: F00._

## 1. Visão geral

A F01 coloca o app atrás do login com Google (Supabase Auth) e garante no banco que cada conta só vê e altera o que é seu. A lista de contas autorizadas é uma tabela num schema não exposto pela API, conferida por um auth hook "before user created": uma conta fora da lista nunca é criada (architecture/TD-11). A F01 cria a primeira tabela com dono (`account_preferences`), seguindo a convenção que toda tabela futura repete (login-acesso/TD-01), e um teste estrutural que impede uma tabela de `public` de fugir dela.

No app, entram a tela de entrada, a guarda de rotas, uma tela provisória "Backlog" como destino depois do login e uma tela provisória de Configurações com "Sair". A F02 troca as duas telas provisórias pela navegação definitiva. Para desenvolvimento, testes e avaliador, a tela de entrada tem um formulário de e-mail e senha que só aparece no ambiente local (login-acesso/TD-02).

A prova com o Google de verdade, a validação do hook no plano gratuito (TD-11) e a conferência da CSP (dívida TD-F00-02) acontecem na nuvem, seguindo o roteiro `docs/F01-login-acesso/cloud-setup.md`, durante a conferência humana.

Componentes tocados: App PWA (telas, dados), Supabase Auth (hook), Supabase Postgres (schema `private`, primeira tabela com dono), ambiente local (`config.toml`, seed, `env:start`), infraestrutura de testes (factory).

## 2. Escopo

**Incluído:**
- Tela de entrada `/entrar`, guarda de rotas, tela provisória "Backlog" em `/`, Configurações provisória em `/configuracoes` com "Sair".
- Login com Google (OAuth do Supabase), sessão persistente, renovação automática, sessão expirada, sair.
- Formulário de e-mail e senha só no local (`VITE_LOCAL_PASSWORD_LOGIN`).
- Lista de contas autorizadas (`private.authorized_emails`) e a função do hook, por migração; hook ligado no `supabase/config.toml` local; seed local com `dev@savepoint.local`.
- Tabela `public.account_preferences` com dono e RLS, sem colunas de produto.
- Teste estrutural de dono e RLS em `public`.
- Factory de testes: registra o e-mail na lista antes de criar a conta e espera o Auth ficar pronto (dívida TD-F00-01).
- Roteiro de nuvem `docs/F01-login-acesso/cloud-setup.md` e a conferência na nuvem (dívida TD-F00-02, validação de TD-11).

**Excluído:**
- Conferência do token da sessão nas funções `/api` (F03, primeira função que precisa dela).
- Tela de gestão da lista de contas (fora da v1, PRD §6).
- Navegação inferior, tema, PWA e as demais opções de Configurações (F02). Colunas de preferência, como Som (F02).

## 3. Requisitos

**Regras de negócio** (as mesmas de `docs/rules.md`; os testes levam o número):
- **R1** Só entra no app quem tem o e-mail na lista de contas autorizadas (comparado sem diferenciar maiúsculas e minúsculas); uma conta Google fora da lista não é criada e vê "Acesso não autorizado".
- **R2** Cada conta só lê, altera e apaga os próprios dados, também por chamada direta ao banco; sem login, nenhum dado é acessível.
- **R3** Todo dado gravado fica ligado à conta que o gravou: gravado sem dono, o dono é a conta logada; gravado com o dono de outra conta, é recusado.

**Outros requisitos:**

Banco e Auth
- **S1** A lista de contas autorizadas é `private.authorized_emails` (e-mail em minúsculas, único). O schema `private` não é exposto pela API do Supabase, e `anon` e `authenticated` não têm privilégio nele.
- **S2** A função do hook (`private.before_user_created_hook`) recebe o evento do Supabase Auth e devolve "permitido" quando o e-mail (com `lower` e `trim`) está na lista, ou um erro HTTP 403 com a mensagem `not_authorized`, que o app usa como marcador, quando não está. Só o papel `supabase_auth_admin` executa a função.
- **S3** A migração cria a lista vazia. O seed local insere só `dev@savepoint.local`. Na nuvem, o e-mail do dono entra por SQL no painel (roteiro), nunca em arquivo versionado (o repositório é público).
- **S4** O hook fica ligado na pilha local (`supabase/config.toml`, `[auth.hook.before_user_created]`) e, na nuvem, pelo painel (roteiro).
- **S5** `public.account_preferences`: uma linha por conta, com `user_id` como chave primária na convenção de login-acesso/TD-01, e `created_at`/`updated_at`. Não tem colunas de produto.
- **S6** Toda tabela de `public` segue login-acesso/TD-01: RLS ligado; coluna `user_id` não nula, com padrão `auth.uid()` e FK para `auth.users` com `on delete cascade`; políticas só para `authenticated`; nenhum privilégio de tabela para `anon`. Um teste estrutural varre o catálogo e falha nomeando a tabela fora do padrão.

App
- **S7** Sem sessão, qualquer rota (`/`, `/configuracoes`, uma rota desconhecida) mostra a tela de entrada em `/entrar`, e o app não faz nenhuma requisição de dados (`/rest/v1/`). Com sessão, `/entrar` leva para `/`, e uma rota desconhecida também leva para `/`.
- **S8** A tela de entrada mostra o título "SavePoint" e o botão "Entrar com Google", que inicia o OAuth do Supabase com o provedor `google` (fluxo PKCE), voltando para a origem do app.
- **S9** Na volta do Google com erro: se a descrição contém o marcador `not_authorized`, a tela de entrada mostra "Acesso não autorizado". Qualquer outro erro mostra "Não foi possível entrar. Tente de novo." Nos dois casos, o botão "Entrar com Google" continua disponível e nenhum dado aparece.
- **S10** Com `VITE_LOCAL_PASSWORD_LOGIN=true`, a tela de entrada mostra também um formulário "E-mail" / "Senha" com o botão "Entrar com senha". Com credenciais certas, abre o app. Com erradas, mostra "E-mail ou senha incorretos." e continua na entrada. Sem a variável, o formulário não existe na página. O `env:start` grava a variável como `true` no `.env.local`, e o `.env.example` a documenta.
- **S11** Depois do login, o app abre em `/`, a tela provisória com o título "Backlog", um estado vazio ("Nenhum jogo ainda.") e um link "Configurações".
- **S12** Sessão persistente: fechar e reabrir o app com a sessão guardada entra direto na tela Backlog. Enquanto a sessão é restaurada, aparece "Carregando…", e a tela de entrada não aparece.
- **S13** Sessão expirada (a sessão guardada não pode ser renovada): o app volta para a tela de entrada com a mensagem "Sua sessão expirou. Entre de novo."
- **S14** A tela Configurações (`/configuracoes`) tem o título "Configurações", o botão "Sair" e o cartão "Ambiente" (o estado de app e banco que a F00 mostrava na página inicial). "Sair" encerra a sessão, apaga a sessão guardada e volta para a tela de entrada sem mensagem. Voltar para `/` depois disso mostra a tela de entrada.
- **S15** As telas da F01 usam só os componentes base e os tokens de `src/ui/`, com textos em pt-BR. No celular (390×844) não têm rolagem horizontal, e não aparece erro no console.

Testes e nuvem
- **S16** A factory `createTestUser` registra o e-mail da conta na lista antes de criá-la, remove-o no fim e, antes de criar, espera o Auth local responder (dívida TD-F00-01).
- **S17** O roteiro `docs/F01-login-acesso/cloud-setup.md` cobre: projeto Supabase, migrações, provedor Google (cliente OAuth), hook ligado, provedor de e-mail e senha desligado, Site URL e URLs de redirecionamento (produção e previews da Vercel), SQL do e-mail do dono, como revogar uma conta (apagar o usuário), projeto na Vercel com as variáveis, e o que conferir.
- **S18** Na nuvem (preview da Vercel): a conta do dono entra e vê a tela Backlog sem erro de CSP no console; outra conta Google vê "Acesso não autorizado" e não aparece em Authentication > Users; a lista contém só o e-mail do dono; o cadastro por e-mail e senha é recusado.

## 4. Design

**Componentes**
- `src/data/auth.ts`: a única porta do app para o Supabase Auth. Expõe o hook de estado da sessão, com os estados restaurando, sem sessão, com sessão e expirada. Expõe também as ações entrar com Google, entrar com senha e sair (com a mutação de sair separando "saiu" de "expirou"), e uma função que lê o erro da URL de volta e devolve `'not-authorized' | 'failed' | null`. As páginas nunca chamam `supabase` direto (guideline).
- `src/data/supabase.ts`: o cliente passa a usar `flowType: 'pkce'`, com a sessão persistida no armazenamento do navegador (padrão).
- `src/data/env.ts`: `VITE_LOCAL_PASSWORD_LOGIN` opcional (`'true'` liga; ausente ou outro valor desliga), mais um helper exportado para a página consultar.
- `src/app/router.tsx` e um componente de guarda em `src/app/` (ex.: `RequireSession.tsx`): rotas `/entrar` (pública) e `/`, `/configuracoes` (protegidas); a rota curinga redireciona.
- `src/pages/login/LoginPage.tsx`: tela de entrada (S8–S10, S13).
- `src/pages/home/HomePage.tsx`: vira a tela provisória "Backlog" (S11). Continua sendo o arquivo de referência "Página" da guideline.
- `src/pages/settings/SettingsPage.tsx`: Configurações provisória (S14), com o cartão "Ambiente" (`useHealth`) vindo da página inicial.

**Dados**
- Migração `supabase/migrations/<ts>_authorized_accounts.sql`: `create schema private`; `private.authorized_emails (email text primary key check (email = lower(email)), created_at timestamptz not null default now())`; função `private.before_user_created_hook(event jsonb) returns jsonb`; `grant usage` no schema e `select` na tabela para `supabase_auth_admin`; `revoke` de `public`, `anon` e `authenticated`.
- Migração `supabase/migrations/<ts>_account_preferences.sql`: `public.account_preferences (user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade, created_at timestamptz not null default now(), updated_at timestamptz not null default now())`, RLS e as quatro políticas de login-acesso/TD-01, `revoke all ... from anon`.
- `supabase/seed.sql`: insere `dev@savepoint.local` na lista.
- `supabase/config.toml`: `[auth.hook.before_user_created] enabled = true`, `uri = "pg-functions://postgres/private/before_user_created_hook"`.
- `src/data/database.types.ts` regenerado (`npm run db:types`).

**Interfaces**
- Volta do OAuth: o Supabase redireciona para a origem do app com `?code=` (sucesso, PKCE) ou com os parâmetros de erro (`error`, `error_code`, `error_description`). O desenvolvedor confirma na pilha local o formato exato que o hook produz (pelo cadastro por e-mail, que devolve a mesma mensagem) e a fonte do Supabase Auth. O app classifica a resposta pelo marcador `not_authorized` na descrição (S9).
- Nenhuma função `/api` nova ou alterada.

**Decisões aplicadas**
- architecture/TD-10: Supabase Auth com Google, sessão padrão renovada sozinha.
- architecture/TD-11: tabela + hook. A alternativa B só entra se o hook não funcionar; nesse caso a fase 1 para e pergunta.
- architecture/TD-06 e login-acesso/TD-01: convenção de dono e teste estrutural.
- architecture/TD-13: só a chave pública no app; a chave admin da pilha local só em `tests/support/`.
- login-acesso/TD-02: formulário de senha só no local.

## 5. Estratégia de testes

- **Integração (`tests/integration/`, pilha local via `supabase-js` e `pg`)**:
  - R1: cadastro por e-mail (`auth.signUp`) com e-mail da lista cria a conta; fora da lista é recusado com `not_authorized` e não deixa linha em `auth.users`; com maiúsculas diferentes de um e-mail da lista é aceito.
  - S1: a lista não é alcançável por `anon` nem por `authenticated`, nem pela API nem por SQL com esses papéis.
  - R2/R3: duas contas da factory contra `account_preferences` (ler, alterar e apagar a linha da outra; inserir sem dono; inserir com o dono da outra; anônimo lendo).
  - S6: o teste estrutural no catálogo do banco local, mais uma prova de que ele morde (uma tabela temporária fora do padrão, num banco descartável, é apontada pelo nome).
  - Os testes de regra levam o número no nome (`'R1: ...'`).
- **Unit (Vitest + Testing Library)**: classificação do erro de volta (S9); `LoginPage` com e sem a variável (S10); guarda de rotas com a sessão simulada (S7).
- **E2E (Playwright, app do `env:start`)**: entrada sem sessão, login pelo formulário local com `dev@savepoint.local`, sessão persistente (novo contexto com o mesmo `storageState`), sessão expirada (sessão guardada adulterada: token de acesso vencido e token de renovação inválido), sair, URL de volta com erro, sem rolagem horizontal a 390×844 e sem erro no console. Um helper em `tests/support/` faz o login pelo formulário, para as próximas features reusarem. O e2e da página inicial da F00 (`tests/e2e/home.spec.ts`) é adaptado: `/` agora exige login.
- **Risco alto (permissões):** depois dos testes, o orquestrador dispara o `checker` com R1–R3 (rules-format, "High risk").
- **Só avaliador / conferência humana:** os itens MAN-CLOUD-* (nuvem, Google real).

## 6. Premissas e escolhas locais

- O destino do login é a tela provisória "Backlog" em `/`, mantendo o arquivo `HomePage.tsx`, referência da guideline. O cartão "Ambiente" vai para Configurações, para continuar visível sem ser a primeira tela.
- E-mails da lista são comparados com `lower(trim(...))`; a tabela só aceita e-mails em minúsculas.
- Tirar um e-mail da lista não derruba uma conta que já existe (o hook só atua na criação). Para revogar, apaga-se o usuário no painel (roteiro). Na v1 só existe o dono.
- A sessão expirada é detectada quando havia uma sessão guardada e a renovação falha sem o usuário ter clicado em "Sair".
- Fluxo PKCE no OAuth (padrão recomendado para SPA; o erro volta na query string).
- A lista e o hook ficam no schema `private`, para não cair na regra "toda tabela de `public` tem dono" e não serem expostos pela API.
- Se a Supabase CLI 3.5 não ligar o hook `before_user_created` na pilha local, a fase 1 para e o desenvolvedor pergunta (TD-11, alternativa B), em vez de contornar.
- A F01 só pode ir para `done` depois que o usuário rodar o roteiro de nuvem e conferir os itens MAN-CLOUD-*.

## As built

- Plano seguido em 5 fases (c86ae30, 2cc5578, d9f835f, eb1c3bb, 56c5c81); nenhum ciclo de correção depois da avaliação e da revisão.
- 62ef900: as telas usam o componente novo `src/ui/TextLink.tsx` em vez de classes Tailwind cruas (exigência do CLI-REPO-06 no gate completo).
- O hook `before_user_created` funcionou na pilha local (403 `not_authorized`) e na nuvem, no plano gratuito, como função do schema `private`; TD-11 validada na alternativa A.
- Ruling: chave de sessão fixa `sb-savepoint-auth-token` (`src/data/supabase.ts`), para detectar "sessão expirada" lendo o armazenamento antes de o cliente restaurar; trocar a chave desloga as sessões existentes uma vez.
- Ruling: "expirada" = havia sessão guardada e `INITIAL_SESSION` veio vazia, ou `SIGNED_OUT` sem clicar em "Sair"; uma sessão guardada corrompida também mostra a mensagem de expirada.
- Ruling: a guarda repassa a `/entrar` só `error`, `error_code` e `error_description`; os outros parâmetros da volta do OAuth caem nesse redirecionamento.
- Dívida: TD-F01-01 (bundle de 660 kB, scheduled F02); TD-F01-02 (`readReturnError` sem teste unitário direto, accepted).
- Verificação humana: aprovada em 2026-12-09 com MAN-CLOUD-01..04 conferidos na preview; o roteiro `cloud-setup.md` foi corrigido com os tropeços do setup (`db push --remote`, tipo de chave, Redeploy das `VITE_*`, Vercel Toolbar).
