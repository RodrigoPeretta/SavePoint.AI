---
id: ADR-0009
title: Cada zerada é um registro próprio, gravado com o status por funções SQL atômicas
status: Accepted
date: 2026-12-10
decision: detalhe-jogo/TD-03
features: [F04]
supersedes: []
depends_on: [ADR-0002, ADR-0004]
relates_to: [ADR-0008]
---

# ADR-0009: Cada zerada é um registro próprio, gravado com o status por funções SQL atômicas

## Contexto
Zerar um jogo grava mês/ano, nota e comentário. O dono rejoga jogos e quer que cada zerada conte no seu ano (F10, F11), além de poder desfazer um Zerei.

Zerar e desfazer mudam duas coisas juntas: o status do jogo e o registro da zerada. O app grava sem transação de banco (ADR-0002). F14 importa e F15 exporta zeradas.

## Decisão
Cada zerada é uma linha de `game_completions`, com dono, RLS e FK composta para `games`, apagada junto com o jogo. Zerei e Desfazer Zerei só acontecem pelas funções `complete_game` e `undo_completion`. As duas são `security invoker` e gravam a zerada e o status do jogo de uma vez.

## Opções consideradas
- **Campos de zerada no próprio jogo**: é simples; mas rejogar apaga a zerada anterior. Perdeu porque não atende o pedido do dono.
- **Tabela de zeradas gravada pelo app em sequência**: não exige SQL além da tabela; mas uma falha no meio deixa zerada sem status ou status sem zerada. Perdeu por consistência.
- **Tabela + funções SQL atômicas** (escolhida): rejogar guarda cada zerada, e Zerei e Desfazer nunca ficam pela metade; o custo são duas funções em SQL.

## Consequências
- Mais fácil: F10 e F11 contam linhas de `game_completions` por mês e ano; Desfazer apaga só a última zerada e volta ao status anterior guardado no jogo.
- Mais difícil: as validações de R20 e R21 ficam no domínio (mensagens) e no banco (`check` e funções). "Mês não pode ser futuro" só no app, porque depende do fuso do aparelho.
- Agora precisamos: carregar as zeradas embutidas na coleção, e nunca gravar `ZERADO` por `update` direto (o banco recusa sem o status anterior).
- Trade-off aceito: os tipos gerados marcam como não nulos os parâmetros da função que aceitam nulo; o app os tipa com um invólucro.
- Reversibilidade: moderada; mudar a forma exige migrar as zeradas.
- Observado na F04: tabela e funções em `20261210180000_game_detail.sql`. `undo_completion` foi redefinida em `20261210183128_undo_completion_one_line_delete.sql`, com o `delete` declarado pela marcação `destructive-approved` do dono. Os testes de integração de R20 e R21 e os e2e de Zerei, Jogar de novo e Desfazer estão verdes.

## Amendments
<!-- dated entries, append-only -->
