# Review: F02 Estrutura do app

**Run:** 2026-12-09   **Scope:** full   **Base:** 28a7ca6   **Head:** 41e92ea
**Dimensions:** general, security
**Verdict:** changes-requested

Cobertura conferida com `check-coverage.mjs`: general leu 56 de 56 arquivos alterados; security leu 9 de 9 arquivos com gatilho de segurança.

## Blocking (fixer, this cycle)

Nenhum.

## Fix now (small, in the diff; fixer, same cycle)

| ID | Severity | Dimension | File:line | Title | Fix |
|----|----------|-----------|-----------|-------|-----|
| R-ARCH-01 | MEDIUM | general | src/ui/PlatformDot.tsx:2 | PlatformDot redeclara a união de chaves de plataforma em vez de importá-la do catálogo do domínio | Usar `import type { PlatformKey } from '@/domain/platforms/catalog'` e tipar `COLOR_CLASSES` como `Record<PlatformKey, string>` (verificar se dependency-cruiser permite `ui` → `domain`; o developer registrou como ruling que não permite) |
| R-CODE-02 | LOW | general | src/data/auth.ts:107 | Uma renovação recusada pelo servidor depois da sessão mantida offline termina em `signed-out` em vez de `expired` | No ramo `SIGNED_OUT`, se a sessão foi mantida offline e o usuário não clicou em Sair, definir `EXPIRED` para que apareça "Sua sessão expirou" |

### R-ARCH-01
- **Evidence:** `/** Platform keys of the catalog (same literals as src/domain/platforms/catalog.ts). */ type PlatformDotKey = 'switch' | 'switch2' | ... | 'mobile';`
- **Fix:** importar `PlatformKey` do catálogo para manter uma única fonte de verdade das chaves.

### R-CODE-02
- **Evidence:** `window.addEventListener('online', () => { void supabase().auth.getSession(); });` combinado com o ramo `INITIAL_SESSION` que define `signed-in` a partir de `sessionKeptOffline()`.
- **Fix:** opcional; distinguir logout do usuário de recusa do servidor no handler de `SIGNED_OUT`.

## Debt (goes to docs/tech-debt.md)

Nenhum.

## Refuted (transparency)

Nenhum (sem achados CRITICAL/HIGH, nenhum cético despachado).

## Dimensions

| Dimension | Status | Findings (C/H/M/L) |
|-----------|--------|--------------------|
| general | ok | 0/0/1/1 |
| security | ok | 0/0/0/0 |
