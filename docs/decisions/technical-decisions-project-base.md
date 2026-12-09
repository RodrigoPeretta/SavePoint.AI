---
features: [project]
status: decided
date: 2026-12-09
scope: "Base do projeto (F00): layout, ferramentas, testes, hooks, CI, ambiente local, gates, guideline e permissões"
supersedes: []
---

# Technical decisions: Base do projeto

Origem: `docs/project-base-proposal.md` (aprovada em 2026-12-09, em bloco, com as mudanças do usuário nos itens 14 e 16). Cada TD resume uma área; o detalhe está na proposta.

## TD-01: Layout do repositório e regras de camada

**Layer:** repository
**Driver:** architecture/TD-02 (domínio puro no app, `/api` proxy sem banco); necessidade de regras testáveis sem infraestrutura.
**Context:** Primeira escolha da base; as regras de arquitetura (TD-05) a garantem.

**Options:**
- **A. Camadas em `src/` (`app` → `pages` → `ui`/`data` → `domain`, `lib`), `api/` com `api/_lib/`, `shared/` (contratos app↔api), `supabase/`, `tests/`, `tools/`**: Pros: domínio isolado e verificável; segue a arquitetura. Cons: código de uma tela fica espalhado em camadas.
- **B. Pastas por feature (`src/features/<x>/`)**: Pros: tudo de uma tela junto. Cons: as telas compartilham quase todo o domínio e os dados (um único "jogo").

**Recommendation:** A, porque as telas são visões do mesmo cadastro e o domínio é compartilhado.
**Decision:** A. Camadas em `src/` + `api/` + `shared/` + `supabase/` + `tests/` + `tools/`
**ADR:** ADR-0006 (docs/adrs/ADR-0006-layout-e-camadas.md)
**Trade-offs accepted:** imports entre camadas restritos (tabela da proposta, item 1); uma página não importa outra.
**Reversibility:** hard, mover pastas depois mexe em todo import e nas regras do gate.
**ADR candidate:** yes, estrutural, será perguntado "por que essa divisão?" e deve durar.

## TD-02: Gerenciador de pacotes e runtime

**Layer:** repository
**Driver:** architecture/TD-05 (Node.js 24 nas funções).
**Context:** —

**Options:**
- **A. npm 11 com `package-lock.json`; Node 24 em `.nvmrc`, `engines` e `engine-strict`; campo `packageManager`**: Pros: já instalado, padrão da Vercel. Cons: mais lento que pnpm.
- **B. pnpm**: Cons: sem ganho relevante num pacote só.

**Recommendation:** A.
**Decision:** A. npm 11 + Node 24 fixado
**Trade-offs accepted:** instalação um pouco mais lenta.
**Reversibility:** easy.
**ADR candidate:** no.

## TD-03: Configurações do TypeScript

**Layer:** repository
**Driver:** architecture/TD-03 (TypeScript, com fixação de versão anterior se as ferramentas não suportarem a 7).
**Context:** typescript-eslint 8.75 aceita TypeScript `>=4.8.4 <6.1.0`. A versão foi registrada como revisão de architecture/TD-03.

**Options:**
- **A. TypeScript ~6.0, `strict` + `noUncheckedIndexedAccess`, `noImplicitOverride`, `noFallthroughCasesInSwitch`, `verbatimModuleSyntax`, `isolatedModules`; project references (app, api, test, node); alias `@/` e `@shared/`**: Pros: a versão mais próxima da 7 que as ferramentas suportam. Cons: troca para a 7 depois.
- **B. TypeScript ~5.9**: Cons: mais distante da 7.

**Recommendation:** A.
**Decision:** A. TypeScript ~6.0 com `strict` e extras
**Libraries:** typescript@~6.0
**Trade-offs accepted:** migrar para a 7 quando o typescript-eslint suportar (revisão via `/decide`).
**Reversibility:** easy.
**ADR candidate:** no.

## TD-04: Lint e formato

**Layer:** repository
**Driver:** gates com zero warnings; regras baseadas em tipos.
**Context:** Depende de TD-03.

**Options:**
- **A. ESLint 10 + typescript-eslint `strictTypeChecked`/`stylisticTypeChecked` + react-hooks + jsx-a11y; Prettier 3; `--max-warnings 0`; no `check:commit`, testes sem regras de tipo**: Pros: padrão, regras com tipos. Cons: mais lento.
- **B. Biome 2**: Cons: menos regras com tipos.

