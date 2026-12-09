---
id: ADR-0004
title: Toda tabela tem dono e RLS "cada um só vê e altera o seu"
status: Accepted
date: 2026-12-09
decision: architecture/TD-06
features: [project]
supersedes: []
depends_on: [ADR-0005]
relates_to: [ADR-0002]
---

# ADR-0004: Toda tabela tem dono e RLS "cada um só vê e altera o seu"

## Contexto
Na v1 o SavePoint tem uma só pessoa, mas o PRD pede que ele fique preparado para várias contas. A F01 exige que uma conta não consiga ler nem alterar dados de outra, **nem por chamada direta ao banco**. Como o app grava direto do navegador com a chave pública do Supabase (ADR-0002), qualquer filtro feito só no app pode ser contornado.

## Decisão
Toda tabela de dados tem a conta dona, e políticas de Row Level Security em todas elas garantem que cada conta só vê e altera as próprias linhas. Isso vale também para as escolhas do usuário (plataformas, categorias, Som).

## Opções consideradas
- **Filtrar por conta só no app**: é mais simples de escrever, mas não atende ao critério "nem por chamada direta ao banco". Foi descartada.
- **Dono + RLS em todas as tabelas**: a regra vale para o app e para chamadas diretas, e o app fica pronto para mais pessoas sem construir nada para isso. O custo é que toda tabela nova precisa de política.

## Consequências
- Mais fácil: abrir para mais pessoas no futuro e gravar do navegador com segurança.
- Mais difícil: cada tabela nova exige política e teste de isolamento.
- Agora precisamos: escrever as políticas na mesma migração que cria a tabela e testar o isolamento contra um Postgres real.
- Trade-off aceito: um pouco de cerimônia num app de uma pessoa.
- Reversibilidade: difícil, porque retirar ou acrescentar dono depois é migrar todos os dados.

## Amendments
<!-- dated entries, append-only -->
