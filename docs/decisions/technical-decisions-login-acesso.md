---
features: [F01]
status: decided
date: 2026-12-09
scope: "Login e acesso (F01): convenção de dono e RLS das tabelas e login por senha só no ambiente local"
supersedes: []
---

# Technical decisions: Login e acesso

## TD-01: Convenção de dono e RLS para toda tabela de dados

**Layer:** backend
**Driver:** PRD F01 ("todo dado gravado fica ligado à conta que o cadastrou; uma conta não consegue ler nem alterar dados de outra, nem por chamada direta ao banco"); architecture/TD-06 (dono + RLS em toda tabela).
**Context:** architecture/TD-06 decidiu *que* toda tabela tem dono e RLS; falta *como*, de forma igual para todas as features (F02 em diante criam tabelas). A F01 cria a primeira tabela com dono (`account_preferences`).

**Options:**
- **A. Coluna `user_id uuid not null default auth.uid() references auth.users(id) on delete cascade`; RLS ligado; quatro políticas (select, insert, update, delete) só `to authenticated`, com `user_id = (select auth.uid())` em `using` e `with check`; nenhum privilégio para `anon`; teste estrutural que varre `public` e falha se alguma tabela fugir do padrão**: Pros: gravar sem informar o dono já liga a linha à conta; uma convenção única que um teste garante para tabelas futuras; `(select auth.uid())` é a forma recomendada pelo Supabase para desempenho. Cons: toda tabela repete o mesmo bloco de SQL.
- **B. Função ou trigger genérico que aplica dono e políticas a cada tabela nova**: Pros: menos SQL repetido. Cons: mágica escondida na migração; mais difícil de revisar política por política.
- **C. Cada feature define o seu formato**: Cons: nomes e políticas divergentes; o teste estrutural fica impossível.

**Recommendation:** A, porque deixa cada política visível na migração e permite um teste estrutural que pega qualquer tabela fora do padrão.
**Decision:** A. Coluna `user_id` com padrão `auth.uid()`, quatro políticas para `authenticated`, nada para `anon`, teste estrutural
**Trade-offs accepted:** o mesmo bloco de SQL repetido em cada migração que cria tabela; tabelas que não pertencem a uma conta (como a lista de contas autorizadas) ficam fora de `public`, num schema não exposto pela API (`private`).
**Reversibility:** moderate, renomear a coluna ou mudar políticas depois exige migração em todas as tabelas.
**ADR candidate:** no, detalha ADR-0004 (architecture/TD-06) sem escolha estrutural nova.

## TD-02: Login por senha só no ambiente local

**Layer:** cross-layer
**Driver:** PRD F01 (login só com Google); project-base/TD-13 (usuário de teste do seed com senha, só local); o Google não funciona na pilha local sem credenciais OAuth próprias, e os testes e2e, o avaliador e a conferência humana precisam entrar no app.
**Context:** Depende de architecture/TD-10 (Supabase Auth). Afeta todas as features com tela (o e2e de cada uma precisa entrar).

**Options:**
- **A. Formulário de e-mail e senha na tela de entrada, mostrado só quando `VITE_LOCAL_PASSWORD_LOGIN=true`, variável gravada pelo `env:start` no `.env.local` e nunca definida na Vercel; na nuvem o provedor de e-mail e senha fica desligado no Supabase**: Pros: entrar à mão no local; o e2e passa pela tela real; mesmo que a variável vaze, a nuvem recusa o login por senha. Cons: um trecho de UI que só existe no local.
- **B. Sessão injetada pelos testes, sem UI**: Pros: nenhum código só de desenvolvimento. Cons: não dá para entrar à mão no local; o e2e não exercita a tela de entrada.

**Recommendation:** A, porque permite a conferência manual no local e o e2e pela tela real, com a nuvem protegida pelo provedor desligado.
**Decision:** A. Formulário local ligado por `VITE_LOCAL_PASSWORD_LOGIN`; provedor de senha desligado na nuvem
**Trade-offs accepted:** um ramo de UI só local; o roteiro de nuvem precisa desligar o provedor de e-mail e senha.
**Reversibility:** easy, remover o formulário e a variável.
**ADR candidate:** no, não é estrutural.

## Summary

| ID | Decision | Recommendation | Choice | Reversibility | ADR |
|----|----------|----------------|--------|---------------|-----|
| TD-01 | Convenção de dono e RLS | A | A. `user_id` + 4 políticas + teste estrutural | moderate | no |
| TD-02 | Login por senha só local | A | A. Formulário por variável; senha desligada na nuvem | easy | no |
