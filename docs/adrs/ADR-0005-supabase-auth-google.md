---
id: ADR-0005
title: Supabase Auth com Google e sessão padrão do Supabase
status: Accepted
date: 2026-12-09
decision: architecture/TD-10
features: [project]
supersedes: []
depends_on: [ADR-0001]
relates_to: []
---

# ADR-0005: Supabase Auth com Google e sessão padrão do Supabase

## Contexto
A F01 pede login só com a conta Google, sessão persistente ("nas próximas aberturas, entra direto"), botão Sair e volta à tela de entrada quando a sessão expira. O isolamento por conta (ADR-0004) depende de o banco conhecer quem está chamando.

## Decisão
Usamos o Supabase Auth com o provedor Google. A sessão é a padrão do Supabase: um token de acesso curto e um token de renovação guardados no aparelho e renovados sozinhos. A identidade dessa sessão é o dono usado pelo RLS, e as funções `/api` exigem o mesmo token.

## Opções consideradas
- **Auth.js ou outro provedor externo**: é flexível, mas exige um backend de sessão e uma ponte para o RLS do Supabase. Foi descartado.
- **Supabase Auth + Google**: é integrado ao RLS (`auth.uid()`) e dispensa servidor de sessão. O custo é que o token fica no armazenamento do navegador.

## Consequências
- Mais fácil: sessão persistente sem código próprio e RLS direto pela identidade.
- Mais difícil: a lista de contas autorizadas depende de um mecanismo do Supabase, um auth hook, com alternativa por RLS (architecture/TD-11, a validar na F01).
- Agora precisamos: configurar o provedor Google no Supabase e conferir o token em cada chamada à `/api`.
- Trade-off aceito: token no armazenamento do navegador (sem conteúdo de terceiros no app) e o Google como única forma de entrada.
- Reversibilidade: difícil, porque a identidade é a chave de dono de todos os dados.

## Amendments
<!-- dated entries, append-only -->
