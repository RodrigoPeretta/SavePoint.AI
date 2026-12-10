---
id: ADR-0007
title: Funções /api com fonte externa exigem sessão confirmada no Supabase Auth
status: Accepted
date: 2026-12-10
decision: adicionar-jogo/TD-01
features: [F03]
supersedes: []
depends_on: [ADR-0002, ADR-0005]
relates_to: []
---

# ADR-0007: Funções /api com fonte externa exigem sessão confirmada no Supabase Auth

## Contexto
A busca da F03 é a primeira função `/api` que usa uma chave de fonte externa: as credenciais Twitch do IGDB. Depois dela vêm a F05 (dados do jogo), a F06 (nota e tempo) e a F13 (IA).

Essas funções são proxies sem estado (ADR-0002) e as chaves ficam só nas variáveis da Vercel (architecture/TD-13). Uma função sem proteção deixa qualquer pessoa com a URL gastar a cota.

Duas restrições pesam na escolha:
- as funções não podem usar supabase-js, exceto `health` e `keepalive` (project-base/TD-05);
- o app tem um único usuário, com volume baixo de chamadas.

## Decisão
Toda função `/api` que usa uma fonte externa exige `Authorization: Bearer <access_token>` da sessão. A função confirma o token chamando `GET <SUPABASE_URL>/auth/v1/user` por `fetch`, com a chave pública, e responde 401 sem usuário válido, antes de tocar na fonte.

## Opções consideradas
- **JWT validado localmente com as chaves públicas (JWKS, `jose`)**: não precisa ir ao Auth; mas traz dependência nova, configuração de chaves por ambiente, e um token revogado continua valendo até expirar. Perdeu por custo sem ganho num app de um usuário.
- **Função pública**: é o mais simples; mas expõe a cota do IGDB e das futuras fontes. Perdeu por risco.
- **Token confirmado no Supabase Auth** (escolhida): não precisa de dependência nova e recusa um token revogado na hora; o custo é uma ida ao Auth por chamada.

## Consequências
- Mais fácil: as funções novas reutilizam `requireUser` de `api/_lib/auth.ts`, e a cota das fontes fica fechada a quem tem conta autorizada.
- Mais difícil: cada chamada soma a latência do Auth, e os testes da função precisam simular `/auth/v1/user` (MSW).
- Agora precisamos: mandar o token da sessão em toda chamada do app às funções com fonte externa, e chamar `requireUser` antes de qualquer acesso à fonte.
- Trade-off aceito: com o Auth fora, a busca falha mesmo com o IGDB no ar.
- Reversibilidade: fácil, porque a verificação vive num único módulo; trocar por JWT local muda só `requireUser`.

## Amendments
<!-- dated entries, append-only -->
