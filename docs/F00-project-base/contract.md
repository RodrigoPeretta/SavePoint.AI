# Contract: F00 Base do projeto

## Prerequisites

**Runtime:** Windows com Docker rodando; Node 24 e npm 11; Git; Chromium do Playwright (instalado pelo `env:start`). Pilha Supabase local `savepoint` e app subidos por `npm run env:start`.
**Data:** usuário de teste do seed `dev@savepoint.local` / `savepoint-dev` (`SEED_USER`), criado a cada recriação do banco. Nenhuma tabela de produto.
**Files:** nenhuma fixture. As provas que precisam de commit usam uma branch descartável (`SCRATCH_BRANCH`, criada a partir de `f00-project-base` e apagada no fim). Usado por: CLI-ENV-04, CLI-ENV-05, CLI-GATE-04, CLI-HOOK-01, CLI-HOOK-02.
**Configuration:** `.env.local` gerado pelo `env:start` (portas, chaves locais, `SAVEPOINT_DB_BRANCH`); `.env.example` versionado. `APP_URL` = URL impressa pelo `env:start` (padrão `http://127.0.0.1:5173`). `SUPABASE_URL` = URL da API do Supabase local registrada no `.env.local` (padrão `http://127.0.0.1:54321`).
**External:** nenhum. Nenhuma fonte externa é chamada.

## Gates

- **check:commit**: `npm run check:commit`. Tipos de produção, dependency-cruiser, ESLint e Prettier passam sem warnings.
- **check:fast**: `npm run check:fast`. Typecheck de tudo, lint completo, formato, camadas e knip passam.
- **check**: `npm run check`. `check:fast` + unit + integração + e2e + build passam.
- **kit check**: `node .claude/check.mjs`. Gates, segredos e dependências passam.

## Coverage

