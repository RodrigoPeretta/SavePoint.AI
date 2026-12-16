---
features: [F05, F03, F06, F07, F14, F15]
status: decided
date: 2026-12-16
scope: "Como o adiamento é contado e de qual região sai a data de lançamento do IGDB"
supersedes: []
---

# Technical decisions: Atualizar

## TD-01: Contador de adiamentos calculado do histórico, embutido na coleção

**Layer:** cross-layer
**Driver:** PRD R14 (selo "Adiado (n×)"), F07 ("Z adiados" no topo), decisão do dono de que correção à mão e troca de região entram no histórico sem contar.
**Context:** o histórico é gravado por trigger (detalhe-jogo/TD-01). As listas precisam do contador de todos os jogos (architecture/TD-15).

**Options:**
- **A. Marca por entrada do histórico (`counts_as_delay`) e contador calculado no domínio, com o histórico embutido na consulta da coleção**: Prós: um dado só, sem contador que possa divergir; vale para as mudanças já registradas; a regra fica em TypeScript. Contras: a coleção carrega o histórico de cada jogo.
- **B. Coluna com o contador em `games`**: Prós: leitura direta. Contras: mais um valor para manter igual ao histórico; as mudanças antigas exigiriam preenchimento em SQL com a regra duplicada.

**Recommendation:** A, porque o histórico de uma pessoa é pequeno e não há valor derivado para divergir.
**Decision:** A. Marca por entrada e contador calculado (escolhida na spec da F05, com as regras do dono de 2026-12-16)
**Trade-offs accepted:** a marca viaja por `games.release_counts_as_delay`, que o trigger copia; toda gravação de lançamento pelo app informa a marca e a origem juntas. `false` quer dizer "nunca conta"; `true`, "conta se R14 disser que sim".
**Reversibility:** moderate, guardar o contador depois é possível a partir do histórico.
**ADR candidate:** no. Está na emenda da ADR-0008.

## TD-02: Data do IGDB por ordem fixa de regiões, com a origem guardada no jogo

**Layer:** domain
**Driver:** decisão do dono em 2026-12-16: a data mais cedo entre todas as regiões perde adiamentos, cria adiamentos falsos e marca "Lançado" antes da hora.
**Context:** documentação do IGDB (https://api-docs.igdb.com/#release-date, lida em 2026-12-16): `release_dates.region` está descontinuado e foi trocado por `release_region`, referência a `release_date_regions` (campo `region`, texto); `status` é referência a `release_date_statuses` (campo `name`, texto). Regiões do enum: europe 1, north_america 2, australia 3, new_zealand 4, japan 5, china 6, asia 7, worldwide 8, korea 9, brazil 10. A documentação não lista os nomes de `status`; o blog do IGDB (https://medium.com/igdb/release-dates-2-0-is-here-8dd5db5cff80) cita Alpha, Beta, Canceled, Early-Access, Full release e Offline.

**Options:**
- **A. Ordem fixa de regiões (Brasil, mundial, América do Norte, Europa, outras) entre as que têm data, com TBD só quando nenhuma tem, e a origem da data guardada em `games.release_origin`**: Prós: a mesma região é comparada com ela mesma; troca de região é reconhecida. Contras: uma coluna a mais.
- **B. A data mais cedo entre as regiões (como na F03)**: Contras: os três erros do driver.
- **C. Região escolhida nas Configurações**: Contras: mais uma tela sem pedido.

**Recommendation:** A.
**Decision:** A. Ordem fixa de regiões com a origem guardada (decidido pelo dono em 2026-12-16)
**Trade-offs accepted:** nomes de região e de situação são lidos por texto, pelo expansor do IGDB (`release_region.region`, `status.name`), e comparados sem maiúsculas, espaços, hífens e sublinhados, porque a documentação não garante os códigos; nome desconhecido de região vale "sem região" e de situação vale lançamento completo. A região vence antes da precisão: "2027" do Brasil vence 15/03/2027 mundial. TBD fica fora dessa ordem (decidido pelo dono em 2026-12-16): se o Brasil passa de uma data para TBD e outra região tem data, vale a da outra região e a mudança não conta como adiamento (R28). Sem data em região nenhuma, a origem é a da primeira região com TBD, e R14 e R28 decidem se conta.
**Reversibility:** easy, a escolha fica em `src/domain/games/igdb-release.ts`.
**ADR candidate:** no. Regra de domínio, fácil de reverter.
**Revisions:**
- 2026-12-16: a troca de origem passa a contar como adiamento quando o registro atual da origem anterior, na mesma resposta do IGDB, também adiou pela R14 e a data mostrada também é adiamento (R28). Isso substitui a decisão do mesmo dia sobre o TBD: se o Brasil passa de uma data para TBD e vale a data mais tarde de outra região, conta. Para isso, `/api/game-data` envia também a data de cada origem (`releasesByOrigin`), com o desempate da R27; a busca não muda, e o banco também não. Why: a regra anterior escondia adiamentos reais quando o registro de uma região nova aparecia junto com o adiamento (decisão do dono). Quando a origem anterior adiou, mas a data mostrada não é adiamento, não conta: o selo ficaria ao lado de uma data igual ou mais cedo.

## Summary

| ID | Decision | Recommendation | Choice | Reversibility | ADR |
|----|----------|----------------|--------|---------------|-----|
| TD-01 | Contador de adiamentos calculado do histórico embutido | A | A | moderate | no |
| TD-02 | Data do IGDB por ordem fixa de regiões, com a origem guardada | A | A | easy | no |
