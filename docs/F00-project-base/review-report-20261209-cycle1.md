# Review: F00 Base do projeto

**Run:** 20261209-cycle1   **Scope:** fix-diff (cycle 1)   **Base:** 81c7ce0   **Head:** de1956a
**Dimensions:** general, security
**Verdict:** clean

## Blocking (fixer, this cycle)

Nenhum.

## Fix now (small, in the diff; fixer, same cycle)

Nenhum.

## Debt (goes to docs/tech-debt.md)

Nenhum novo.

## Refuted (transparency)

Nenhum.

## Status dos achados do ciclo anterior

| ID | Resultado |
|----|-----------|
| R-SEC-01 | corrigido (headers + CSP em `vercel.json`; revisor de segurança confirmou que cobre `/api/*` e as rotas da SPA) |
| R-ARCH-01 | parcialmente corrigido: `databaseIsUp` em `api/_lib/database.ts`; mover supabase-js para `api/_lib` contradiz project-base/TD-05 e CLI-GATE-10 (disputado, vai para o teste humano / `/decide`) |
| R-TEST-01 | corrigido (3 casos novos na HomePage) |
| R-SEC-02 | disputado pelo fixer: spec S23 / spec.md:116 dizem que keepalive não confere token; vai para o teste humano / `/decide` |

## Notas do revisor de segurança (não são achados)

- CSP compatível com o `index.html` atual (um script de módulo externo). Um futuro vite-plugin-pwa com script inline exigirá ajuste.
- OAuth Google do Supabase (F01) é redirect de topo: `form-action 'self'` e `frame-ancestors 'none'` não afetam. Domínio customizado do Supabase exigiria atualizar `connect-src`.

## Dimensions

| Dimension | Status | Findings (C/H/M/L) |
|-----------|--------|--------------------|
| general | ok (9/9 arquivos) | 0/0/0/0 |
| security | ok (6/6 arquivos) | 0/0/0/0 |
