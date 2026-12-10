# Roteiro de nuvem: F01 Login e acesso

Configuração do Supabase da nuvem, do Google e da Vercel para o login com Google e a lista de contas autorizadas (spec S17), seguida da conferência dos itens MAN-CLOUD-01 a MAN-CLOUD-04 (S18). Quem executa é o dono do projeto: os comandos que mexem na nuvem (`supabase link`, `supabase db push`) ficam fora das permissões do agente.

O repositório é público. **Nenhum e-mail, chave secreta ou id de projeto entra em arquivo versionado**: tudo abaixo fica no painel do Supabase, no Google Cloud ou nas variáveis da Vercel.

Marcadores usados no roteiro:
- `<ref>`: o id do projeto Supabase (aparece na URL do painel e em `https://<ref>.supabase.co`).
- `<app>`: o domínio de produção na Vercel, como aparece em **Settings > Domains** do projeto (não use um nome inventado: um `*.vercel.app` que não é seu pode ser o projeto de outra pessoa).
- `<slug>`: o sufixo das URLs de preview da Vercel (o nome da conta ou do time; uma preview tem a forma `https://<projeto>-<hash>-<slug>.vercel.app`).
- `<seu e-mail>`: o e-mail da conta Google do dono.

## 1. Projeto Supabase

1. Em https://supabase.com/dashboard, crie um projeto (plano gratuito, região mais próxima). Guarde a senha do banco num gerenciador de senhas.
2. Em **Project Settings > API Keys**, anote a **Project URL** (`https://<ref>.supabase.co`) e a chave pública: a **anon / public** (aba *Legacy API Keys*, começa com `eyJ`) ou a **Publishable key** (`sb_publishable_...`). Nunca a `service_role` nem a **Secret key** (`sb_secret_...`): não são usadas em lugar nenhum (architecture/TD-13), e o Supabase recusa chave secreta vinda do navegador com 401 na troca do código do login.
3. Em **Project Settings > API > Data API**, confira que **Exposed schemas** tem só `public` e `graphql_public`. O schema `private` **não** pode estar na lista (S1).

## 2. Migrações

No terminal, na raiz do repositório, com a branch `f01-login-acesso` (ou a de integração, depois do merge):

```sh
npx supabase login
npx supabase link --project-ref <ref>
npx supabase db push --remote
```

- `<ref>` é só o id (20 letras), sem `https://` nem `.supabase.co`.
- Sem `--remote`, o `db push` vai para o banco **local** ("Target: local stack") e responde "Local database is up to date" sem tocar na nuvem.

- `db push` aplica `supabase/migrations/` (saúde, lista de contas autorizadas e `account_preferences`).
- **Não** use `--include-seed`: o seed cria o usuário de teste `dev@savepoint.local` com senha e só vale para o ambiente local.
- Depois do push, em **Database > Schemas** deve existir o schema `private`, com a tabela `authorized_emails` vazia e a função `before_user_created_hook`.

## 3. Cliente OAuth no Google Cloud

1. Em https://console.cloud.google.com, crie (ou escolha) um projeto.
2. **APIs & Services > OAuth consent screen**: tipo *External*; nome do app "SavePoint"; e-mail de suporte = `<seu e-mail>`. Enquanto o app estiver em modo *Testing*, adicione `<seu e-mail>` (e a outra conta usada no MAN-CLOUD-02) em **Test users**; contas fora dessa lista nem chegam ao Supabase.
3. **APIs & Services > Credentials > Create credentials > OAuth client ID**, tipo *Web application*:
   - **Authorized JavaScript origins**: `https://<app>` (e, se quiser testar uma preview específica, a URL dela).
   - **Authorized redirect URIs**: `https://<ref>.supabase.co/auth/v1/callback` (o callback é do Supabase, não do app).
4. Anote o **Client ID** e o **Client secret**.

## 4. Provedores de login no Supabase

Em **Authentication > Sign In / Providers**:

1. **Google**: ligue, cole o Client ID e o Client secret do passo 3 e salve. A URL de callback mostrada ali deve ser a mesma do passo 3.
2. **Email**: **desligue** o provedor de e-mail e senha (login-acesso/TD-02). O formulário de senha só existe no ambiente local; na nuvem o cadastro e o login por senha precisam ser recusados (MAN-CLOUD-04).
3. Em **User Signups**, mantenha **Allow new users to sign up** ligado: o primeiro login com Google cria a conta, e quem barra contas fora da lista é o hook (passo 6), não esse interruptor.

## 5. Site URL e URLs de redirecionamento

Em **Authentication > URL Configuration**:

- **Site URL**: `https://<app>`.
- **Redirect URLs** (o app volta para a própria origem, sem caminho, S8):
  - `https://<app>`
  - `https://<app>/**`
  - `https://*-<slug>.vercel.app`
  - `https://*-<slug>.vercel.app/**`

Sem as duas linhas da preview, o Supabase manda a volta do Google para a Site URL (produção) em vez da preview.

