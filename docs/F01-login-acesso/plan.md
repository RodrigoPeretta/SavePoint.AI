# Plan: F01 Login e acesso

## Phase 1: Lista de contas autorizadas e hook (o maior risco)
- Steps:
  1. Criar a migração `authorized_accounts` (`npx supabase migration new authorized_accounts --workdir .local/supabase`, ou criar o arquivo com timestamp no padrão existente): schema `private`, tabela `private.authorized_emails`, função `private.before_user_created_hook`, grants para `supabase_auth_admin` e revokes de `public`/`anon`/`authenticated` (spec S1, S2).
  2. Ligar o hook em `supabase/config.toml` (`[auth.hook.before_user_created]`) e incluir `dev@savepoint.local` na lista em `supabase/seed.sql` (S3, S4).
  3. `npm run env:reset` e conferir, pelo cadastro por e-mail na pilha local, que um e-mail fora da lista é recusado com `not_authorized` e um da lista é aceito. **Se a CLI não ligar o hook localmente, parar e perguntar** (TD-11, alternativa B).
  4. Registrar o formato exato do erro que o Auth devolve (código HTTP, `error_code`, mensagem), para a fase 3.
  5. Ajustar `tests/factories/user.ts`: esperar o Auth responder (saúde em `<SUPABASE_URL>/auth/v1/health`, com limite de tempo), inserir o e-mail em `private.authorized_emails` via `pg` (`databaseUrl()`) antes de `createUser` e removê-lo no `onTestFinished` (S16, dívida TD-F00-01).
- Files: `supabase/migrations/<ts>_authorized_accounts.sql`, `supabase/config.toml`, `supabase/seed.sql`, `tests/factories/user.ts`.
- Reuses: `supabase/migrations/20261209145514_health.sql` (estilo de migração, grants), `tests/support/local-env.ts` (`databaseUrl`, `requireLocalEnv`), `tests/support/admin-client.ts`.
- Done when: os testes R1 e S1 do tester passam; `tests/integration/health.test.ts` continua passando com a factory nova.

## Phase 2: Primeira tabela com dono e teste estrutural
- Steps:
  1. Criar a migração `account_preferences` na convenção de login-acesso/TD-01 (S5).
  2. `npm run env:reset` e `npm run db:types` (atualiza `src/data/database.types.ts`).
  3. Conferir que os testes de isolamento (R2, R3) e o estrutural (S6) passam. O estrutural consulta o catálogo (`pg_class.relrowsecurity`, `pg_policies`, `information_schema.columns`, `has_table_privilege('anon', ...)`) do banco local.
- Files: `supabase/migrations/<ts>_account_preferences.sql`, `src/data/database.types.ts`.
- Reuses: a migração da fase 1 (estilo), `tests/support/scratch-db.ts` (para a prova de que o teste estrutural morde, se o tester a usar).
- Done when: os testes R2, R3 e S6 passam; `npm run check:commit` passa.

## Phase 3: Camada de autenticação do app
- Steps:
  1. `src/data/env.ts`: aceitar `VITE_LOCAL_PASSWORD_LOGIN` opcional e expor um helper booleano. `tools/env/start.mjs`: gravar `VITE_LOCAL_PASSWORD_LOGIN=true` no `.env.local`. `.env.example`: documentar a variável (S10).
  2. `src/data/supabase.ts`: cliente com `flowType: 'pkce'`.
  3. `src/data/auth.ts`: hook de estado da sessão (restaurando / sem sessão / com sessão / expirada), assinando `onAuthStateChange`; ações entrar com Google (`redirectTo` = origem do app), entrar com senha, sair; leitura do erro da URL de volta, devolvendo `'not-authorized' | 'failed' | null` pelo marcador da fase 1 (S8, S9, S12, S13, S14). Limpar os parâmetros de erro da URL depois de lê-los.
- Files: `src/data/env.ts`, `src/data/supabase.ts`, `src/data/auth.ts`, `tools/env/start.mjs`, `.env.example`.
- Reuses: `src/data/health.ts` (forma de hook de dados), `src/data/env.ts` (validação com Zod).
- Done when: os testes unitários de `auth.ts` (classificação do erro) passam; `npm run check:commit` passa.

## Phase 4: Telas e rotas
- Steps:
  1. `src/pages/login/LoginPage.tsx`: título, "Entrar com Google", mensagens de erro e de sessão expirada, formulário local condicionado ao helper do env (S8–S10, S13).
  2. Guarda em `src/app/` (ex.: `RequireSession.tsx`): "Carregando…" enquanto restaura; sem sessão → `/entrar`; o estado "expirada" leva para `/entrar` com a mensagem (S7, S12, S13).
  3. `src/pages/home/HomePage.tsx`: tela provisória "Backlog" com estado vazio e link "Configurações" (S11).
  4. `src/pages/settings/SettingsPage.tsx`: "Configurações", botão "Sair", cartão "Ambiente" movido da página inicial (S14).
  5. `src/app/router.tsx`: `/entrar` pública; `/` e `/configuracoes` protegidas; curinga redireciona (S7).
  6. Conferir a 390×844 e o console (S15).
- Files: `src/pages/login/LoginPage.tsx`, `src/pages/settings/SettingsPage.tsx`, `src/pages/home/HomePage.tsx`, `src/app/RequireSession.tsx`, `src/app/router.tsx`.
- Reuses: `src/pages/home/HomePage.tsx` (padrão de página), `PageShell`, `Card`, `Button`, `TextField`, `Message`, `Badge` de `src/ui/`; tokens de `src/ui/theme.css`.
- Done when: os testes unitários das páginas e da guarda e os e2e (`tests/e2e/`) passam, inclusive o e2e da F00 adaptado; `npm run check` passa.

## Phase 5: Roteiro de nuvem
- Steps:
  1. Escrever `docs/F01-login-acesso/cloud-setup.md` (S17): criar o projeto Supabase; aplicar as migrações pelo próprio usuário (`supabase link` e `supabase db push` ficam fora das permissões do agente); provedor Google com o cliente OAuth do Google Cloud (origens e URI de callback do Supabase); hook "Before User Created" apontando para `private.before_user_created_hook`; provedor de e-mail desligado; Site URL e URLs de redirecionamento (produção e o padrão dos previews da Vercel); SQL `insert into private.authorized_emails (email) values ('<seu e-mail>')`; como revogar uma conta; projeto na Vercel com `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_URL`, `SUPABASE_ANON_KEY` (sem `VITE_LOCAL_PASSWORD_LOGIN`); a lista de conferência dos itens MAN-CLOUD-*.
  2. Se a conferência mostrar erro de CSP, ajustar `vercel.json` (dívida TD-F00-02).
- Files: `docs/F01-login-acesso/cloud-setup.md`, `vercel.json` (só se preciso).
- Reuses: `vercel.json` (CSP atual), `.env.example`.
- Done when: o roteiro existe e cobre cada passo de S17; `node .claude/check.mjs` passa.
