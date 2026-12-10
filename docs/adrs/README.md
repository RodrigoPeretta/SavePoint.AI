# ADRs

| ID | Título | Status | Decisão | Features |
|---|---|---|---|---|
| [ADR-0001](ADR-0001-vercel-spa-e-supabase.md) | Um deployável na Vercel (SPA PWA + /api) com Supabase gerenciado | Accepted | architecture/TD-01 | project |
| [ADR-0002](ADR-0002-regras-no-app-api-proxy.md) | Regras de negócio no app e /api como proxy sem estado | Accepted | architecture/TD-02 | project |
| [ADR-0003](ADR-0003-stack-do-front.md) | Front em TypeScript com React, Vite, PWA, React Router, TanStack Query e Tailwind | Accepted | architecture/TD-03 | project |
| [ADR-0004](ADR-0004-isolamento-por-conta-rls.md) | Toda tabela tem dono e RLS "cada um só vê e altera o seu" | Accepted | architecture/TD-06 | project |
| [ADR-0005](ADR-0005-supabase-auth-google.md) | Supabase Auth com Google e sessão padrão do Supabase | Accepted | architecture/TD-10 | project |
| [ADR-0006](ADR-0006-layout-e-camadas.md) | Layout do repositório em camadas, com regras de import garantidas pelo gate | Accepted | project-base/TD-01 | project |
| [ADR-0007](ADR-0007-api-externa-exige-sessao.md) | Funções /api com fonte externa exigem sessão confirmada no Supabase Auth | Accepted | adicionar-jogo/TD-01 | F03 |

## Dependências

Uma seta `A --> B` significa "A depende de B".

```mermaid
flowchart BT
  ADR0002[ADR-0002 Regras no app] --> ADR0001[ADR-0001 Vercel + Supabase]
  ADR0003[ADR-0003 Stack do front] --> ADR0001
  ADR0005[ADR-0005 Supabase Auth] --> ADR0001
  ADR0004[ADR-0004 Dono + RLS] --> ADR0005
  ADR0006[ADR-0006 Layout em camadas] --> ADR0002
  ADR0007[ADR-0007 /api externa exige sessão] --> ADR0002
  ADR0007 --> ADR0005
```

Relacionados (sem dependência): ADR-0002 ↔ ADR-0003, ADR-0002 ↔ ADR-0004.
