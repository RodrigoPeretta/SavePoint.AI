---
id: ADR-0003
title: Front em TypeScript com React, Vite, PWA, React Router, TanStack Query e Tailwind
status: Accepted
date: 2026-12-09
decision: architecture/TD-03
features: [project]
supersedes: []
depends_on: [ADR-0001]
relates_to: [ADR-0002]
---

# ADR-0003: Front em TypeScript com React, Vite, PWA, React Router, TanStack Query e Tailwind

## Contexto
O SavePoint precisa ser um app instalável no celular (F02), com tema por aba, cor de destaque por plataforma e, mais adiante, animações (F16). O usuário já declarou preferência por React + Vite. Os dados vêm do Supabase direto do navegador (ADR-0002), o que exige cache e invalidação após gravar.

## Decisão
O front é uma SPA em TypeScript com React 19 e Vite 8. Usamos vite-plugin-pwa para instalação, React Router para navegação, TanStack Query para o estado vindo do servidor e Tailwind CSS 4 para o estilo, com o tema em variáveis CSS.

## Opções consideradas
- **Framework full-stack (Next.js etc.)**: traz renderização no servidor, mas contraria a preferência declarada e não acrescenta nada a uma SPA logada que fala com o Supabase. Foi descartado.
- **React + Vite com as bibliotecas padrão do ecossistema**: segue a preferência declarada e já resolve cache, rotas e PWA. O custo são várias bibliotecas para manter atualizadas.

## Consequências
- Mais fácil: instalar como PWA, invalidar listas após gravar e aplicar o tema por aba e por plataforma.
- Mais difícil: não há renderização no servidor (irrelevante aqui), e o service worker não oferece uso offline (fora do escopo da v1).
- Agora precisamos: fixar as versões no project-base. A TypeScript 7 só entra se o lint e os testes a suportarem; senão, fica a 5.9.
- Trade-off aceito: animações (F16), gráficos (F11), leitura de xlsx (F14) e IA (F13) ficam para a pesquisa de cada feature.
- Reversibilidade: difícil, porque trocar o framework de UI é reescrever o front.

## Amendments
<!-- dated entries, append-only -->
- 2026-12-09: TypeScript fixado em ~6.0, no lugar da 5.9 prevista em "Agora precisamos". Motivo: typescript-eslint 8.75 aceita TypeScript `>=4.8.4 <6.1.0`, e a 6.0 é a versão mais próxima da 7 que o lint suporta. Volta para a 7 quando o typescript-eslint a suportar. Ver a revisão de architecture/TD-03 e project-base/TD-03.
