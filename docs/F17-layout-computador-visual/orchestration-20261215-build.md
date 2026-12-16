# Orchestration: F17 Layout para computador e novo visual

<!-- STATUS PANEL: rewritten at every step change -->
| | |
|---|---|
| **Agora** | Conferência humana aprovada em 2026-12-16; fechamento por pull request para develop |
| **Branch** | f17-layout-computador-visual (de develop, base 0483a38) |
| **Ciclo** | 1 de 3 · faixa completa |
| **Contrato** | 52/52 automáticos na execução completa (29138cd) · 4 manuais para o dono |
| **Revisão** | bloqueantes 0 · corrigir agora 0 · dívida 2 |
| **Início** | 2026-12-15T12:53Z |
<!-- /STATUS PANEL -->

## Etapas
| Etapa | Papel / agente | Resultado | Tempo | Tokens |
|---|---|---|---|---|
| 1 Preparação | orquestrador | documentos já commitados (4257445); check:fast verde; ambiente no ar | - | - |
| 2 Testes | tester (`Tester F17 — failing tests`) | commit da43cfa; e2e novos: 53 vermelhos, 9 verdes de regressão (rodados de novo pelo orquestrador) | 27m | 270k |
| 3 Implementação | developer | fases 1 a 5: 972a5c7, c982b58, 4ef87c6, cd9404f, 0ad2725; gate completo vermelho só nos testes em disputa | - | - |
| 3 Disputas A a D | tester | aceitas, testes corrigidos em db15711 sem afrouxar | 3m | - |
| 3 Disputas E a H | tester | aceitas, testes corrigidos em 891c439; 62 e2e novos verdes, teclado 30/30 em repetição | 4m | - |
| 3 Gate completo | orquestrador | `npm run check` verde em 891c439: unit 288, integração 116, e2e 150, build | - | - |
| 4 Revisão | revisores geral e segurança | sem achados a corrigir; R-CODE-01 (LOW) vira dívida; cobertura 68/68 e 11/11 após uma devolução a cada um | 2m | - |
| 4 Contrato | avaliador | `clean`: 50 itens aprovados, 4 manuais | - | - |
| 5 a 7 Correções, sincronização, confirmação | orquestrador | nada a corrigir; develop sem commits novos; código igual ao avaliado | - | - |
| 8 Fechamento | orquestrador | `node .claude/check.mjs`: PODE ENTREGAR; dívida e roteiro de conferência gravados | - | - |
| 5 Ciclo 1, testes | tester | d74b609: 14 vermelhos e 3 verdes de regressão (rodados de novo pelo orquestrador); 2f213f4 corrige uma corrida em `titles` | - | - |
| 5 Ciclo 1, correção | fixer | 0d03ffa (selos e títulos) e 7bd1b26 (formato do selo e licenças das fontes) | 25m | 191k |
| 5 Gate completo | orquestrador | check do kit em 29138cd: PODE ENTREGAR | - | - |
| 5 Revisão da correção | revisor geral | limpa; R-TEST-02 (LOW) vira dívida; cobertura 26/26 após uma devolução | 2m | 84k |
| 5 e 7 Contrato inteiro | avaliador | `clean`: 52 aprovados, 4 manuais; 3 lacunas de cobertura | 6m | 131k |
| 8 Fechamento | orquestrador | dívida e roteiro da rodada 2 gravados; app no ar | - | - |

## Registro
- preparação: branch certa, árvore limpa, nada em develop que falte aqui
- linha de base: `npm run check:fast` verde no commit 4257445
- decisão do dono em 2026-12-15: no computador, "Excluir jogo" fica no fim da coluna direita do Detalhe (desvio de S24 aprovado)

## Investigações
| O quê | Início | Como terminou |
|---|---|---|
| `env:start` falhou: porta 54322 em uso | 12:54Z | o Spotify usava a porta como porta de saída, caso que `portFree` não detecta. Um processo temporário do orquestrador ocupou 127.0.0.1:54322 (encerra sozinho em 4 min) e o script escolheu 54323 para o Postgres. Nenhum arquivo do projeto mudou |

## Divergências e substituições
- O relatório do tester trazia contagens que não fechavam e dois verdes não investigados. A nova execução mostrou 62 testes e2e: 53 falham e 9 passam (UI-PHONE-02, UI-OFF-01 celular, UI-PLAT-06, UI-PLAT-08, UI-GRAD-01 nos dois tamanhos, UI-GRAD-02 celular, UI-HERO-01 no computador, UI-EMPTY-02), todos comportamento que já existe e deve continuar.
- O avaliador foi interrompido pelo limite de uso de 5 horas e retomado às 17h14 (horário local) de onde parou, sem mudança de código.
- O relatório final do avaliador na conversa citava 56 itens aprovados; o contrato tem 54 (50 aprovados e 4 manuais), todos no relatório gravado.
- Os dois revisores voltaram com uma citação errada cada e foram devolvidos uma vez.
- O orquestrador mostrou por engano valores do `.env.local` na saída da sessão (`supabasePass` e `TWITCH_CLIENT_SECRET`); a troca foi recomendada ao dono.
- Conferência humana, rodada 1: H-01 e H-02. Decisões, PRD, spec, plano (fase 6) e contrato atualizados antes dos testes; a triagem do `/decide` foi feita pelo orquestrador, sem o agente `decisions-correlator`.