| Requirement | Source | Items |
|---|---|---|
| O ambiente sobe de um clone novo com um comando (`npm run env:start`), mesmo com a porta padrão ocupada (escolhe outra e informa). | PRD | CLI-ENV-01, CLI-ENV-02, CLI-ENV-03 |
| Cada branch usa um banco com as suas migrações e seed: trocar de branch e rodar `env:start` recria o banco local sem passo manual. | PRD | CLI-ENV-04, CLI-ENV-05, CLI-ENV-06 |
| `check`, `check:fast` e `check:commit` rodam e passam; um teste vermelho que importa um módulo ainda inexistente pode ser commitado antes do código. | PRD | CLI-GATE-01, CLI-GATE-02, CLI-GATE-03, CLI-GATE-04 |
| Um teste unitário, um de integração e um de ponta a ponta de exemplo passam. | PRD | CLI-TEST-01, CLI-TEST-02, CLI-TEST-03 |
| Um commit ruim é rejeitado pelos dois git hooks (lint pelo pre-commit, mensagem pelo commit-msg), provado tentando um de cada. | PRD | CLI-HOOK-01, CLI-HOOK-02 |
| A ferramenta de navegador (Playwright) abre o app e tira uma captura. | PRD | CLI-BROWSER-01 |
| Os componentes base e os tokens de tema existem, a página inicial usa só eles, e o gate rejeita uma cor crua em código de feature. | PRD | CLI-REPO-06, CLI-REPO-07, CLI-GATE-05, UI-HOME-01 |
| A coluna "Copiar de" da guideline aponta para um arquivo de referência de cada tipo, e todos existem. | PRD | CLI-REPO-01 |
| A URL de saúde (`/api/health`) responde OK com o app e o banco no ar, e erro com o banco fora. | PRD | API-HEALTH-01, API-HEALTH-02 |
| A guideline e as permissões em `stack/` batem com o que foi construído e estão instaladas. | PRD | CLI-REPO-02 |
| As seções `[STACK]` do `AGENTS.md` estão preenchidas. | PRD | CLI-REPO-03 |
| S1 clone novo + `env:start` sobe e imprime a URL | spec 3 | CLI-ENV-01 |
| S2 fallback de porta, informa, não para outro projeto | spec 3 | CLI-ENV-02, CLI-ENV-03 |
| S3 banco por branch (recria / mantém / valor inválido) | spec 3 | CLI-ENV-04, CLI-ENV-05, CLI-ENV-06 |
| S4 `env:stop`, `env:reset`, `env:status` | spec 3 | CLI-ENV-07, CLI-ENV-08, CLI-ENV-09 |
| S5 confere Docker, hooks e Chromium | spec 3 | CLI-ENV-10, CLI-ENV-12, CLI-ENV-01 |
| S6 usuário de teste do seed, senha só local | spec 3 | CLI-ENV-11 |
| S7 `/api` local pelo plugin do Vite | spec 3 | API-HEALTH-01, API-KEEPALIVE-01 |
| S8 `.env.local` e `.local/` fora do git; `.env.example` versionado | spec 3 | CLI-REPO-05 |
| S9 conteúdo dos três gates, zero warnings | spec 3 | CLI-GATE-01, CLI-GATE-02, CLI-GATE-03, CLI-GATE-09 |
| S10 teste vermelho passa no `check:commit` e falha no `check:fast` | spec 3 | CLI-GATE-04 |
| S11 regras de camada, ciclos, supabase-js em `api/` | spec 3 | CLI-GATE-06, CLI-GATE-10 |
| S12 regras de lint do projeto | spec 3 | CLI-GATE-05, CLI-GATE-07, CLI-GATE-11 |
| S13 knip | spec 3 | CLI-GATE-08 |
| S14 husky pelo `prepare`, dois hooks | spec 3 | CLI-HOOK-01, CLI-HOOK-02, CLI-HOOK-03 |
| S15 `.claude/check.json` e `check.mjs` passando | spec 3 | CLI-REPO-08 |
| S16 workflow de CI | spec 3 | CLI-REPO-04 |
| S17 Vitest unit/integration, MSW estrito, Playwright | spec 3 | CLI-TEST-04, CLI-TEST-03 |
| S18 testes de exemplo passam | spec 3 | CLI-TEST-01, CLI-TEST-02, CLI-TEST-03 |
| S19 banco descartável por execução | spec 3 | CLI-TEST-05 |
| S20 factory cria e apaga conta; chave admin só em `tests/support/` | spec 3 | CLI-TEST-06, CLI-GATE-07 |
| S21 `browser:shot` | spec 3 | CLI-BROWSER-01 |
| S22 `/api/health` 200 / 503 | spec 3 | API-HEALTH-01, API-HEALTH-02 |
| S23 `/api/keepalive` 200 / 503, `vercel.json` com cron e rewrite | spec 3 | API-KEEPALIVE-01, API-KEEPALIVE-02, CLI-REPO-05 |
| S24 tokens, paleta padrão desligada | spec 3 | CLI-REPO-07 |
| S25 componentes base | spec 3 | CLI-REPO-06, CLI-TEST-01 |
| S26 página inicial: SavePoint, estados ok / banco fora / carregando | spec 3 | UI-HOME-01, UI-HOME-02, CLI-REPO-06, UI-HOME-03 |
| S27 "Copiar de" aponta para arquivos que existem | spec 3 | CLI-REPO-01 |
| S28 `stack/` bate com o construído e o instalado | spec 3 | CLI-REPO-02 |
| S29 `AGENTS.md` `[STACK]` e gotchas | spec 3 | CLI-REPO-03 |
| Estado de carregando da página inicial (instante entre abrir e a resposta da saúde) | spec 3 S26 | — (motivo: transitório demais para observar com confiança no app real; coberto por teste unit da página, conferido no review) |

## CLI

**How to verify:** comandos no terminal, na raiz do projeto, observando saída, código de saída, arquivos e `git`; provas com commit em `SCRATCH_BRANCH`.

### Ambiente local

#### `CLI-ENV-01`: clone novo sobe com um comando
- given: um clone novo do repositório na branch `f00-project-base`, sem `.env.local`, `.local/` nem `node_modules`, com a pilha `savepoint` parada e Docker rodando
- when: `npm ci` e depois `npm run env:start`
- then:
  - o comando termina com código 0 e imprime `http://127.0.0.1:<porta>`
  - `GET <APP_URL>/api/health` responde 200
  - `.env.local` existe com `SAVEPOINT_DB_BRANCH=f00-project-base`
  - o Chromium do Playwright está instalado
  - `git config core.hooksPath` aponta para a pasta do husky

