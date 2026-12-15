---
features: [F02]
status: decided
date: 2026-12-09
scope: "Estrutura do app (F02): catálogo de plataformas e seleção da conta; fonte display e ícone da PWA; sessão sem conexão"
supersedes: []
---

# Technical decisions: Estrutura do app

## TD-01: Catálogo de plataformas no código e seleção guardada na conta

**Layer:** cross-layer
**Driver:** PRD F02 (Minhas plataformas, padrão Switch, Switch 2, PS5, PC, 3DS; cor por plataforma), F03 (escolha de plataforma só entre Minhas plataformas; busca no IGDB com filtro de plataforma); architecture/TD-07 (escolhas do usuário como dados da conta, "combinados com dados de referência").
**Context:** architecture/TD-07 deixou para a spec da F02 como a lista padrão chega a cada conta. A F03 precisa do id de plataforma do IGDB e as telas precisam de uma cor por plataforma.

**Options:**
- **A. Catálogo fixo no código (`src/domain/platforms/`: chave estável, nome; cor por chave no tema; id do IGDB acrescentado na F03) e, na conta, só a seleção: `account_preferences.my_platforms text[]`, nulo = nunca escolheu, vale o padrão do domínio**: Pros: nada a semear por conta; a regra do padrão fica no domínio, testável; cor e id do IGDB ficam junto da plataforma; jogos guardam a chave, então remover da seleção não toca neles. Cons: plataforma nova exige mudar o código; o usuário não cria plataformas.
- **B. Tabela `account_platforms` com uma linha por plataforma da conta, semeada no primeiro acesso**: Pros: o usuário poderia criar plataformas. Cons: semeadura por conta, cor e id do IGDB para plataformas livres, mais casos na F03.
- **C. Catálogo de referência numa tabela sem dono**: Cons: foge da convenção "toda tabela de `public` tem dono" (login-acesso/TD-01) ou exige schema à parte lido pelo app.

**Recommendation:** A, porque cobre o PRD sem semeadura e deixa a cor e o mapeamento do IGDB num lugar só.
**Decision:** A. Catálogo fixo no código + seleção em `account_preferences.my_platforms` (decidido pelo usuário em 2026-12-09)
**Trade-offs accepted:** sem plataformas criadas pelo usuário na v1; acrescentar uma plataforma é uma mudança de código. Chaves desconhecidas guardadas (plataforma retirada do catálogo) são ignoradas na leitura.
**Reversibility:** easy, migrar a seleção para uma tabela própria é uma migração pequena.
**ADR candidate:** no, detalha architecture/TD-07 sem escolha estrutural nova.

## TD-02: Fonte display e ícone da PWA

**Layer:** frontend
**Driver:** PRD F02 (fonte display nos títulos, "cara de menu de console"; PWA instalável com nome e ícone SavePoint); CSP do `vercel.json` (`font-src 'self'`).
**Context:** project-base/TD-09 deixou a identidade visual para a F02. A CSP impede fontes de CDN.

**Options:**
- **A. Chakra Petch servida pelo app via `@fontsource/chakra-petch` (só os pesos usados); fonte do sistema no corpo; ícone provisório em SVG com os PNGs gerados por `@vite-pwa/assets-generator`, gerados por script e versionados em `public/`**: Pros: sem dependência de CDN, compatível com a CSP; trocar o ícone é trocar o SVG e rodar o script. Cons: duas dependências de desenvolvimento/fonte a mais.
- **B. Fontes e PNGs copiados à mão para `public/`**: Cons: sem versão nem licença rastreadas; regerar o ícone é trabalho manual.

**Recommendation:** A. Fonte e gerador escolhidos pelo usuário em 2026-12-09 (Chakra Petch; ícone provisório gerado).
**Decision:** A. `@fontsource/chakra-petch` + `@vite-pwa/assets-generator`
**Libraries:** @fontsource/chakra-petch@^5, @vite-pwa/assets-generator@^1, vite-plugin-pwa@^2.0 (architecture/TD-03)
**Trade-offs accepted:** o ícone é provisório; a arte final pode substituir o SVG depois.
**Reversibility:** easy.
**ADR candidate:** no.
**Revisions:**
- 2026-12-15: os títulos das telas e o nome "SavePoint" ao lado do logotipo passam a usar a Jersey 10 (letra pixelada), servida pelo app via `@fontsource/jersey-10@^5` (OFL 1.1, só o peso 400). A Chakra Petch continua no nome do jogo no Detalhe e nos demais títulos (cartões, diálogos, listas vazias). Why: escolha do dono na conferência da F17, entre quatro fontes renderizadas com os títulos do app; é a mais legível e a mais próxima da letra do logotipo.

## TD-03: Sessão mantida sem conexão

**Layer:** frontend
**Driver:** spec F02 S17 (o token vence sem internet e a sessão continua; renova quando a conexão volta); F01 S13 (sessão recusada pelo servidor = "Sua sessão expirou").
**Context:** ruling da implementação (712804e), promovido no fechamento da F02. Toda feature que depende da sessão herda este comportamento.

**Options:**
- **A. Detectar a sessão "mantida offline" pela sessão guardada que sobrevive à falha de restauração**: se `INITIAL_SESSION` chega sem sessão mas a sessão guardada continua no storage (validada com Zod), o app fica logado com ela; um listener de `online` pede renovação. Funciona porque o supabase-js 2.120 remove a sessão guardada só quando o servidor recusa a renovação (`_callRefreshToken` → `_removeSession` → `SIGNED_OUT`), e `SIGNED_OUT` sem clique em Sair vira "expirada". Pros: nenhum estado próprio de sessão; recusa do servidor continua sendo expiração. Cons: depende de um comportamento interno da biblioteca.
- **B. Guardar a sessão numa cópia própria e decidir offline/expirada por conta própria**: Cons: duplica o estado de sessão do supabase-js e arrisca divergir dele.

**Recommendation:** A, porque cobre S17 e S13 sem duplicar o estado de sessão.
**Decision:** A. Sessão guardada que sobrevive à falha de rede (decidido pelo usuário no fechamento da F02, 2026-12-10)
**Trade-offs accepted:** uma mudança no supabase-js nessa regra quebra o comportamento; os testes `src/data/auth.offline.test.tsx` e `src/data/auth.reconnect.test.tsx` acusam a mudança ao atualizar a biblioteca. Uma renovação logo após voltar a conexão pode esperar o próximo tick do auto-refresh (cooldown de falha do supabase-js).
**Reversibility:** moderate, a lógica fica isolada em `src/data/auth.ts`, mas outras features passam a contar com ela.
**ADR candidate:** no, detalhe de comportamento da sessão dentro da escolha do Supabase Auth (ADR-0002), sem mudança estrutural.

## Summary

| ID | Decision | Recommendation | Choice | Reversibility | ADR |
|----|----------|----------------|--------|---------------|-----|
| TD-01 | Catálogo de plataformas e seleção da conta | A | A. Catálogo no código + `my_platforms` | easy | no |
| TD-02 | Fonte display e ícone | A | A. `@fontsource/chakra-petch` + assets-generator | easy | no |
| TD-03 | Sessão mantida sem conexão | A | A. Sessão guardada que sobrevive à falha de rede | moderate | no |
