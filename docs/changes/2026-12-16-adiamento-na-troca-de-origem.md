# Adiamento escondido na troca de região (R28)

**O que mudou:** quando a data do IGDB passa a vir de outra região ou de outro tipo de lançamento, o Atualizar compara a data guardada com o registro atual da origem anterior. Se ela também adiou, e a data mostrada é adiamento, o jogo ganha "Adiado (n×)". `/api/game-data` passa a enviar a data de cada origem (`releasesByOrigin`).

**Por quê:** a troca de origem nunca contava, e isso escondia adiamentos reais. Exemplo: mundial de 15/03/2027 para 20/09/2027, com o registro do Brasil surgindo na mesma atualização. Pedido e decidido pelo dono em 2026-12-16.

**Regras:** R28 mudou. R14 e R27 continuam iguais. A decisão anterior sobre TBD foi substituída (atualizar/TD-02, Revisions): origem anterior que vira TBD conta, se a data mostrada for adiamento.

**Como foi verificado:** testes escritos antes da correção, de domínio, da `/api` e de tela (contrato da F05: SVC-REGION-04, API-DATA-01, UI-REFRESH-10). As respostas do IGDB são simuladas.

**Risco:** baixo. Sem migração e sem mudança na busca. App novo com função antiga funciona como antes: a troca não conta.

**Na revisão, olhar:** `mayCountAsDelay` em `src/domain/games/delay.ts` e os limites conhecidos na spec da F05, seção 6.