## 6. Hook "Before User Created"

Em **Authentication > Hooks**, adicione o hook **Before User Created**:

- Tipo: **Postgres function**.
- Schema: `private`; função: `before_user_created_hook`.
- Salve com o hook **ligado**.

A migração já deu a `supabase_auth_admin` o uso do schema `private`, a leitura da lista e a execução da função; nenhum outro papel tem acesso. Se o painel não oferecer o hook no plano gratuito, ou não aceitar a função do schema `private`, **pare** e registre o que apareceu: é a validação de architecture/TD-11, e a alternativa B entra só por `/decide`.

## 7. E-mail do dono na lista

Em **SQL Editor**, rode (trocando pelo seu e-mail, em minúsculas):

```sql
insert into private.authorized_emails (email) values ('<seu e-mail>');
```

Esse é o único lugar onde o e-mail do dono é gravado (S3). Para conferir:

```sql
select email from private.authorized_emails;
```

## 8. Como revogar uma conta

O hook só age na criação da conta: tirar um e-mail da lista impede uma conta **nova**, mas não derruba uma conta que já existe. Para revogar de vez:

1. **Authentication > Users**: apague o usuário (os dados dele em `public` saem junto, pela FK `on delete cascade`).
2. **SQL Editor**: `delete from private.authorized_emails where email = '<e-mail>';`

## 9. Projeto na Vercel

1. Em https://vercel.com, importe o repositório (framework detectado: Vite; build `npm run build`, saída `dist`).
2. **Settings > Environment Variables**, para *Production* e *Preview*:

   | Variável | Valor |
   |---|---|
   | `VITE_SUPABASE_URL` | `https://<ref>.supabase.co` |
   | `VITE_SUPABASE_ANON_KEY` | chave anon do passo 1 |
   | `SUPABASE_URL` | `https://<ref>.supabase.co` |
   | `SUPABASE_ANON_KEY` | chave anon do passo 1 |

   **Não** defina `VITE_LOCAL_PASSWORD_LOGIN` (sem ela, a tela de entrada não tem o formulário de senha).

   As `VITE_*` entram no código no build: depois de criar ou mudar qualquer uma, faça **Redeploy** do deploy da branch certa (confira a branch no cartão do Redeploy). Sintomas de variável errada: tela "Unexpected Application Error" com `ZodError` (variável ausente), login indo para um domínio que não é `<ref>.supabase.co` (URL errada), `token?grant_type=pkce` com 401 (chave errada).
3. Opcional: em **Settings > General > Vercel Toolbar**, desligue a barra nas previews. Ela injeta `vercel.live/.../feedback.js` e fontes que a CSP bloqueia; esses erros no console não são do app.
4. Faça push da branch `f01-login-acesso` e abra o deploy de preview (`PREVIEW_URL`, a forma fixa é `https://<projeto>-git-f01-login-acesso-<slug>.vercel.app`). A produção sai da branch padrão do GitHub e ainda não tem login. `https://<preview>/api/health` deve responder `{"app":"ok","db":"ok"}`.

## 10. Conferência (itens MAN-CLOUD)

Abra o `PREVIEW_URL` numa janela anônima, com o console do navegador aberto (F12).

**MAN-CLOUD-01: o dono entra com Google**
- [ ] A tela de entrada mostra "Entrar com Google" e **não** mostra os campos "E-mail" e "Senha".
- [ ] "Entrar com Google" com `<seu e-mail>` abre a tela **Backlog**.
- [ ] O console não mostra erro de CSP (`Content-Security-Policy`, `Refused to connect`, `Refused to load`). Se mostrar, anote a mensagem: ajustar `vercel.json` é a dívida TD-F00-02.
- [ ] Fechar a aba e abrir o `PREVIEW_URL` de novo entra direto na tela Backlog.
- [ ] Configurações > "Sair" volta para a tela de entrada.

**MAN-CLOUD-02: outra conta Google é barrada e não é criada**
- [ ] Em outra janela anônima, "Entrar com Google" com uma conta fora da lista mostra **"Acesso não autorizado"**.
- [ ] Em **Authentication > Users**, essa conta **não** aparece.

**MAN-CLOUD-03: a lista tem só o dono**
- [ ] `select email from private.authorized_emails;` no SQL Editor devolve só `<seu e-mail>`.

**MAN-CLOUD-04: cadastro por senha recusado**
- [ ] No terminal (trocando `<ref>` e `<anon>` pela chave anon):

  ```sh
  curl -s -X POST "https://<ref>.supabase.co/auth/v1/signup" \
    -H "apikey: <anon>" -H "Content-Type: application/json" \
    -d '{"email":"teste-senha@example.com","password":"senha-qualquer-123"}'
  ```

  A resposta é um erro (provedor de e-mail desligado, por exemplo `email_provider_disabled`) e nenhuma conta nova aparece em **Authentication > Users**.

Anote o resultado de cada item na conferência humana da F01.
