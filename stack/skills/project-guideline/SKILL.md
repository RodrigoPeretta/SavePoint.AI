---
name: project-guideline
description: "Guideline de código do SavePoint: Golden Rules, onde cada arquivo vai, componentes, erros, dados e testes para TypeScript + React + Vite, Vercel Functions e Supabase. Leia antes de escrever, corrigir ou revisar código neste projeto."
---

# Guideline do SavePoint

TDs decididas e ADRs vencem este arquivo; este arquivo vence fontes externas. Decisões: `docs/decisions/technical-decisions-architecture.md` e `technical-decisions-project-base.md`.

## Golden Rules

Quebrar uma é achado de revisão.

| # | Regra | Quem garante |
|---|---|---|
| G1 | Imports respeitam as camadas (`app` → `pages` → `ui`/`data` → `domain`; `api` só `shared` e `src/domain`); `domain` não importa React, Supabase nem `fetch` | dependency-cruiser (`check:commit`) |
| G2 | Toda regra de negócio numerada (R13, A1, I2...) vive em `src/domain` e tem teste com o número no nome (`it('R14: ...')`); exceção só por TD, quando o banco aplica a regra (R13 por trigger, detalhe-jogo/TD-01), provada por teste de integração com o número | reviewer; `node .claude/check.mjs` (Regras) |
| G3 | Falha esperada é valor, não exceção: domínio e adaptadores devolvem `{ ok: true, value }` ou `{ ok: false, reason }`; `throw` só para bug | reviewer |
| G4 | Dado de fora (fontes externas, request/response da `/api`, env) entra como `unknown` e passa por um esquema Zod antes de ser usado | typescript-eslint `strictTypeChecked` (sem `any`); reviewer |
| G5 | Nenhuma chave `service_role` em `src/` ou `api/`; `api/` não acessa o banco, exceto `health` e `keepalive` (architecture/TD-02, TD-13) | ESLint `no-restricted-syntax`; dependency-cruiser |
| G6 | Cores, fontes, espaços, raios e sombras só por tokens de `src/ui/theme.css`; nada de valor cru em código de feature | ESLint (regra de cor crua); reviewer |
| G7 | Toda tabela nova tem dono e RLS "cada um só o seu" no mesmo SQL da migração, com teste de isolamento (architecture/TD-06) | teste de integração RLS; reviewer |
| G8 | Datas: instantes em UTC; "hoje" e "mês atual" pelo fuso do aparelho, sempre pelas funções de data do domínio; lançamento como precisão + valor (architecture/TD-08) | reviewer |
| G9 | Cada fonte externa num adaptador isolado com status próprio; falha de uma não impede as outras (A5; architecture/TD-05, TD-14) | testes do adaptador com MSW; reviewer |
| G10 | Testes nunca chamam fontes externas de verdade (MSW + `tests/fixtures/`) | MSW com `onUnhandledRequest: 'error'` no setup dos testes |

## Stack

- TypeScript ~6.0 (strict) — https://www.typescriptlang.org/docs/
- React 19.3 — https://react.dev · Vite 8.4 — https://vite.dev · vite-plugin-pwa 2.0 — https://vite-pwa-org.netlify.app
- React Router 8.5 — https://reactrouter.com · TanStack Query 5.108 — https://tanstack.com/query/latest
- Tailwind CSS 4.3 — https://tailwindcss.com/docs · Radix primitives (sob demanda) — https://www.radix-ui.com/primitives
- Zod 4 — https://zod.dev
- Supabase (supabase-js 2.120, CLI 3.5) — https://supabase.com/docs
- Vercel Functions, Node.js 24 — https://vercel.com/docs/functions
- Vitest 5 — https://vitest.dev · Testing Library — https://testing-library.com · MSW 3 — https://mswjs.io · Playwright 1.65 — https://playwright.dev

## Onde as coisas vão

Camadas e regras de import: project-base/TD-01 (ADR-0006), garantidas pelo dependency-cruiser.

| Tipo de arquivo | Pasta | Copiar de |
|---|---|---|
| Página (tela) | `src/pages/<tela>/` | `src/pages/home/HomePage.tsx` (F00) |
| Componente base | `src/ui/` | `src/ui/Button.tsx` (F00) |
| Hook de dados / chamada à `/api` | `src/data/` | `src/data/health.ts`, `src/data/api-client.ts` (F00) |
| Consulta ao Supabase | `src/data/` | `src/data/supabase.ts` (F00); primeira consulta a tabela com dono: F01 |
| Regra de domínio | `src/domain/<assunto>/` | primeira regra: F03 |
| Função `/api` | `api/<nome>.ts` (+ `api/_lib/`) | `api/health.ts`, `api/_lib/http.ts` (F00) |
| Adaptador de fonte externa | `api/_lib/sources/<fonte>.ts` | primeiro adaptador: F03 (IGDB) |
| Contrato app↔api (esquema Zod + tipo) | `shared/` | primeiro contrato: F03 |
| Migração SQL | `supabase/migrations/<timestamp>_<nome>.sql`, criada direto nessa pasta (o `migration new` com `--workdir` grava numa cópia descartável; `AGENTS.md`, Environment) | `supabase/migrations/<ts>_health.sql` (F00); primeira tabela com RLS: F01 |
| Teste unitário | ao lado do código, `*.test.ts(x)` | `src/ui/Button.test.tsx`, `api/health.test.ts` (F00) |
| Teste de integração | `tests/integration/` | `tests/integration/health.test.ts`, `tests/integration/rls-harness.test.ts` (F00) |
| Teste e2e | `tests/e2e/` | `tests/e2e/home.spec.ts` (F00) |
| Factory | `tests/factories/` | `tests/factories/user.ts` (F00) |