#### `CLI-ENV-02`: porta do app ocupada
- given: ambiente parado e um processo de outro programa escutando em 5173
- when: `npm run env:start`
- then:
  - a saída informa que 5173 estava ocupada e qual porta foi usada (ex.: 5174)
  - o app responde na porta informada e `.env.local` registra essa porta
  - o processo que ocupava 5173 continua rodando

#### `CLI-ENV-03`: porta da pilha ocupada
- given: ambiente parado e um processo de outro programa escutando em 54321
- when: `npm run env:start`
- then:
  - a saída informa a porta da API do Supabase usada no lugar de 54321
  - `GET <APP_URL>/api/health` responde 200
  - a configuração gerada em `.local/supabase/` e o `.env.local` têm a porta nova
  - o processo que ocupava 54321 continua rodando

#### `CLI-ENV-04`: trocar de branch recria o banco
- given: ambiente rodando em `f00-project-base` com uma linha gravada à mão numa tabela criada por SQL avulso no banco local; `SCRATCH_BRANCH` com uma migração a mais (cria a tabela `scratch_marker`)
- when: `git switch SCRATCH_BRANCH` e `npm run env:start`
- then:
  - a saída informa que o banco foi recriado para `SCRATCH_BRANCH`
  - a tabela `scratch_marker` existe e a linha gravada à mão não existe mais
  - `SEED_USER` existe
  - `.env.local` tem `SAVEPOINT_DB_BRANCH=<SCRATCH_BRANCH>`
- notes: voltar para `f00-project-base` e rodar `env:start` recria de novo (sem `scratch_marker`)

#### `CLI-ENV-05`: mesma branch mantém dados e aplica migração pendente
- given: ambiente rodando em `SCRATCH_BRANCH` com uma linha gravada à mão em `scratch_marker`, e uma migração nova adicionada (sem commit de branch nova)
- when: `npm run env:start`
- then:
  - a saída não informa recriação
  - a linha gravada à mão continua lá
  - a migração nova aparece aplicada (`npx supabase migration list`)

#### `CLI-ENV-06`: valor de branch ausente ou inválido recria
- given: ambiente parado; no `.env.local`, `SAVEPOINT_DB_BRANCH` removido e uma linha sem `=` acrescentada
- when: `npm run env:start`
- then:
  - a saída informa que o banco foi recriado
  - `.env.local` tem `SAVEPOINT_DB_BRANCH` com a branch atual e não tem a linha inválida

#### `CLI-ENV-07`: parar o ambiente
- given: ambiente rodando
- when: `npm run env:stop`
- then:
  - `<APP_URL>` não responde
  - `docker ps` não lista containers do projeto `savepoint`
  - containers de outros projetos continuam como estavam

#### `CLI-ENV-08`: reset do banco
- given: ambiente rodando com uma linha gravada à mão numa tabela criada por SQL avulso
- when: `npm run env:reset`
- then:
  - a tabela avulsa não existe mais
  - `SEED_USER` existe
  - `GET <APP_URL>/api/health` responde 200

#### `CLI-ENV-09`: estado do ambiente
- given: ambiente rodando
- when: `npm run env:status`
- then:
  - a saída mostra a branch do banco, a porta do app e a porta da API do Supabase
  - a saída indica pilha e app no ar

#### `CLI-ENV-10`: sem Docker
- given: Docker parado
- when: `npm run env:start`
- then:
  - código de saída diferente de 0
  - mensagem em pt-BR dizendo que o Docker precisa estar rodando
  - nenhum processo do app fica rodando e `.local/app.pid` não existe

#### `CLI-ENV-11`: usuário de teste do seed
- given: ambiente rodando
- when: login por e-mail e senha de `SEED_USER` no Auth local (`POST <SUPABASE_URL>/auth/v1/token?grant_type=password` com a chave pública)
- then:
  - resposta 200 com `access_token`
  - `supabase/config.toml` versionado tem o login por e-mail e senha marcado como só local (comentário ou seção de configuração local), e nenhum arquivo de produção o liga

