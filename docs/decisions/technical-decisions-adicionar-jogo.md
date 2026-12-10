---
features: [F03]
status: decided
date: 2026-12-10
scope: "Acesso às funções /api que usam chaves de fontes externas, modelo de categorias e modelo do jogo cadastrado"
supersedes: []
---

# Technical decisions: Adicionar jogo

## TD-01: Funções `/api` com fonte externa exigem sessão

**Layer:** backend
**Driver:** PRD F03 (busca no IGDB pela função `/api`); as próximas funções com chave de fonte externa (F05 dados do jogo, F06 nota e tempo, F13 IA) têm o mesmo risco.
**Context:** architecture/TD-05 cria uma função por responsabilidade e architecture/TD-13 deixa as chaves Twitch/IGDB só na Vercel. Sem proteção, qualquer pessoa com a URL gasta a cota do IGDB. project-base/TD-05 proíbe supabase-js em `api/` (exceto `health` e `keepalive`).

**Options:**
- **A. Token da sessão confirmado no Supabase Auth**: o app manda `Authorization: Bearer <access_token>`. A função chama `GET <SUPABASE_URL>/auth/v1/user` por `fetch`, com a chave pública, e responde 401 sem usuário válido. Prós: sem dependência nova; um token revogado é recusado na hora. Contras: uma ida ao Auth a cada chamada.
- **B. JWT validado localmente**: a função confere a assinatura com as chaves públicas do projeto (JWKS) usando `jose`. Prós: sem ida ao Auth. Contras: dependência nova; configuração de chaves por ambiente; token revogado vale até expirar.
- **C. Função pública**: Prós: mais simples. Contras: a cota do IGDB fica exposta.

**Recommendation:** A, porque fecha a cota sem dependência nova e o volume de chamadas de um usuário é baixo.
**Decision:** A. Token da sessão confirmado no Supabase Auth (decidido pelo usuário em 2026-12-10)
**ADR:** ADR-0007 (docs/adrs/ADR-0007-api-externa-exige-sessao.md)
**Trade-offs accepted:** cada busca soma a latência de uma chamada ao Auth. Se o Auth estiver fora, a busca falha com 401 ou 503, mesmo com o IGDB no ar.
**Reversibility:** easy, a verificação fica num único módulo de `api/_lib/` (`requireUser`).
**ADR candidate:** yes. É estrutural (toda função com fonte externa passa por ele), vai ser perguntado ("por que não JWT local?") e deve durar.

## TD-02: Categorias: gêneros do IGDB no código, criadas na conta, jogo guarda a chave

**Layer:** cross-layer
**Driver:** PRD F03 ("lista de categorias = gêneros do IGDB traduzidos + categorias criadas pelo usuário"); F08/F09 filtram por categoria; F14/F15 importam e exportam.
**Context:** architecture/TD-07 deixou para a spec da F03 como os gêneros chegam a cada conta.

**Options:**
- **A. Catálogo de gêneros traduzidos no código + tabela `account_categories`; o jogo guarda a chave (`category_genre` = chave do catálogo, ou `account_category_id` = id da categoria criada)**: Prós: renomear depois não exige migrar jogos; integridade por FK para as criadas. Contras: a leitura junta duas fontes para mostrar o nome.
- **B. O jogo guarda o nome da categoria em texto**: Prós: leitura direta. Contras: renomear exige atualizar todos os jogos; sem integridade.
- **C. Gêneros semeados como linhas em cada conta**: Contras: semeadura por conta e tradução duplicada.

**Recommendation:** A. Também foi a escolha do usuário.
**Decision:** A. Gêneros no código, criadas em `account_categories`, jogo guarda a chave (decidido pelo usuário em 2026-12-10)
**Trade-offs accepted:** acrescentar ou traduzir um gênero do IGDB é mudança de código. A FK da categoria criada é composta (`account_category_id`, `user_id`), para impedir apontar para a categoria de outra conta.
**Reversibility:** moderate, mudar a forma da chave depois exige migrar os jogos.
**ADR candidate:** no. Segue o padrão do catálogo de plataformas (estrutura-app/TD-01).

