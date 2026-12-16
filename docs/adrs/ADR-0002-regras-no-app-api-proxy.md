---
id: ADR-0002
title: Regras de negócio no app e /api como proxy sem estado
status: Accepted
date: 2026-12-09
decision: architecture/TD-02
features: [project]
supersedes: []
depends_on: [ADR-0001]
relates_to: [ADR-0003, ADR-0004]
---

# ADR-0002: Regras de negócio no app e /api como proxy sem estado

## Contexto
As regras de data (R13 histórico, R14 adiamento, R15 Lançado, troca de ano no De olho) e as de atualização (A1 cadeado, A2 valor vazio) valem para todo caminho que muda um jogo: edição manual (F04), Atualizar (F05) e importação (F14). O "Atualizar tudo" (A3) precisa mostrar progresso e permitir Cancelar. Já o `/api` só existe por causa das chaves e do CORS, não por necessidade de gravar no banco.

## Decisão
As funções `/api` só consultam fontes externas e devolvem dados brutos, sem acessar o banco. Um módulo de domínio em TypeScript puro, no app, aplica as regras, e o app grava via `supabase-js` sob RLS. O "Atualizar tudo" é um laço no app, com uma chamada por jogo.

## Opções consideradas
- **`/api/refresh` lê e grava o jogo** (desenho do PEDIDO): deixa a atualização num lugar só, no servidor. Em compensação, as regras de data ganham dois chamadores, a edição manual no app e o Atualizar na função. Foi descartada para não duplicar nem dividir as regras.
- **Regras no Postgres (triggers)**: dá a garantia mais forte em qualquer caminho, mas as regras ficam em plpgsql, difíceis de ler e testar, e divididas entre duas linguagens. Foi descartada pelo custo de manutenção e teste.
- **Domínio no app, `/api` como proxy**: mantém um único caminho de gravação, as funções não têm credencial de banco e o progresso e o Cancelar ficam triviais. O custo é que as regras rodam no navegador.

## Consequências
- Mais fácil: testar as regras numeradas com testes unitários, implementar o progresso e o Cancelar do Atualizar tudo, e manter as funções sem segredo de banco.
- Mais difícil: as gravações de jogo e histórico vindas do app não têm transação de banco, e a spec da F05 define como manter a consistência.
- Agora precisamos: fazer toda mudança de data de lançamento passar pelo mesmo ponto do domínio, seja qual for a origem (edição, Atualizar ou importação).
- Trade-off aceito: as regras rodam no navegador (sob RLS, o usuário só alcança os próprios dados), e o Atualizar tudo só roda com o app aberto.
- Reversibilidade: moderada, porque o módulo de domínio pode ser levado para uma função sem ser reescrito.

## Amendments
<!-- dated entries, append-only -->
- 2026-12-16 (architecture/TD-02, revisão): na edição manual, a mudança de data que contaria como adiamento pergunta se foi adiado ou se é correção; a correção não conta (R29). A consistência entre jogo e histórico ficou resolvida pelo trigger (ADR-0008).