#### `CLI-ENV-12`: hooks reativados pelo env:start
- given: `git config --unset core.hooksPath` e ambiente parado
- when: `npm run env:start`
- then:
  - `git config core.hooksPath` aponta de novo para a pasta do husky
  - a saída informa que os hooks foram ativados

### Gates

#### `CLI-GATE-01`: check:commit passa
- given: árvore da feature sem mudanças
- when: `npm run check:commit`
- then:
  - código de saída 0
  - a saída mostra tsc (app e api), dependency-cruiser, ESLint e Prettier rodando

#### `CLI-GATE-02`: check:fast passa
- given: árvore da feature sem mudanças
- when: `npm run check:fast`
- then:
  - código de saída 0
  - a saída mostra typecheck de tudo, ESLint, Prettier, dependency-cruiser e knip rodando

#### `CLI-GATE-03`: check passa
- given: ambiente rodando
- when: `npm run check`
- then:
  - código de saída 0
  - a saída mostra testes unit, integração e e2e passando e o `vite build` concluído

#### `CLI-GATE-04`: teste vermelho commitável antes do código
- given: em `SCRATCH_BRANCH`, um teste novo `src/domain/scratch/sum.test.ts` que importa `./sum` (arquivo inexistente)
- when: `git add` do teste e `git commit -m "test(F00): add red scratch test"`
- then:
  - o commit é aceito (o pre-commit `check:commit` passa)
  - `npm run check:fast` falha apontando o módulo `./sum` inexistente

#### `CLI-GATE-05`: cor crua rejeitada em código de feature
- given: em `src/pages/home/HomePage.tsx`, acrescentado `className="bg-[#ff0000]"` num elemento; em outra tentativa, a string `'#fff'` num `style`
- when: `npm run check:commit` em cada tentativa
- then:
  - falha nas duas, apontando o arquivo e a regra de cor crua
  - o mesmo valor dentro de `src/ui/theme.css` não é rejeitado

#### `CLI-GATE-06`: violação de camada rejeitada
- given: em tentativas separadas: `src/domain/x.ts` importando `react`; `src/pages/home/HomePage.tsx` importando de `api/`; uma página importando outra página; um ciclo entre dois arquivos de `src/lib`
- when: `npm run check:commit` em cada tentativa
- then:
  - falha em cada uma, com a regra do dependency-cruiser que foi violada

#### `CLI-GATE-07`: `service_role` rejeitado
- given: a string `service_role` acrescentada num arquivo de `src/data/` e, em outra tentativa, num de `api/_lib/`
- when: `npm run check:commit`
- then:
  - falha nas duas tentativas
  - a mesma string em `tests/support/` não é rejeitada

#### `CLI-GATE-08`: código morto rejeitado
- given: um export novo sem uso em `src/lib/` e, em outra tentativa, uma dependência em `package.json` que nenhum arquivo importa
- when: `npm run check:fast`
- then:
  - falha nas duas, com o knip apontando o export e a dependência

#### `CLI-GATE-09`: warning reprova
- given: um código que gera só um warning de lint (nenhum erro) num arquivo de `src/`
- when: `npm run check:commit`
- then:
  - código de saída diferente de 0

#### `CLI-GATE-10`: supabase-js fora do lugar em `api/`
- given: `api/_lib/http.ts` importando `@supabase/supabase-js`
- when: `npm run check:commit`
- then:
  - falha com a regra que restringe `@supabase/supabase-js` a `api/health.ts` e `api/keepalive.ts`

#### `CLI-GATE-11`: regras de código do projeto
- given: em tentativas separadas: `console.log` em `src/`; `export default` num componente de `src/ui/`; `process.env` em `api/health.ts`; `import.meta.env` em `src/pages/`; `.sort()` num array em `src/`
- when: `npm run check:commit` em cada tentativa
- then:
  - falha em cada uma, apontando a regra
  - `console.error` em `api/` não é rejeitado

### Git hooks

#### `CLI-HOOK-01`: pre-commit rejeita lint
- given: em `SCRATCH_BRANCH`, um arquivo de `src/` com erro de lint, adicionado ao índice
- when: `git commit -m "chore(F00): scratch lint error"`
- then:
  - o commit é rejeitado e não aparece no `git log`
  - a saída mostra o erro do ESLint