**Recommendation:** A.
**Decision:** A. ESLint 10 + typescript-eslint + Prettier 3, zero warnings
**Libraries:** eslint@^10, typescript-eslint@^8.75, eslint-plugin-react-hooks@^7, eslint-plugin-jsx-a11y, prettier@^3.10, eslint-config-prettier
**Trade-offs accepted:** lint completo só no `check:fast`.
**Reversibility:** easy.
**ADR candidate:** no.

## TD-05: Regras de arquitetura

**Layer:** repository
**Driver:** TD-01; architecture/TD-02 e TD-13.
**Context:** Depende de TD-01.

**Options:**
- **A. dependency-cruiser com as regras de camada e sem ciclos; regra de lint contra `service_role` em `src/` e `api/`; `api/` sem `@supabase/supabase-js` exceto `health` e `keepalive`**: Pros: ferramenta dedicada, detecta ciclos. Cons: mais uma configuração.
- **B. eslint-plugin-boundaries**: Cons: ciclos menos claros.

**Recommendation:** A.
**Decision:** A. dependency-cruiser + regras de lint de segurança
**Libraries:** dependency-cruiser@^18
**Trade-offs accepted:** nenhum relevante.
**Reversibility:** easy.
**ADR candidate:** no.

## TD-06: Código morto

**Layer:** repository
**Driver:** gate `check:fast`.
**Context:** —

**Options:**
- **A. knip (arquivos, exports e dependências)**: Pros: mantido e completo.
- **B. ts-prune**: Cons: sem manutenção.

**Recommendation:** A.
**Decision:** A. knip
**Libraries:** knip@^6
**Trade-offs accepted:** nenhum.
**Reversibility:** easy.
**ADR candidate:** no.

## TD-07: Infraestrutura de testes

**Layer:** cross-layer
**Driver:** TDD do kit; architecture/TD-06 (RLS testável); fontes externas frágeis (TD-05).
**Context:** Depende de TD-13.

**Options:**
- **A. Vitest 5 (projetos `unit` e `integration`), Testing Library + jsdom, MSW 3 com respostas gravadas em `tests/fixtures/`, Playwright 1.65 (e2e serial); unit ao lado do código; integração SQL/RLS em banco descartável por execução; integração via `supabase-js` na pilha local com contas criadas e apagadas pela factory**: Pros: ferramentas padrão; RLS provado. Cons: dois modos de integração.
- **B. Vitest Browser Mode para componentes**: Cons: mais lento, sem ganho agora.

**Recommendation:** A.
**Decision:** A. Vitest + Testing Library + MSW + Playwright
**Libraries:** vitest@^5.1, @testing-library/react@^16, msw@^3, @playwright/test@^1.65
**Trade-offs accepted:** a chave de admin da pilha local existe em `tests/support/` (proibida em `src/` e `api/`).
**Reversibility:** moderate, os testes dependem da API do runner.
**ADR candidate:** no.

## TD-08: Ferramenta de navegador

**Layer:** repository
**Driver:** o avaliador precisa abrir o app.
**Context:** Depende de TD-07.

**Options:**
- **A. Playwright Chromium, com `npm run browser:shot -- <caminho>`**: Pros: o mesmo do e2e, roda no CI.
- **B. Claude in Chrome**: Cons: depende do navegador pessoal.

**Recommendation:** A.
**Decision:** A. Playwright Chromium
**Trade-offs accepted:** nenhum.
**Reversibility:** easy.
**ADR candidate:** no.

## TD-09: Base de UI

**Layer:** frontend
**Driver:** PRD F02 (tema escuro, cor por plataforma, fonte display); architecture/TD-03 (Tailwind).
**Context:** A identidade visual vem na F02 trocando valores.

**Options:**
- **A. Tokens em `src/ui/theme.css` (`@theme`, paleta padrão desligada); componentes próprios (`Button`, `TextField`, `PageShell`, `Message`, `Card`, `Badge`); primitivos Radix sob demanda; lint rejeita cor crua fora do tema**: Pros: visual próprio sem adaptar uma biblioteca. Cons: escrever os componentes.
- **B. shadcn/ui**: Cons: mais código a adaptar para a cara de console.

**Recommendation:** A.
**Decision:** A. Tokens + componentes próprios + Radix sob demanda
**Libraries:** tailwindcss@^4.3
**Trade-offs accepted:** componentes complexos (diálogo, folha) escolhidos por feature.
**Reversibility:** moderate.
**ADR candidate:** no.

