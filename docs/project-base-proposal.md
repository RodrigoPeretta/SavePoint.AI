# Proposta da base do projeto (F00): SavePoint

Status: approved on 2026-12-09 (com as mudanças do usuário: item 14 com uma pilha só, recriada na troca de branch; TypeScript 6.0 como revisão de architecture/TD-03; item 16 com aprovação prévia das regras vindas do ECC)

Base: `docs/PRD.md`, `docs/architecture.md`, `docs/decisions/technical-decisions-architecture.md` (TD-01 a TD-17). Repositório novo, sem código: tudo abaixo é a proposta inicial. Versões conferidas no npm em 2026-12-09.

⚠️ = caro de reverter depois.

## Resumo

| # | Área | Proposta | Alternativa principal |
|---|---|---|---|
| 1 | Layout do repositório ⚠️ | `src/` com camadas `app` → `pages` → `ui`/`data` → `domain`; `api/` (funções) com `api/_lib/`; `shared/` (contratos app↔api); `supabase/`; `tests/`; `tools/` | Pastas por feature (`src/features/<x>/`) |
| 2 | Gerenciador e runtime | npm 11, Node 24 (`.nvmrc`, `engines`, `engine-strict`) | pnpm |
| 3 | Linguagem | TypeScript **~6.0** (revisão de architecture/TD-03), `strict` + extras, alias `@/` e `@shared/` | TypeScript ~5.9 |
| 4 | Lint e formato | ESLint 10 + typescript-eslint (strict, com tipos) + react-hooks; Prettier 3; zero warnings | Biome 2 |
| 5 | Regras de arquitetura | dependency-cruiser 18 com as regras de camada e sem ciclos | eslint-plugin-boundaries |
| 6 | Código morto | knip 6 (arquivos, exports e dependências sem uso) | ts-prune (sem manutenção) |
| 7 | Testes | Vitest 5 (unit e integração), Testing Library, MSW 3 para fontes externas, Playwright 1.65 (e2e) | Vitest Browser Mode para componentes |
| 8 | Ferramenta de navegador | Playwright (Chromium), por script do projeto | Claude in Chrome |
| 9 | Base de UI | Tailwind 4 com tokens num arquivo (paleta padrão desligada); componentes próprios; primitivos Radix só quando uma feature precisar | shadcn/ui |
| 10 | Arquivos de referência | Página, chamada à `/api`, acesso ao Supabase, endpoint, migração, teste unit, integração e e2e, todos reais (saúde do app) | — |
| 11 | Git hooks | husky 9: pre-commit `check:commit`, commit-msg do kit; ativos após `npm install` | lefthook |
| 12 | CI | GitHub Actions do kit (`check.mjs --ci`) em push para `develop`/`main` e em PR, com Supabase local | Só o preview da Vercel |
| 13 | Onde o desenvolvimento roda ⚠️ | **Serviços (Supabase) em containers, app nativo** | Dev container com o agente dentro |
| 14 | Ambiente local ⚠️ | `npm run env:start/stop/reset/status`; **uma pilha Supabase local só; trocar de branch recria o banco** com migrações e seed; portas com fallback; `.env.local` gerado | Uma pilha Supabase por branch |
| 15 | Comandos de gate | `check:commit` (~15 s), `check:fast` (sem testes), `check` (tudo + build) | — |
| 16 | Guideline de código | Fontes: React (vercel-labs), Node (mcollina), estilo TS (ECC) | Só a documentação oficial |
| 17 | Permissões da stack | `npm run *`, vitest, playwright, eslint, prettier, tsc, knip, depcruise, Supabase CLI (leitura e migração nova); destrutivos negados | — |
| 18 | AGENTS.md | Texto das seções `[STACK]` abaixo | — |

## 1. Layout do repositório ⚠️