## TD-03: Modelo do jogo cadastrado

**Layer:** backend
**Driver:** PRD seção "Conceitos" (posse e backlog independentes; lançamento exato ou vago), F03 a F10 (todas as listas derivam do jogo).
**Context:** architecture/TD-08 fixa lançamento como precisão + valor; architecture/TD-09 guarda ids externos e capa como link; estrutura-app/TD-01 faz o jogo guardar a chave da plataforma; login-acesso/TD-01 fixa dono e RLS.

**Options:**
- **A. Uma tabela `games` por cadastro (título numa plataforma)**: posse e backlog são colunas de texto com `check`, nos valores do PRD; o lançamento é `release_precision` + `release_date` (primeiro dia do período; nulo quando TBD), e o último dia possível é calculado no domínio; `igdb_id` e `cover_url` ficam no próprio jogo. Prós: uma consulta carrega a coleção (architecture/TD-15); o banco recusa combinações inválidas. Contras: novos valores de posse ou backlog exigem migração.
- **B. Tabelas separadas para posse e backlog**: Contras: junções em toda lista, sem ganho para um usuário.

**Recommendation:** A, porque cabe na carga única da coleção e protege as combinações no banco.
**Decision:** A. Tabela `games` com posse/backlog por `check` e lançamento precisão + início do período
**Trade-offs accepted:** os valores de posse, backlog e serviço de assinatura ficam presos por `check`; o histórico de datas (R13) fica para a spec da F05.
**Reversibility:** moderate, mudar a forma exige migrar os jogos.
**ADR candidate:** no, detalha architecture/TD-08 e TD-09 sem uma escolha estrutural nova.

## TD-04: Plataforma 6 do IGDB é PC, nunca Steam Deck

**Layer:** domain
**Driver:** implementação da F03 (ruling em e39aa79 e 77e5385); F05 (atualizar dados do IGDB) e F14 (importação) convertem plataformas do IGDB da mesma forma.
**Context:** o catálogo de plataformas (estrutura-app/TD-01) ganhou `igdbIds` por plataforma. O IGDB não distingue Steam Deck de PC: as duas apontam para o id 6, então a conversão do IGDB para a chave do catálogo é ambígua.

**Options:**
- **A. O id 6 volta como `pc` (a primeira chave do catálogo vence); Steam Deck usa o lançamento do PC e conta como PC ao escolher a plataforma padrão de um resultado**: Prós: um jogo de PC não é tratado como pronto para o Deck; regra única e simples. Contras: quem joga no Deck escolhe "Steam Deck" à mão; um lançamento do Deck diferente do PC mostra a data do PC.
- **B. O id 6 volta como `pc` e `steam-deck`**: Contras: resultados duplicados e plataforma padrão ambígua.
- **C. Escolher pelo "Minhas plataformas" da conta**: Contras: a conversão deixa de ser pura e muda conforme a configuração.

**Recommendation:** A.
**Decision:** A. Id 6 → `pc`; Steam Deck pega emprestado o lançamento do PC (decidido pelo usuário em 2026-12-10, no fechamento da F03)
**Trade-offs accepted:** o dono de Steam Deck troca a plataforma à mão ao adicionar.
**Reversibility:** easy, a conversão fica em `src/domain/platforms/catalog.ts` e `src/domain/games/search-choice.ts`.
**ADR candidate:** no. Detalhe de mapeamento, fácil de reverter.

## Summary

| ID | Decision | Recommendation | Choice | Reversibility | ADR |
|----|----------|----------------|--------|---------------|-----|
| TD-01 | Funções `/api` com fonte externa exigem sessão | A | A | easy | yes |
| TD-02 | Categorias: gêneros no código, criadas na conta, jogo guarda a chave | A | A | moderate | no |
| TD-03 | Modelo do jogo cadastrado | A | A | moderate | no |
| TD-04 | Plataforma 6 do IGDB é PC, nunca Steam Deck | A | A | easy | no |