## TD-10: Git hooks

**Layer:** repository
**Driver:** kit (pre-commit `check:commit`, commit-msg `.claude/hooks/commit-msg.js`), ativos após clone e install.
**Context:** Depende de TD-14.

**Options:**
- **A. husky 9 via `prepare`; `env:start` confere `core.hooksPath`**: Pros: o mais difundido. Cons: depende do `prepare`.
- **B. lefthook**: Cons: menos difundido.

**Recommendation:** A.
**Decision:** A. husky 9
**Libraries:** husky@^9
**Trade-offs accepted:** nenhum.
**Reversibility:** easy.
**ADR candidate:** no.

## TD-11: CI

**Layer:** repository
**Driver:** remoto com PR (AGENTS.md).
**Context:** Depende de TD-14.

**Options:**
- **A. `.github/workflows/check.yml` gerado pelo kit (`check.mjs --github`), com Supabase local e Chromium, em push para `develop`/`main` e em PR**: Pros: o mesmo gate local e remoto. Cons: execução de alguns minutos.
- **B. Só o preview da Vercel**: Cons: sem gate.

**Recommendation:** A.
**Decision:** A. GitHub Actions do kit
**Trade-offs accepted:** tempo de CI com Supabase.
**Reversibility:** easy.
**ADR candidate:** no.

## TD-12: Onde o desenvolvimento roda

**Layer:** repository
**Driver:** Windows, uma pessoa, Docker instalado.
**Context:** —

**Options:**
- **A. Serviços (Supabase) em containers, app nativo**: Pros: recarga rápida, lista curta de permissões. Cons: o agente roda direto na máquina.
- **B. App e testes em containers**: Cons: observação de arquivos lenta no Windows.
- **C. Dev container com o agente dentro**: Cons: WSL2 e mais configuração.

**Recommendation:** A.
**Decision:** A. Supabase em containers, app nativo
**Trade-offs accepted:** sem isolamento do agente.
**Reversibility:** moderate, acrescentar `.devcontainer/` depois.
**ADR candidate:** no.

## TD-13: Ambiente local

**Layer:** repository
**Driver:** kit (um comando, fallback de porta, banco por branch, seed, saúde).
**Context:** Depende de TD-12. Decisão do usuário: uma pilha só, recriada na troca de branch.

**Options:**
- **A. Uma pilha Supabase local (`project_id = savepoint`); `env:start/stop/reset/status` em `tools/env/`; o `env:start` compara a branch atual com `SAVEPOINT_DB_BRANCH` do `.env.local` e, se diferente, ausente ou inválida, recria o banco com migrações e seed; portas com fallback gravadas numa configuração gerada em `.local/supabase/` e no `.env.local`; `/api` local por plugin do Vite; seed `dev@savepoint.local` / `savepoint-dev` com login por senha só local; `GET /api/health` via `public.health()`**: Pros: leve, sem passo manual na troca de branch. Cons: dados locais perdidos a cada troca.
- **B. Uma pilha Supabase por branch**: Pros: dados preservados por branch. Cons: ~30 s por troca, um volume por branch.

**Recommendation:** B na proposta; o usuário escolheu A.
**Decision:** A. Uma pilha só, banco recriado na troca de branch
**Trade-offs accepted:** dados locais se perdem ao trocar de branch (o seed os recria).
**Reversibility:** moderate, mudar o script de ambiente.
**ADR candidate:** no.

## TD-14: Comandos de gate

**Layer:** repository
**Driver:** `.claude/skills/_shared/checks.md`.
**Context:** Depende de TD-03 a TD-07.

**Options:**
- **A. `check:commit` (tipos de produção, dependency-cruiser, ESLint com testes sem regras de tipo, Prettier); `check:fast` (tudo menos testes e build, com knip); `check` (`check:fast` + unit + integração + e2e + build)**: Pros: teste vermelho pode ser commitado antes do código.

**Recommendation:** A.
**Decision:** A. Três gates conforme a proposta
**Trade-offs accepted:** nenhum.
**Reversibility:** easy.
**ADR candidate:** no.

## TD-15: Guideline de código

**Layer:** cross-layer
**Driver:** kit (guideline lida por tester, developer, fixer e reviewer).
**Context:** Condição do usuário: as regras vindas do ECC são mostradas, com o motivo, e aprovadas antes de entrar.