```
src/
  app/        bootstrap, providers (Query, Router), rotas, casca da página
  pages/      uma pasta por tela (backlog/, de-olho/, ...), com seus componentes locais
  ui/         tokens (theme.css) e componentes base, sem regra de negócio
  data/       cliente Supabase, cliente da /api, consultas e hooks do TanStack Query, tipos gerados
  domain/     regras puras em TypeScript (datas, adiamento, cadeado, importação...)
  lib/        utilitários genéricos pequenos
api/          uma função Vercel por arquivo (health.ts, search.ts, game-data.ts, ...)
  _lib/       código compartilhado das funções (http, conferência do token, adaptadores por fonte); o "_" impede a Vercel de publicá-lo como função
shared/       contratos de request/response entre app e /api (só tipos)
supabase/     config.toml, migrations/, seed.sql
tests/        integration/, e2e/, factories/, fixtures/, support/
tools/        scripts do ambiente (env/*.mjs) e do repositório
```

Testes unitários ficam ao lado do código (`*.test.ts(x)`).

**Regras de import (garantidas pelo dependency-cruiser, item 5):**

| Camada | Pode importar |
|---|---|
| `domain` | só `domain` (sem React, sem Supabase, sem `fetch`) |
| `lib` | só `lib` |
| `ui` | `ui`, `lib` |
| `data` | `data`, `domain`, `lib`, `shared` |
| `pages` | `ui`, `data`, `domain`, `lib`, `shared`; uma página não importa outra |
| `app` | tudo de `src/` |
| `api` | `api`, `shared`, `src/domain` |
| `shared` | nada |
| `src/**` | nunca `api/` nem `tests/` |

Por quê: segue a arquitetura (telas, domínio puro, dados; `/api` sem banco, TD-02) e torna a regra "domínio testável sem nada" verificável. Alternativa: pastas por feature; para este app as telas compartilham quase todo o domínio e os dados (um único "jogo"), então a divisão por camada repete menos.

## 2. Gerenciador de pacotes e runtime

npm 11 com `package-lock.json`; Node 24 fixado em `.nvmrc`, `engines.node: ">=24 <25"` e `engine-strict=true` no `.npmrc`; campo `packageManager`. Por quê: já instalado, padrão da Vercel, as permissões ficam simples. Alternativa: pnpm (mais rápido e estrito), sem ganho relevante num app de um pacote.

## 3. Configurações da linguagem