## Componentes

- Tokens: `src/ui/theme.css` (`@theme`; a paleta padrão do Tailwind está desligada). Cor por plataforma e degradê por aba são tokens.
- Base: `Button`, `TextField`, `PageShell`, `Message`, `Card`, `Badge` em `src/ui/`. Reusar primeiro; estender depois; criar só quando nenhum serve.
- Widget complexo (diálogo, folha, menu): primitivo Radix envolvido num componente de `src/ui/`; páginas não importam Radix direto.
- Textos da interface em pt-BR.

## Código

- **Tipos explícitos** de parâmetro e retorno em funções exportadas (E1) — ESLint `explicit-module-boundary-types`.
- **União de literais**, nunca `enum` nem `namespace` (E2) — tsconfig `erasableSyntaxOnly`.
- **Sem `any`**; `unknown` + esquema Zod para dado de fora (E3, G4) — typescript-eslint.
- **Domínio imutável**: funções recebem `Readonly<...>` e devolvem objeto novo; `toSorted`/`toReversed`, nunca `sort`/`reverse` em dado recebido (E4, R8) — reviewer; ESLint `no-restricted-syntax` para `.sort()`/`.reverse()`.
- **Resultado** para falha esperada: `type Result<T, R> = { ok: true; value: T } | { ok: false; reason: R }`; `reason` é união de literais (`'not-found' | 'source-down' | ...`), ou lista deles quando a validação devolve todas as recusas de um formulário (`validateGameEdit`, F04).
- **Erros do Supabase** na camada `data` viram exceção dentro da `queryFn`/`mutationFn`, para o TanStack Query mostrar o estado de erro; a página trata `isError`.
- **Log**: sem `console` em `src/`; em `api/` só `console.warn`/`console.error` para falha de fonte, com fonte e motivo (E5; architecture/TD-14) — ESLint `no-console` por pasta.
- **Sem promessa solta**: toda promessa é aguardada, retornada ou tratada — typescript-eslint `no-floating-promises`.
- **Exports nomeados**, sem `export default` (Vercel aceita `export function GET/POST`); exceção só em arquivos de configuração de ferramentas — ESLint `no-restricted-syntax`.
- **Sem barrel** (`index.ts` que reexporta): importe do arquivo — reviewer.
- **Ambiente**: `process.env` só em `api/_lib/env.ts`, `import.meta.env` só em `src/data/env.ts`, ambos validados com Zod na carga; sem `NODE_ENV` para decidir comportamento — ESLint `no-restricted-properties`/`no-restricted-syntax`.

Regras específicas de React (R1–R10): `reference/react.md`. Das funções `/api` (N1–N10): `reference/node.md`. Leia a de React ao mexer em `src/pages`, `src/ui` ou `src/data`; a de Node ao mexer em `api/`.

## Dados

- Coleção da conta carregada numa consulta; filtro e ordenação no aparelho (architecture/TD-15). Listas derivam da coleção em cache, não fazem consultas próprias.
- Toda gravação passa por um hook de mutação em `src/data` que invalida a coleção; páginas nunca chamam `supabase` direto.
- Histórico de lançamento só pelo trigger do banco; o app só lê (detalhe-jogo/TD-01, ADR-0008). Zerei e Desfazer Zerei só pelas funções `complete_game`/`undo_completion` (TD-03, ADR-0009). Gravação em mais de uma tabela que precisa ser atômica vai por função SQL `security invoker` com `set search_path = ''`, nunca em sequência pelo app (architecture/TD-02).
- Migrações SQL só para frente; nunca editar uma migração já commitada (redefinir por `create or replace` numa nova). `delete from` legítimo leva a linha `-- destructive-approved: <motivo>` do dono, numa linha só (`npm run db:check-migrations`). Depois de migrar: `npm run db:types`.
- Ids externos guardados após o primeiro acerto; capa por link do IGDB (architecture/TD-09).

## Testes

- **Unit** (Vitest, `*.test.ts(x)` ao lado do código): domínio, componentes (Testing Library, por papel e texto, nunca por classe), handlers da `/api` chamados com `Request`.
- **Integração** (`tests/integration/`): RLS em banco descartável; acesso via `supabase-js` na pilha local com contas da factory `createTestUser`, apagadas no fim.
- **E2E** (Playwright, `tests/e2e/`): fluxos do contrato no app subido pelo `env:start`.
- Nome do teste em pt-BR descrevendo o comportamento; regra numerada no início (`'A1: campo com cadeado não muda no Atualizar'`).
- Fontes externas: MSW com respostas gravadas em `tests/fixtures/<fonte>/`; cada adaptador tem teste de sucesso, de resposta inesperada (Zod falha → `ok: false`) e de fonte fora do ar/timeout.
- Datas nos testes com relógio fixo (`vi.setSystemTime`) e fuso explícito.

## Mais detalhe

- `reference/react.md`: R1–R10, regras de React escolhidas do vercel-labs `react-best-practices` (MIT).
- `reference/node.md`: N1–N10, regras das funções `/api` escolhidas do mcollina `skills/node` (MIT).
- Regras E1–E5 vêm do ECC `rules/typescript/coding-style.md` (MIT), aprovadas pelo usuário em 2026-12-09.
- Nenhuma skill externa instalada inteira: só as regras filtradas acima.