#### `CLI-HOOK-02`: commit-msg rejeita mensagem
- given: em `SCRATCH_BRANCH`, uma mudança válida no índice
- when: `git commit -m "mudei umas coisas"`
- then:
  - o commit é rejeitado e não aparece no `git log`
  - a saída explica o formato esperado

#### `CLI-HOOK-03`: hooks ativos após instalar
- given: clone novo
- when: `npm ci`
- then:
  - `git config core.hooksPath` aponta para a pasta do husky
  - `.husky/pre-commit` roda `npm run check:commit` e `.husky/commit-msg` roda `node .claude/hooks/commit-msg.js`

### Testes

#### `CLI-TEST-01`: unitários de exemplo
- given: árvore da feature
- when: `npm run test:unit`
- then:
  - passam, incluindo `src/ui/Button.test.tsx` e `api/health.test.ts`

#### `CLI-TEST-02`: integração de exemplo
- given: ambiente rodando
- when: `npm run test:integration`
- then:
  - passam, incluindo `tests/integration/health.test.ts` e `tests/integration/rls-harness.test.ts`

#### `CLI-TEST-03`: e2e de exemplo
- given: ambiente rodando
- when: `npm run test:e2e`
- then:
  - `tests/e2e/home.spec.ts` passa no Chromium

#### `CLI-TEST-04`: MSW recusa chamada externa não simulada
- given: um teste unit temporário que faz `fetch('https://example.com')` sem handler do MSW
- when: `npm run test:unit`
- then:
  - o teste falha com erro de requisição não tratada do MSW

#### `CLI-TEST-05`: banco descartável apagado
- given: ambiente rodando
- when: `npm run test:integration`
- then:
  - durante a execução existe um banco `test_<aleatório>` no Postgres local
  - depois da execução, nenhum banco `test_*` existe
- notes: também conferir após forçar a falha de um teste do harness

#### `CLI-TEST-06`: contas de teste apagadas
- given: ambiente rodando; contagem de usuários do Auth local anotada
- when: `npm run test:integration`
- then:
  - depois da execução, a contagem de usuários é a mesma de antes

### Navegador

#### `CLI-BROWSER-01`: captura da página
- given: ambiente rodando
- when: `npm run browser:shot -- /`
- then:
  - um PNG novo existe em `.local/shots/` e o caminho é impresso
  - a imagem mostra a página inicial com "SavePoint"

### Repositório

#### `CLI-REPO-01`: arquivos de referência existem
- given: árvore da feature
- when: para cada arquivo citado com "(F00)" na coluna "Copiar de" de `.claude/skills/project-guideline/SKILL.md`, conferir se existe
- then:
  - todos existem: `src/pages/home/HomePage.tsx`, `src/ui/Button.tsx`, `src/data/health.ts`, `src/data/api-client.ts`, `src/data/supabase.ts`, `api/health.ts`, `api/_lib/http.ts`, `supabase/migrations/<ts>_health.sql`, `src/ui/Button.test.tsx`, `api/health.test.ts`, `tests/integration/health.test.ts`, `tests/integration/rls-harness.test.ts`, `tests/e2e/home.spec.ts`, `tests/factories/user.ts`

#### `CLI-REPO-02`: stack bate com o construído e o instalado
- given: árvore da feature
- when: comparar `stack/skills/project-guideline/` com `.claude/skills/project-guideline/` e as entradas de `stack/permissions.json` com `.claude/settings.json`
- then:
  - os arquivos do guideline são idênticos
  - toda permissão de `stack/permissions.json` (allow e deny) está em `.claude/settings.json`
  - cada comando, caminho e script citado no guideline existe no projeto (`package.json` scripts, pastas, arquivos de config)

#### `CLI-REPO-03`: AGENTS.md preenchido
- given: árvore da feature
- when: ler `AGENTS.md`
- then:
  - as seções Environment, Quality gates, Code e Tests não contêm `[STACK]` nem marcadores `<...>`
  - os comandos citados existem em `package.json`
  - `## Gotchas` tem os itens da proposta (letra do drive no Vitest, LF, subir só pelo `env:start`, hooks no clone)

