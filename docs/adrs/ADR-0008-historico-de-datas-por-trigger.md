---
id: ADR-0008
title: Histórico de datas de lançamento gravado por trigger no banco
status: Accepted
date: 2026-12-10
decision: detalhe-jogo/TD-01
features: [F04]
supersedes: []
depends_on: [ADR-0002, ADR-0004]
relates_to: [ADR-0009]
---

# ADR-0008: Histórico de datas de lançamento gravado por trigger no banco

## Contexto
A regra R13 diz que toda mudança de data de lançamento entra no histórico. Esse histórico alimenta o adiamento (R14, F05) e a exportação (F15).

As datas mudam por três caminhos: a edição manual (F04), o Atualizar (F05) e a importação (F14). O app grava direto no Supabase, sob RLS e sem transação de banco (ADR-0002). A architecture/TD-02 deixou em aberto como manter o jogo e o histórico consistentes.

A F04 é a primeira feature que muda datas, por isso a decisão foi tomada nela.

## Decisão
Um trigger `after insert or update` em `games` grava uma entrada em `release_history` (precisão, data, instante) a cada cadastro e a cada mudança de precisão ou de data. O app só lê o histórico.

## Opções consideradas
- **Função SQL (RPC) que atualiza o jogo e grava o histórico**: é atômica; mas um `update` comum de `games` continuaria pulando o histórico, e todo caminho teria de lembrar de chamá-la. Perdeu porque não fecha a porta.
- **App grava em sequência (jogo, depois histórico)**: a regra fica toda no domínio; mas uma falha no meio deixa o histórico incompleto, justamente o que o adiamento lê. Perdeu por consistência.
- **Trigger no banco** (escolhida): é atômico com a gravação do jogo e vale para qualquer caminho sem código extra; o custo é ter uma regra numerada em SQL.

## Consequências
- Mais fácil: F05 e F14 mudam a data e o histórico sai sozinho; nenhuma tela esquece de gravá-lo.
- Mais difícil: R13 vive em SQL, não em `src/domain` (exceção à G2 do guideline). A prova fica nos testes de integração `R13: ...`.
- Agora precisamos: ler o histórico por consulta própria (`useReleaseHistory`). Na migração que criou a tabela, cada jogo existente ganhou uma entrada com o instante do cadastro.
- Trade-off aceito: o domínio só formata e ordena as entradas; o texto mostrado é derivado da precisão + data.
- Reversibilidade: moderada; trocar o trigger exige reescrever as gravações de data de F04 e F05.
- Observado na F04: trigger, tabela com RLS e preenchimento em `20261210180000_game_detail.sql`; testes de integração de R13 (cadastro, mudança, outros campos, preenchimento, isolamento) verdes.

## Amendments
<!-- dated entries, append-only -->
- 2026-12-16 (detalhe-jogo/TD-01, revisão): o trigger também copia se a mudança pode contar como adiamento (R28, R29), e o app lê o histórico embutido na coleção, não mais por consulta própria (atualizar/TD-01).
