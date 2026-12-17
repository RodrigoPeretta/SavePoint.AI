---
features: [F06]
status: decided
date: 2026-12-16
scope: "De onde vêm a nota da crítica e o tempo de jogo, e como são lidos"
supersedes: []
---

# Technical decisions: Nota e tempo de jogo

Evidência comum, de 2026-12-16: uma função temporária publicada no preview da Vercel (PR #12, commits 1e84416 e 45aa0ce, já removida) leu 2 páginas do Metacritic, 1 página de jogo do HowLongToBeat e fez 7 buscas por título no HowLongToBeat; todas responderam, com o jogo certo. Uma amostra de 18 jogos das plataformas do dono foi medida da máquina local no IGDB e no Metacritic.

## TD-01: Fonte da nota da crítica

**Layer:** backend
**Driver:** PRD F06 (nota da crítica da plataforma do cadastro) e Q1.
**Context:** o Metacritic não tem API oficial; a Q1 dependia de saber se ele barra a função publicada.

**Options:**
- **A. Metacritic, lido da página do jogo**: a página traz a nota de cada plataforma. Prós: é a nota que o dono usa; 17 de 18 páginas da amostra abriram. Contras: quebra se a página mudar; o endereço é montado a partir do título.
- **B. Metacritic, com a nota do IGDB como reserva**: Prós: cobre mais jogos. Contras: a nota do IGDB é uma só para todas as plataformas e vem de poucas críticas (Mario Kart World: 92 contra 86).
- **C. OpenCritic pela API**: Prós: API oficial. Contras: exige cadastro e chave no RapidAPI; preço e limites não confirmados.

**Recommendation:** A, porque o teste publicado passou e é a única com nota por plataforma já confirmada.
**Decision:** A. Metacritic, lido da página do jogo (decidido pelo dono em 2026-12-16)
**Trade-offs accepted:** a leitura pode quebrar quando o site mudar; a falha fica isolada na fonte, a nota existente é mantida e pode ser digitada. Um jogo pode não ter nota na plataforma do cadastro (Death Stranding no PS5). Os termos de uso do Metacritic não foram conferidos.
**Reversibility:** easy, é um adaptador isolado (architecture/TD-05).
**ADR candidate:** no, troca de fonte dentro da estrutura já decidida.

## TD-02: Fonte do tempo de jogo

**Layer:** cross-layer
**Driver:** PRD F06 (Main + Extra e Main, em horas; identificação do HowLongToBeat guardada no primeiro acerto).
**Context:** o HowLongToBeat não tem API oficial. Desde dezembro de 2026, responde com um desafio anti-robô a clientes que se passam por navegador ou usam o `curl`, e atende quem se identifica pelo próprio nome.

**Options:**
- **A. HowLongToBeat, com o IGDB como reserva e a origem mostrada na tela**: Prós: a fonte com mais dados primeiro; o IGDB (`game_time_to_beats`: `hastily` equivale a Main, `normally` a Main + Extra) cobre o que faltar, com a chave que já existe. Contras: duas fontes para o mesmo campo e uma origem para guardar.
- **B. Só IGDB**: Prós: API oficial e estável. Contras: médias de poucos envios (2 a 46 na amostra) e 3 de 18 jogos sem Main + Extra.
- **C. Só HowLongToBeat**: Contras: jogo ausente lá fica sem tempo.

**Recommendation:** B, por ser oficial; o dono preferiu A, pela qualidade dos dados.
**Decision:** A. HowLongToBeat, com o IGDB quando o HowLongToBeat não tiver o tempo, informando na tela que veio do IGDB (decidido pelo dono em 2026-12-16)
**Trade-offs accepted:** o `robots.txt` do HowLongToBeat proíbe coleta automática sem autorização e fecha `/api`, onde fica a busca; o dono foi informado e aceitou para uso pessoal, com poucas chamadas e só sob demanda. As requisições se identificam como SavePoint, nunca como navegador; se o site passar a recusar, vale como falha da fonte, sem tentar contornar.
**Reversibility:** easy, são adaptadores isolados; sem o HowLongToBeat, o IGDB já atende o mesmo campo.
**ADR candidate:** no, escolha de fonte, fácil de reverter.

## TD-03: Biblioteca para ler o HowLongToBeat

**Layer:** backend
**Driver:** TD-02; pedido do dono de usar a biblioteca pronta com mais uso.
**Context:** `/api` usa só TypeScript em Node.js 24 (architecture/TD-05). Downloads de 2026-11-16 a 2026-12-15 no npm e do último mês no PyPI.

**Options:**
- **A. `howlongtobeat-ts`**: 2.735 downloads; versão 1.3.2 de 2026-12-12, MIT. Prós: TypeScript; busca por título e por id; identifica-se pelo nome e reconhece a página de desafio como recusa. Contras: projeto de um mantenedor; a leitura por id é experimental.
- **B. `howlongtobeatpy`**: 9.928 downloads; versão 1.0.25, MIT. Prós: a mais usada no geral. Contras: exige uma função em Python, fora do ambiente local, dos gates e da architecture/TD-05.
- **C. `howlongtobeat` (Node)**: 2.354 downloads. Contras: última versão de 2023; usa identificação aleatória de navegador, o que hoje cai no desafio.

**Recommendation:** A, porque é a mais usada em TypeScript e acertou 7 de 7 jogos na Vercel.
**Decision:** A. `howlongtobeat-ts` (decidido pelo dono em 2026-12-16)
**Libraries:** howlongtobeat-ts@^1.3.2
**Trade-offs accepted:** dependência de um projeto pequeno para acompanhar as mudanças do site; fica atrás do adaptador, com a identificação do SavePoint configurada em `userAgents`.
**Reversibility:** easy, só o adaptador conhece a biblioteca.
**ADR candidate:** no, detalhe de um adaptador.

## Summary

| ID | Decision | Recommendation | Choice | Reversibility | ADR |
|----|----------|----------------|--------|---------------|-----|
| TD-01 | Fonte da nota da crítica | A | A. Metacritic, página do jogo | easy | no |
| TD-02 | Fonte do tempo de jogo | B | A. HowLongToBeat, com IGDB de reserva e origem na tela | easy | no |
| TD-03 | Biblioteca do HowLongToBeat | A | A. howlongtobeat-ts | easy | no |
