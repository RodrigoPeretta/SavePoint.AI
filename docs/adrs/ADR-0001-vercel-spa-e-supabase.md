---
id: ADR-0001
title: Um deployável na Vercel (SPA PWA + /api) com Supabase gerenciado
status: Accepted
date: 2026-12-09
decision: architecture/TD-01
features: [project]
supersedes: []
depends_on: []
relates_to: []
---

# ADR-0001: Um deployável na Vercel (SPA PWA + /api) com Supabase gerenciado

## Contexto
O SavePoint é um app pessoal, usado por uma pessoa no celular. Ele precisa de login, banco com isolamento por conta e um backend mínimo para guardar chaves (IGDB, IA) e contornar o CORS de HowLongToBeat e Metacritic. Não há orçamento para servidores, e o usuário já usa esse modelo em outros projetos pessoais.

## Decisão
O app é um único deployável na Vercel: uma SPA instalável (PWA) e funções serverless em `/api`, saindo do mesmo repositório. Banco, autenticação e RLS ficam no Supabase gerenciado.

## Opções consideradas
- **Front e backend separados, com API própria num servidor**: dá controle total, mas exige um servidor para manter e pagar. Foi descartada porque não traz ganho para uma pessoa.
- **Vercel (SPA + `/api`) + Supabase**: tem o menor número de peças, é grátis no uso pessoal e é um padrão conhecido. O custo é depender de dois fornecedores.

## Consequências
- Mais fácil: deploy único, previews por PR e nenhum servidor para administrar.
- Mais difícil: tudo precisa caber nos limites dos planos gratuitos (pausa do Supabase, número de funções, sem backups).
- Agora precisamos: manter o Supabase acordado (architecture/TD-17) e oferecer exportação dos dados (F15).
- Trade-off aceito: dependência de Vercel e Supabase.
- Reversibilidade: difícil, porque trocar de plataforma exige refazer autenticação, RLS e deploy.

## Amendments
<!-- dated entries, append-only -->