- **TypeScript ~6.0** (6.0.3). O typescript-eslint atual (8.75) aceita TypeScript `>=4.8.4 <6.1.0`, então a 7 ainda não serve para lint com tipos. A 6.0 é a última da linha JavaScript, compatível com as ferramentas e já com as depreciações que preparam a 7. **Isto revisa architecture/TD-03**, que dizia "fixar ^5.9 se preciso": na aprovação, registro via `/decide`. Voltar para a 7 é uma revisão quando o typescript-eslint a suportar. Alternativa: ~5.9.
- `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `noFallthroughCasesInSwitch`, `verbatimModuleSyntax`, `isolatedModules`.
- Project references: `tsconfig.app.json` (src sem testes), `tsconfig.api.json` (api, shared, src/domain), `tsconfig.test.json` (testes), `tsconfig.node.json` (vite.config, tools).
- Alias: `@/` → `src/`, `@shared/` → `shared/`.

## 4. Lint e formato

- ESLint 10 (flat config) + typescript-eslint `strictTypeChecked` + `stylisticTypeChecked`, eslint-plugin-react-hooks 7, eslint-plugin-jsx-a11y; regra própria contra cor crua (item 9).
- Prettier 3 (formato), com eslint-config-prettier.
- **Zero warnings** (`--max-warnings 0`) nos gates.
- No salvamento (editor): Prettier e ESLint. Nos gates: tudo.
- Em `check:commit`, arquivos de teste passam pelo lint sem as regras que dependem de tipo (o import ainda pode não existir); `check:fast` aplica o lint completo.

Alternativa: Biome 2 (uma ferramenta, muito mais rápida), com menos regras baseadas em tipos.

## 5. Regras de arquitetura

dependency-cruiser 18 com as regras do item 1, mais: sem ciclos; `src/` e `api/` sem o texto `SERVICE_ROLE`/`service_role` (TD-13, por regra de lint `no-restricted-syntax`); `api/` não importa `@supabase/supabase-js` exceto `api/health.ts` e `api/keepalive.ts` (TD-02, TD-17). Roda em `check:commit`. Alternativa: eslint-plugin-boundaries (dentro do lint, mas sem detecção de ciclos tão clara).

## 6. Código morto

knip 6: arquivos não usados, exports não usados, dependências não usadas ou faltando. Roda em `check:fast` e `check`.

## 7. Testes

| Nível | Ferramenta | Onde | Banco |
|---|---|---|---|
| Unitário | Vitest 5 (projeto `unit`), jsdom, Testing Library para componentes | `src/**/*.test.ts(x)`, `api/**/*.test.ts` | nenhum |
| Funções `/api` | Vitest, handlers chamados com `Request`; fontes externas simuladas com MSW 3 e respostas gravadas | `api/**/*.test.ts`, respostas em `tests/fixtures/` | nenhum |
| Integração | Vitest (projeto `integration`), serial | `tests/integration/` | ver abaixo |
| Ponta a ponta | Playwright 1.65, Chromium, serial | `tests/e2e/` | pilha local |

**Banco nos testes de integração:**
- **SQL e RLS:** cada execução cria um banco descartável (`test_<aleatório>`) no Postgres local, aplica as migrações, roda os testes como papel `authenticated` com `request.jwt.claims` (prova "cada um só o seu", TD-06) e apaga o banco no fim.
- **Acesso a dados via `supabase-js`:** o PostgREST só enxerga o banco da pilha, então esses testes rodam na pilha local, cada um com contas de teste criadas na hora (factory) e apagadas no fim. O RLS por dono isola esses dados dos do desenvolvedor. A chave de admin da pilha local só existe em `tests/support/` (proibida em `src/` e `api/`, item 5).

Factories em `tests/factories/` (primeira: `createTestUser`). Fixtures em `tests/fixtures/`. O e2e usa o app subido pelo `env:start` e o sobe se a URL de saúde não responder.

## 8. Ferramenta de navegador

Playwright com Chromium (`npx playwright install chromium`, rodado pelo `env:start` na primeira vez). O avaliador usa os specs de e2e e um script `npm run browser:shot -- <caminho>` que abre a página e salva uma captura em `.local/shots/`. Alternativa: Claude in Chrome (já conectado nesta máquina), mas depende do navegador pessoal e não roda no CI.

## 9. Base de UI

- **Tokens** em `src/ui/theme.css` (`@theme` do Tailwind 4), com a paleta padrão do Tailwind desligada (`--color-*: initial`): só existem as cores do projeto. Tokens: fundo e superfícies (tema escuro), texto, destaque, sucesso, alerta, erro; **cor por plataforma** (switch, switch2, ps5, pc, 3ds, já com os tons do PRD F02); degradê por aba (variáveis, valores finais na F02); tipografia (`--font-display`, `--font-body`, escala); espaçamento; raio; sombra.
- **Componentes base** em `src/ui/`: `Button`, `TextField` (campo com rótulo, ajuda e erro), `PageShell` (topo, conteúdo, espaço para a navegação inferior da F02), `Message` (informação, erro, "sem internet"), `Card`, `Badge`.
- **Página inicial** da F00 feita só com eles (mostra "SavePoint" e o estado do ambiente).
- **Gate de cor crua:** regra de lint que rejeita, fora de `src/ui/theme.css`, hexadecimais, `rgb(`/`hsl(`/`oklch(` e classes Tailwind de valor arbitrário de cor (`bg-[#...]`).
- A identidade visual (fontes display, valores do degradê, "cara de menu de console") vem na F02 trocando valores, sem mudar componentes.

Alternativa: shadcn/ui (componentes copiados, Radix + Tailwind). Para um visual próprio de console, componentes próprios mais primitivos Radix sob demanda (diálogo, folha) dão menos código para adaptar.

## 10. Arquivos de referência

Todos usados pelo app ou pelo gate; nenhum é demonstração a apagar depois.

| Tipo | Arquivo |
|---|---|
| Página | `src/pages/home/HomePage.tsx` |
| Hook de dados + chamada à `/api` | `src/data/api-client.ts`, `src/data/health.ts` (`useHealth`) |
| Cliente Supabase | `src/data/supabase.ts` |
| Endpoint | `api/health.ts` (+ `api/_lib/http.ts`) |
| Migração | `supabase/migrations/<ts>_health.sql` (função `public.health()`, usada também pelo keep-alive) |
| Componente base | `src/ui/Button.tsx` |
| Teste unitário | `src/ui/Button.test.tsx`, `api/health.test.ts` |
| Teste de integração | `tests/integration/health.test.ts` (conta de teste + chamada autenticada) e `tests/integration/rls-harness.test.ts` (banco descartável) |
| Teste e2e | `tests/e2e/home.spec.ts` |
| Factory | `tests/factories/user.ts` |

Domínio e tabela com RLS não existem na F00 (seriam demonstração): a primeira tabela com dono (F01) e a primeira regra de domínio (F03) entram na coluna "Copiar de" da guideline quando forem feitas.

## 11. Git hooks

husky 9, instalado pelo script `prepare` (roda no `npm install`/`npm ci`):
- `.husky/pre-commit`: `npm run check:commit`;
- `.husky/commit-msg`: `node .claude/hooks/commit-msg.js "$1"`.

O `env:start` confere se os hooks estão ativos (`core.hooksPath`) e roda `npx husky` se não estiverem. Alternativa: lefthook (config YAML, paralelo), menos difundido.

## 12. CI

Há remoto: `node .claude/check.mjs --github` gera `.github/workflows/check.yml`, ajustado para subir o Supabase local (`npx supabase start`) e instalar o Chromium antes do `check.mjs --ci`. Roda em push para `develop` e `main` e em pull requests. O preview da Vercel por PR (TD-16) vem da integração Vercel–GitHub, configurada fora do repositório.

## 13. Onde o desenvolvimento roda ⚠️

| Opção | O que significa aqui |
|---|---|
| **1. Serviços em containers, app nativo (recomendada)** | O Supabase CLI sobe Postgres, Auth e PostgREST no Docker; Vite, Vitest e Playwright rodam no Windows. Recarga rápida, depuração simples, lista curta de comandos permitidos |
| 2. App e testes em containers também | Igual ao CI, mas observação de arquivos lenta no Windows e comandos mais longos para o agente |
| 3. Dev container com o agente dentro | Isola o agente da máquina e permite liberar mais comandos; exige WSL2 e mais configuração |

Recomendo **1**: projeto pequeno, uma pessoa, Docker já instalado. Reverter para 3 depois é acrescentar um `.devcontainer/`, sem mudar o código.

## 14. Ambiente local ⚠️

- **Comandos:** `npm run env:start` · `env:stop` · `env:reset` · `env:status` (scripts Node em `tools/env/`).
- **`env:start`:** confere Docker e hooks; instala o Chromium se faltar; lê a branch atual; prepara a configuração local da pilha; escolhe portas livres; sobe a pilha; recria o banco se a branch mudou (abaixo) ou aplica migrações pendentes; escreve `.env.local`; sobe o Vite em segundo plano (log em `.local/logs/app.log`, pid em `.local/app.pid`); espera a URL de saúde e imprime `http://127.0.0.1:<porta>`.
- **Banco por branch (uma pilha só, recriada na troca):** há uma única pilha Supabase local (`project_id = savepoint`). O `env:start` lê a branch atual a cada execução e compara com a branch gravada no `.env.local` (`SAVEPOINT_DB_BRANCH`); se for diferente, ou se o valor estiver ausente ou inválido, recria o banco a partir das migrações e do seed da branch atual (`supabase db reset` só na pilha local) e grava a branch nova. Linhas inválidas do `.env.local` são descartadas. Custo aceito: os dados locais são perdidos a cada troca de branch (o seed os recria).
- **Portas:** padrão Vite 5173, Supabase 54321 (API), 54322 (banco), 54323 (Studio), 54324 (e-mails). Se uma estiver ocupada, o `env:start` escolhe a próxima livre, grava numa configuração gerada em `.local/supabase/` (a partir de `supabase/`, rodada com `--workdir`) e no `.env.local`, e informa. Nunca para container de outro projeto.
- **`/api` local:** um plugin do Vite (`tools/vite-api.ts`) encaminha `/api/<nome>` para o handler em `api/<nome>.ts`, com o mesmo formato das Vercel Functions (`Request` → `Response`). Assim o ambiente sobe sem login na Vercel. Alternativa: `vercel dev` (exige conta e projeto ligado).
- **`env:reset`:** recria o banco local a partir das migrações e do seed da branch atual (só a pilha local do projeto).
- **Seed e usuário de teste:** `supabase/seed.sql` cria `dev@savepoint.local` / `savepoint-dev`. O login por e-mail e senha fica ligado **só na configuração local**; em produção só Google (TD-10). Como o e2e entra no app é decidido na F01.
- **Saúde:** `GET /api/health` responde 200 com `{ app: "ok", db: "ok" }` chamando `public.health()` com a chave pública; 503 quando o banco não responde.
- **Valores da máquina:** `.env.local` e `.local/` não são versionados; `.env.example` versionado com os padrões. Chaves do IGDB e Google para uso local ficam em `.env.local`.

Alternativa (não escolhida): uma pilha Supabase por branch, com dados preservados por branch, ao custo de ~30 s por troca e um volume por branch.

## 15. Comandos de gate

| Comando | O que roda | Quando |
|---|---|---|
| `npm run check:commit` | `tsc -b` de `tsconfig.app.json` e `tsconfig.api.json`; dependency-cruiser; ESLint (testes sem regras de tipo); Prettier `--check` | pre-commit (~15 s) |
| `npm run check:fast` | typecheck de tudo (testes incluídos); ESLint completo; Prettier; dependency-cruiser; knip | fim da implementação e de cada correção |
| `npm run check` | `check:fast` + testes unit + integração + e2e + `vite build` | verificação da feature, merge, release |

`node .claude/check.mjs` roda `npm run check` mais segredos e dependências (configurado em `.claude/check.json`). Um teste vermelho que importa um módulo ainda inexistente passa no `check:commit` e falha no `check:fast`.

## 16. Guideline de código

Fontes (`.claude/skills/guideline/reference/sources.md`): React — vercel-labs `react-best-practices` (ignorar o que é específico do Next.js); Node.js — mcollina `skills/node` (para as funções `/api`; a sugestão de rodar TypeScript por type stripping vale só para `tools/`, as funções são empacotadas pela Vercel); estilo TypeScript — ECC `rules/typescript/coding-style.md` (sem `patterns.md`). **Condição da aprovação:** antes de usar qualquer regra do ECC, a lista das regras tiradas de lá, com o motivo de cada uma, é mostrada ao usuário para aprovação.

Escolhas que ela deve fazer: exports nomeados (default só onde a Vercel exige); componentes de função; acesso a dados só por hooks de `src/data`; regras sempre em `src/domain` com o número da regra no nome do teste; sem `any`; datas pelo módulo do domínio (TD-08); cada função `/api` confere o token (exceto `health` e `keepalive`); cada fonte externa num adaptador com status próprio (TD-05, TD-14); cores e espaços só por tokens; textos da interface em pt-BR.

## 17. Permissões da stack (`stack/permissions.json`)

Permitir (com o par `PowerShell(...)`): `npm run *`, `npm install`, `npm ci`, `npx vitest *`, `npx playwright *`, `npx prettier *`, `npx eslint *`, `npx tsc *`, `npx knip *`, `npx depcruise *`, `npx supabase status *`, `npx supabase migration new *`, `npx supabase migration list *`, `npx supabase gen types *`, `npx supabase db diff *`, `docker ps *`, `docker logs *`.

Negar: `npx supabase db reset *` (usar `env:reset`), `npx supabase db push *`, `npx supabase link *`, `npx supabase stop --no-backup *`, `docker volume rm *`, `docker system prune *`, `npx vercel *`.

## 18. AGENTS.md (seções `[STACK]`)

```markdown
## Environment

- Start: `npm run env:start` (Supabase local da branch + app em segundo plano); app em `http://127.0.0.1:5173` (ou a porta que o comando imprimir).
- Stop: `npm run env:stop`. Reset do banco: `npm run env:reset`. Estado: `npm run env:status`.
- Trocar de branch e rodar `env:start` recria o banco local com as migrações e o seed da branch (dados locais anteriores se perdem).
- Saúde: `http://127.0.0.1:<porta>/api/health`.
- Test user (seed, só local): `dev@savepoint.local` / `savepoint-dev`.
- Requer Docker rodando. Portas e chaves locais em `.env.local` (gerado, não versionado); padrões em `.env.example`.

## Quality gates

- **`node .claude/check.mjs`: whether the work can be delivered.**
- `npm run check`: typecheck, lint (zero warnings), dependency-cruiser, knip, testes unit, integração e e2e, build.
- `npm run check:fast`: o mesmo sem as suítes de teste e sem build.
- `npm run check:commit`: código de produção (tipos, arquitetura) + lint e formato; é o pre-commit.

## Code

- Camadas em `src/`: `app` → `pages` → `ui` / `data` → `domain`; `lib` genérico. `domain` é puro (sem React, Supabase ou fetch). `api/` não importa `src/` exceto `src/domain`; contratos app↔api em `shared/`. Garantido pelo dependency-cruiser.
- Funções `/api`: um arquivo por função em `api/`; código compartilhado em `api/_lib/`; sem acesso ao banco (exceto `health` e `keepalive`); nenhuma chave `service_role` em `src/` ou `api/`.
- Banco: migrações SQL em `supabase/migrations/` (`npx supabase migration new <nome>`); toda tabela com dono e RLS; tipos gerados em `src/data/database.types.ts` (`npm run db:types`).
- Cores, fontes, espaços e raios só por tokens de `src/ui/theme.css`.
- Alias `@/` = `src/`, `@shared/` = `shared/`.

## Tests

- Browser: Playwright (Chromium); captura com `npm run browser:shot -- <caminho>`.
- Unit ao lado do código (`*.test.ts(x)`); integração em `tests/integration/`; e2e em `tests/e2e/`; factories em `tests/factories/`; fixtures em `tests/fixtures/`.
- Integração SQL/RLS usa banco descartável criado por execução; integração via `supabase-js` usa a pilha local com contas de teste criadas e apagadas pela factory.
- Fontes externas (IGDB, HLTB, nota) simuladas com MSW nos testes; nunca chamadas de verdade nos gates.
```

**Gotchas propostos** (das notas de stacks anteriores):
- Rodar o Vitest com a letra do drive maiúscula (`D:\...`); com `d:` todas as suítes falham com "Cannot read properties of undefined (reading 'config')".
- Scripts com fim de linha LF (`.gitattributes` já cuida).
- Subir o app só pelo `env:start`, nunca `npm run dev` direto no shell do agente (o comando não retorna).
- Clone onde o `prepare` não rodou faz commit sem gates: o `env:start` confere os hooks.
