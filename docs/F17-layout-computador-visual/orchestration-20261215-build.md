# Orchestration: F17 Layout para computador e novo visual

<!-- STATUS PANEL: rewritten at every step change -->
| | |
|---|---|
| **Agora** | Etapa 3: developer implementando as 5 fases |
| **Branch** | f17-layout-computador-visual (de develop, base 0483a38) |
| **Ciclo** | 0 de 3 · faixa completa |
| **Contrato** | ainda não avaliado |
| **Revisão** | ainda não feita |
| **Início** | 2026-12-15T12:53Z |
<!-- /STATUS PANEL -->

## Etapas
| Etapa | Papel / agente | Resultado | Tempo | Tokens |
|---|---|---|---|---|
| 1 Preparação | orquestrador | documentos já commitados (4257445); check:fast verde; ambiente no ar | - | - |
| 2 Testes | tester (`Tester F17 — failing tests`) | commit da43cfa; e2e novos: 53 vermelhos, 9 verdes de regressão (rodados de novo pelo orquestrador) | 27m | 270k |

## Registro
- preparação: branch certa, árvore limpa, nada em develop que falte aqui
- linha de base: `npm run check:fast` verde no commit 4257445

## Investigações
| O quê | Início | Como terminou |
|---|---|---|
| `env:start` falhou: porta 54322 em uso | 12:54Z | o Spotify usava a porta como porta de saída, caso que `portFree` não detecta. Um processo temporário do orquestrador ocupou 127.0.0.1:54322 (encerra sozinho em 4 min) e o script escolheu 54323 para o Postgres. Nenhum arquivo do projeto mudou |

## Divergências e substituições
- O relatório do tester trazia contagens que não fechavam e dois verdes não investigados. A nova execução mostrou 62 testes e2e: 53 falham e 9 passam (UI-PHONE-02, UI-OFF-01 celular, UI-PLAT-06, UI-PLAT-08, UI-GRAD-01 nos dois tamanhos, UI-GRAD-02 celular, UI-HERO-01 no computador, UI-EMPTY-02), todos comportamento que já existe e deve continuar.