**Options:**
- **A. Fontes: vercel-labs `react-best-practices` (sem o específico do Next.js), mcollina `skills/node` (type stripping só em `tools/`), ECC `rules/typescript/coding-style.md` (sem `patterns.md`, com aprovação prévia regra a regra)**: Pros: fontes revisadas pelo kit.
- **B. Só documentação oficial**: Cons: mais trabalho, menos concreto.

**Recommendation:** A.
**Decision:** A. Três fontes, com aprovação prévia das regras do ECC
**Trade-offs accepted:** nenhum.
**Reversibility:** easy.
**ADR candidate:** no.

## TD-16: Permissões da stack

**Layer:** repository
**Driver:** comandos frequentes dos agentes sem parar para aprovação.
**Context:** Depende de TD-13 e TD-14.

**Options:**
- **A. Lista da proposta (item 17), com destrutivos negados (`supabase db reset`, `db push`, `link`, `stop --no-backup`, `docker volume rm`, `docker system prune`, `vercel`)**: Pros: reset só pelo `env:reset`.

**Recommendation:** A.
**Decision:** A. Lista da proposta
**Trade-offs accepted:** nenhum.
**Reversibility:** easy.
**ADR candidate:** no.

## TD-17: Diretório de trabalho do Supabase CLI

**Layer:** repository
**Driver:** F00, ruling do fixer (commit de1956a), promovida no close-feature.
**Context:** Depende de TD-13. Rodado da raiz, o Supabase CLI lê o `.env.local` do app, aborta em qualquer linha inválida e trata `SUPABASE_*` como override da config (portas gravadas passavam por cima da config gerada). Causa de CLI-ENV-06 e das portas presas.

**Options:**
- **A. CLI sempre com cwd `.local/supabase` (config gerada), via `tools/env/lib.mjs`; o `.env.local` da raiz fica só para o app e os testes**: Pros: `.env.local` não interfere no CLI; portas voltam ao padrão quando liberadas. Cons: um futuro `env()` secreto no `config.toml` precisa chegar por variável de processo ou por um env no workdir.
- **B. CLI na raiz, com o `.env.local` sem prefixo `SUPABASE_*` e sempre válido**: Pros: sem workdir separado. Cons: renomear variáveis usadas por testes e app; frágil a qualquer linha inválida.

**Recommendation:** A.
**Decision:** A. CLI roda em `.local/supabase`
**Trade-offs accepted:** secrets futuros da config do Supabase não vêm do `.env.local` da raiz automaticamente.
**Reversibility:** easy, um parâmetro em `tools/env/lib.mjs`.
**ADR candidate:** no, detalhe de ferramenta local, reversível.

## Summary

| ID | Decision | Recommendation | Choice | Reversibility | ADR |
|----|----------|----------------|--------|---------------|-----|
| TD-01 | Layout e camadas | A | A. Camadas em `src/` + `api/` + `shared/` | hard | yes |
| TD-02 | Pacotes e runtime | A | A. npm 11 + Node 24 | easy | no |
| TD-03 | TypeScript | A | A. ~6.0, strict | easy | no |
| TD-04 | Lint e formato | A | A. ESLint 10 + Prettier 3 | easy | no |
| TD-05 | Regras de arquitetura | A | A. dependency-cruiser | easy | no |
| TD-06 | Código morto | A | A. knip | easy | no |
| TD-07 | Testes | A | A. Vitest + MSW + Playwright | moderate | no |
| TD-08 | Navegador | A | A. Playwright Chromium | easy | no |
| TD-09 | Base de UI | A | A. Tokens + componentes próprios | moderate | no |
| TD-10 | Git hooks | A | A. husky 9 | easy | no |
| TD-11 | CI | A | A. GitHub Actions do kit | easy | no |
| TD-12 | Onde roda | A | A. Supabase em containers, app nativo | moderate | no |
| TD-13 | Ambiente local | B | A. Uma pilha, recriada na troca de branch | moderate | no |
| TD-14 | Gates | A | A. commit / fast / check | easy | no |
| TD-15 | Guideline | A | A. Três fontes, ECC com aprovação prévia | easy | no |
| TD-16 | Permissões | A | A. Lista da proposta | easy | no |
| TD-17 | Cwd do Supabase CLI | A | A. `.local/supabase` | easy | no |
