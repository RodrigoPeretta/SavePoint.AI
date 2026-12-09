---
id: ADR-0006
title: Layout do repositório em camadas, com regras de import garantidas pelo gate
status: Accepted
date: 2026-12-09
decision: project-base/TD-01
features: [project]
supersedes: []
depends_on: [ADR-0002]
relates_to: []
---

# ADR-0006: Layout do repositório em camadas, com regras de import garantidas pelo gate

## Contexto
O app concentra as regras de negócio num domínio em TypeScript puro e grava direto no Supabase. As funções `/api` são proxies sem estado e sem banco (ADR-0002). As telas (Backlog, Meus jogos, De olho, Zerados, Painel) são visões do mesmo cadastro de jogos e compartilham quase todo o domínio e o acesso a dados. Os agentes copiam o que já existe: a primeira organização das pastas define o padrão de todas as features, e mudá-la depois mexe em todos os imports.

## Decisão
Organizamos `src/` em camadas: `app` → `pages` → `ui`/`data` → `domain`, mais `lib` para utilitários genéricos. As funções ficam em `api/`, com o código compartilhado em `api/_lib/`. Os contratos entre o app e a `/api` ficam em `shared/`, e também há `supabase/`, `tests/` e `tools/`. As regras de import (o domínio não importa nada de fora dele, `src/` nunca importa `api/`, uma página não importa outra, `api/` só importa `shared/` e `src/domain`) são garantidas pelo dependency-cruiser no `check:commit`.

## Opções consideradas
- **Camadas em `src/`**: deixa o domínio isolado e verificável e segue a arquitetura. O custo é que o código de uma tela fica espalhado entre camadas. Escolhida.
- **Pastas por feature (`src/features/<x>/`)**: junta tudo de uma tela, mas aqui as telas dividem o mesmo domínio e os mesmos dados, e a divisão repetiria código ou criaria imports cruzados entre features. Descartada.

## Consequências
- Mais fácil: testar as regras numeradas sem React, Supabase ou rede; saber onde cada coisa entra; manter a `/api` sem acesso ao banco.
- Mais difícil: uma mudança de tela costuma tocar `pages`, `data` e às vezes `domain`.
- Agora precisamos: configurar o dependency-cruiser com estas regras na F00 e listar a camada de cada arquivo de referência na guideline.
- Trade-off aceito: imports entre camadas restritos; uma página não importa outra.
- Reversibilidade: difícil, porque mover pastas depois mexe em todos os imports e nas regras do gate.

## Amendments
<!-- dated entries, append-only -->