#### `CLI-REPO-04`: workflow de CI
- given: árvore da feature
- when: ler `.github/workflows/check.yml`
- then:
  - dispara em push para `develop` e `main` e em `pull_request`
  - instala dependências, sobe o Supabase local e instala o Chromium antes de `node .claude/check.mjs --ci`

#### `CLI-REPO-05`: arquivos versionados e de deploy
- given: ambiente já iniciado uma vez
- when: `git status --ignored` e `git ls-files`; ler `vercel.json`
- then:
  - `.env.local` e `.local/` aparecem como ignorados; `.env.example` está versionado e não contém chaves que não sejam os padrões locais
  - `vercel.json` tem um cron diário para `/api/keepalive`
  - `vercel.json` reescreve rotas da SPA para `/index.html` sem capturar `/api/*`

#### `CLI-REPO-06`: página inicial só com componentes base
- given: árvore da feature
- when: ler `src/pages/home/HomePage.tsx`
- then:
  - os elementos visuais vêm de imports de `@/ui/*`
  - não há atributo `style` nem classes Tailwind de cor, fonte, espaço ou raio no arquivo
  - existem `Button`, `TextField`, `PageShell`, `Message`, `Card`, `Badge` em `src/ui/`, com exports nomeados

#### `CLI-REPO-07`: tokens e paleta padrão desligada
- given: árvore da feature
- when: ler `src/ui/theme.css` e rodar `npm run build`
- then:
  - `theme.css` desliga a paleta padrão (`--color-*: initial`) e define tokens de cor por plataforma (switch, switch2, ps5, pc, 3ds), estado (sucesso, alerta, erro), tipografia, espaçamento, raio e sombra
  - uma classe da paleta padrão (`bg-red-500`) acrescentada num componente não gera cor no CSS do build

#### `CLI-REPO-08`: check do kit
- given: ambiente rodando
- when: `node .claude/check.mjs`
- then:
  - código de saída 0
  - `.claude/check.json` existe, versionado, e roda `npm run check`

## HTTP API

**How to verify:** requisições HTTP a `<APP_URL>` com o ambiente rodando (rota servida pelo plugin do Vite).

### Saúde

#### `API-HEALTH-01`: app e banco no ar
- given: ambiente rodando
- when: `GET <APP_URL>/api/health` sem token
- then:
  - status 200
  - corpo `{ "app": "ok", "db": "ok" }`

#### `API-HEALTH-02`: banco fora
- given: ambiente rodando e o container do Postgres do projeto parado (`docker stop` do container de banco `savepoint`)
- when: `GET <APP_URL>/api/health`
- then:
  - status 503
  - corpo `{ "app": "ok", "db": "down" }`
- notes: religar o container (ou `env:start`) depois

### Keep-alive

#### `API-KEEPALIVE-01`: banco no ar
- given: ambiente rodando
- when: `GET <APP_URL>/api/keepalive` sem token
- then:
  - status 200
  - corpo `{ "db": "ok" }`

#### `API-KEEPALIVE-02`: banco fora
- given: ambiente rodando e o container do Postgres do projeto parado
- when: `GET <APP_URL>/api/keepalive`
- then:
  - status 503
  - corpo `{ "db": "down" }`

## UI

**How to verify:** navegador Playwright (Chromium) em `<APP_URL>`.

### Página inicial

#### `UI-HOME-01`: estado ok
- given: ambiente rodando
- when: abrir `<APP_URL>/`
- then:
  - o título "SavePoint" aparece
  - a página mostra o app e o banco como ok (texto em pt-BR)
  - nenhum erro no console do navegador

#### `UI-HOME-02`: banco fora
- given: ambiente rodando e o container do Postgres do projeto parado
- when: abrir `<APP_URL>/`
- then:
  - o título "SavePoint" aparece
  - uma mensagem de erro em pt-BR diz que o banco não está respondendo

#### `UI-HOME-03`: aparência da base
- given: ambiente rodando
- when: abrir `<APP_URL>/` no celular (viewport 390×844) e no desktop
- then:
  - tema escuro, texto legível, sem cortes nem rolagem horizontal
- notes: subjective: human check
