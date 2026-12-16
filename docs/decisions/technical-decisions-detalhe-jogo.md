---
features: [F04, F05, F10, F11, F14, F15]
status: decided
date: 2026-12-10
scope: "Histórico de datas de lançamento, cadeado por campo e registro das zeradas, criados pela F04 e usados por Atualizar, Zerados, Painel, Importação e Exportação"
supersedes: []
---

# Technical decisions: Detalhe do jogo

## TD-01: Histórico de datas gravado por trigger no banco

**Layer:** backend
**Driver:** PRD R13 ("toda mudança de data entra no histórico"), F04 (edição manual da data e linha do tempo), F05 (Atualizar), F14 (importação). architecture/TD-02 diz que gravações de jogo + histórico vindas do app não têm transação e deixou a consistência para a spec da F05; adicionar-jogo/TD-03 adiou o histórico para lá. A F04 é a primeira a mudar datas, então decide agora.

**Options:**
- **A. Tabela `release_history` (dono + RLS) e trigger `after insert or update` em `games`**: a cada inserção, e a cada update em que precisão ou data mudam, o banco grava uma entrada (precisão, data, instante). Prós: atômico com a gravação do jogo; vale para F04, F05 e F14 sem código extra; nenhuma tela esquece de gravar. Contras: R13 vive em SQL, não em `src/domain` (exceção à G2, provada por teste de integração `R13: ...`).
- **B. Função SQL (RPC) que atualiza o jogo e grava o histórico**: Prós: atômico. Contras: todo caminho que muda data tem de passar pela função; o update comum de `games` continuaria podendo pular o histórico.
- **C. App grava em sequência (jogo, depois histórico)**: Prós: regra toda no domínio. Contras: falha no meio deixa o histórico incompleto, justamente o que o adiamento (R14) lê.

**Recommendation:** A, porque é o único caminho em que nenhuma gravação de data escapa do histórico.
**Decision:** A. Trigger no banco (decidido pelo usuário em 2026-12-10)
**ADR:** ADR-0008 (docs/adrs/ADR-0008-historico-de-datas-por-trigger.md)
**Trade-offs accepted:** R13 é aplicada pelo banco; o domínio só formata e ordena as entradas. Jogos já cadastrados recebem, na migração, uma entrada com o instante do cadastro. O guideline ("caminho definido na spec da F05") passa a apontar para esta TD (`/guideline update`).
**Reversibility:** moderate, trocar o trigger por outro caminho exige reescrever as gravações de F04 e F05.
**ADR candidate:** yes. Resolve o ponto que architecture/TD-02 deixou aberto, põe uma regra numerada no banco e vai ser perguntado ("por que trigger?").
**Revisions:**
- 2026-12-16: o trigger também copia para a entrada se a mudança pode contar como adiamento (`games.release_counts_as_delay` → `release_history.counts_as_delay`), e o histórico passa a vir embutido na coleção em vez de consulta própria (atualizar/TD-01). Why: correção à mão (R29) e troca de região (R28) entram no histórico sem contar no selo, e as listas precisam do contador.

## TD-02: Cadeado por campo como lista no próprio jogo

**Layer:** backend
**Driver:** PRD F04 (campo editado à mão ganha cadeado), A1 (Atualizar não sobrescreve campo com cadeado, F05), F06 (nota e tempo também terão cadeado), F15 (exporta cadeados).

**Options:**
- **A. Coluna `games.locked_fields text[] not null default '{}'`** com `check` dos nomes válidos (`release`, `cover`, `category`; F06 acrescenta os seus por migração do `check`). Prós: vem com a coleção (architecture/TD-15), sem consulta extra. Contras: novo campo travável exige mudar o `check`.
- **B. Uma coluna booleana por campo**: Contras: uma coluna por campo, migração a cada um.
- **C. Tabela `game_locks`**: Contras: outra consulta, dono e RLS para um dado pequeno.

**Recommendation:** A.
**Decision:** A. Lista no próprio jogo (decidido pelo usuário em 2026-12-10)
**Trade-offs accepted:** os nomes travados são chaves estáveis do domínio (`LockableField` em `src/domain/games/locks.ts`).
**Reversibility:** easy.
**ADR candidate:** no.

## TD-03: Cada zerada é um registro próprio, gravado com o status por funções SQL atômicas

**Layer:** backend
**Driver:** PRD F04 (Zerei com mês/ano, nota e comentário), decisão do usuário na spec da F04 ("eu rejogo": cada zerada conta no seu ano; "Desfazer Zerei"), F10 (Zerados por mês), F11 (zerados por ano), F14 (importação de zerados), F15 (exportação).

**Options:**
- **A. Tabela `game_completions` (dono + RLS, FK composta para `games`, apagada com o jogo) e funções SQL `complete_game` e `undo_completion` (`security invoker`)** que gravam a zerada e o status do jogo juntos. Prós: rejogar guarda cada zerada no seu mês; Zerei e Desfazer são atômicos (nenhuma zerada solta com o jogo fora de Zerado). Contras: duas funções SQL; a coleção carrega as zeradas embutidas.
- **B. Campos de zerada no próprio jogo**: Prós: simples. Contras: rejogar apaga a zerada anterior; não atende o pedido do usuário.
- **C. Tabela de zeradas gravada pelo app em sequência**: Contras: falha no meio deixa zerada sem status ou status sem zerada.

**Recommendation:** A.
**Decision:** A. Tabela `game_completions` + funções atômicas (modelo decidido pelo usuário em 2026-12-10; funções SQL escolhidas na spec pela atomicidade)
**ADR:** ADR-0009 (docs/adrs/ADR-0009-zeradas-como-registros-com-funcoes-sql.md)
**Trade-offs accepted:** as validações de R20 e R21 ficam no domínio (mensagens) e no banco (`check` e as funções); "mês não pode ser futuro" só no app, porque depende do fuso do aparelho (architecture/TD-08). F10 e F11 contam linhas de `game_completions`, não jogos com status `ZERADO`.
**Reversibility:** moderate, mudar a forma exige migrar as zeradas.
**ADR candidate:** yes. Muda o que "zerado" significa para F10, F11, F14 e F15 e cria o primeiro caminho de gravação por função SQL.
