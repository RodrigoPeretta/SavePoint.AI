# Contract: F10 Zerados

## Prerequisites

**Runtime:** Windows com Docker rodando; Node 24 e npm 11; Chromium do Playwright. Pilha Supabase local e app subidos por `npm run env:start`.

**Data:**
- `FRESH_ACCOUNT`: conta nova por teste e2e. Os jogos e zeradas que um item cita são gravados antes da ação com o cliente da própria conta (`insertGame`, `completeGame`, `updateGame`).
- `ANO`: o ano do runner (`runnerYear`). "ANO-1" é o anterior. As zeradas em ANO usam janeiro, que nunca é mês futuro.
- `HISTORICO`: em `FRESH_ACCOUNT`, "Astro Bot" (PS5) zerado em jan/ANO com nota 8 e comentário "Muito criativo"; "Hades II" (PC) zerado em jan/ANO com nota 10; "Metroid Dread" (Switch) zerado em jan/ANO sem nota nem comentário; "Celeste" (Switch) zerado em set/ANO-1 com nota 7 e em mar/ANO-1 com nota 6 (rejogado); "Jogo Largado" (PC) abandonado em jan/ANO, sem zerada.

**Configuration:**
- `APP_URL`: a URL impressa pelo `env:start`, com `VITE_LOCAL_PASSWORD_LOGIN=true`.

**External:**
- Nos e2e, `https://images.igdb.com/**` é respondido por `page.route` (PNG 1×1 ou falha). Nenhum item chama o IGDB de verdade.

## Gates

- **check**: `npm run check`. Passam typecheck, lint sem warnings, camadas, knip, unit, integração, e2e e build.
- **kit check**: `node .claude/check.mjs`. Gates, segredos, dependências e as regras (cada uma com testes que percebem quando o código quebra).

## Coverage

| Requirement | Source | Items |
|---|---|---|
| A lista abre no ano atual, agrupada por mês do mais recente ao mais antigo, com título, plataforma, nota da crítica, nota pessoal e comentário. | PRD | SVC-LIST-01, SVC-LIST-03, UI-LIST-01; nota da crítica: — (reason: o dado nasce na F06, que a acrescenta ao cartão; TD-F10-01, decidido pelo dono em 2026-12-16) |
| "Todos os anos" mostra o histórico completo; o filtro de plataforma restringe a lista. | PRD | SVC-LIST-02, UI-FILTER-01, UI-FILTER-02 |
| O topo mostra "N zerados em AAAA"; nenhuma meta aparece. | PRD | UI-LIST-01 |
| O topo mostra a média da nota pessoal das zeradas do período e da plataforma filtrados: zeradas sem nota não contam (8, 10 e uma sem nota dão média 9); sem nenhuma nota, a média não aparece. | PRD | SVC-AVG-01, SVC-AVG-02, UI-LIST-01, UI-FILTER-02 |
| Abandonados não aparecem. | PRD | SVC-LIST-01, UI-LIST-01 |
| Um jogo Zerado continua em Meus jogos com o selo "Zerado" e aparece em Zerados. | PRD (cross-feature) | UI-LIST-01; selo em Meus jogos: — (reason: a lista não existe ainda; contrato da F08) |
| R33 | spec 3 | SVC-LIST-01, SVC-LIST-02 |
| R34 | spec 3 | SVC-AVG-01, SVC-AVG-02 |
| S1 | spec 3 | SVC-LIST-04, UI-LIST-01, UI-FILTER-01 |
| S2 | spec 3 | SVC-LIST-04, UI-FILTER-02 |
| S3 | spec 3 | SVC-LIST-03 |
| S4 | spec 3 | UI-LIST-01 |
| S5 | spec 3 | UI-LIST-01, UI-FILTER-01, UI-FILTER-02 |
| S6 | spec 3 | UI-OPEN-01 |
| S7 | spec 3 | UI-EMPTY-01, UI-EMPTY-02 |
| S8 | spec 3 | UI-ERROR-01 |
| S9 | spec 3 | UI-LAYOUT-01 |
| S10 | spec 3 | UI-LOOK-01 |
| S11 | spec 3 | UI-COVER-01 |

## Service

**How to verify:** testes unitários das funções de domínio, com jogos da factory.

### Lista

#### `SVC-LIST-01`: uma linha por zerada (R33)
- given: um jogo com zeradas em dois anos e status Jogando; um com zerada e depois abandonado; um abandonado sem zerada; um zerado
- when: a lista de todos os anos é montada
- then:
  - o primeiro jogo aparece duas vezes, uma em cada mês;
  - o segundo aparece na zerada dele, e o terceiro não aparece;
  - o total é 4.

#### `SVC-LIST-02`: ano e plataforma combinados (R33)
- given: zeradas em dezembro de um ano e janeiro do seguinte, em duas plataformas
- when: a lista é montada para um ano e uma plataforma
- then:
  - só entram as zeradas daquele ano e daquela plataforma, e o total é o delas;
  - dezembro e janeiro vizinhos ficam cada um no seu ano.

#### `SVC-LIST-03`: ordem e título dos meses
- given: zeradas em meses diferentes e duas no mesmo mês, registradas em instantes diferentes
- when: a lista é montada
- then:
  - os meses vão do mais recente ao mais antigo, com título no formato "Setembro/2024";
  - no mesmo mês, a registrada por último vem primeiro.

#### `SVC-LIST-04`: opções dos filtros
- given: zeradas em 2022 e 2024, no PC, no Switch e numa plataforma fora do catálogo, com o ano atual 2026
- when: as opções são calculadas
- then:
  - os anos são 2026, 2024 e 2022;
  - as plataformas são Switch, PC e, no fim, a de fora do catálogo.

### Média

#### `SVC-AVG-01`: só as notas contam (R34)
- given: zeradas com notas 8, 10 e sem nota; num segundo caso, 0 e 10; num terceiro, um jogo rejogado com 6 e 7
- when: a média é calculada
- then:
  - o resultado é 9; no segundo caso, 5; no terceiro, 6,5.

#### `SVC-AVG-02`: arredondamento e ausência (R34)
- given: notas que somam 33 em 4 zeradas; num segundo caso, 25 em 3; num terceiro, nenhuma nota
- when: a média é calculada
- then:
  - o resultado é 8,3 nos dois primeiros casos; no terceiro, não há média.

## UI

**How to verify:** Playwright no app em `APP_URL`, com a conta logada; UI-ERROR-01 e UI-COVER-01 também valem por teste de componente.

### Lista

#### `UI-LIST-01`: abre no ano atual
- given: `HISTORICO`
- when: abre a aba Zerados
- then:
  - o topo mostra "3 zerados em ANO" e "média 9", sem meta;
  - sob "Janeiro/ANO" aparecem os três jogos com título e plataforma, e nenhum de ANO-1;
  - Astro Bot mostra "Nota: 8/10" e "Muito criativo"; Metroid Dread não mostra nota nem comentário;
  - "Jogo Largado" não aparece.

### Filtros

#### `UI-FILTER-01`: todos os anos e outro ano
- given: `HISTORICO`, na aba Zerados
- when: escolhe "Todos os anos" e depois ANO-1
- then:
  - primeiro aparecem "5 zerados" e os meses Janeiro/ANO, Setembro/ANO-1 e Março/ANO-1, nesta ordem;
  - depois, "2 zerados em ANO-1", com Celeste nos dois meses e "média 6,5".

#### `UI-FILTER-02`: plataforma
- given: `HISTORICO`, na aba Zerados, no ano atual
- when: escolhe Switch
- then:
  - as opções eram "Todas", Switch, PS5 e PC;
  - aparece "1 zerado em ANO", só com Metroid Dread, sem média.

### Abrir e voltar

#### `UI-OPEN-01`: Detalhe e volta com os filtros
- given: `HISTORICO`, com ANO-1 e Switch escolhidos
- when: toca em Celeste e depois em "Voltar"
- then:
  - o Detalhe de Celeste abre;
  - na volta, ANO-1 e Switch continuam escolhidos;
  - ir a outra aba e tocar em Zerados na navegação abre no ano atual e em todas as plataformas.

### Vazio e erro

#### `UI-EMPTY-01`: conta sem zerada
- given: `FRESH_ACCOUNT` sem zeradas
- when: abre a aba Zerados
- then:
  - aparece "Nenhum jogo zerado ainda." com a orientação do tamanho de tela, sem filtros nem total.

#### `UI-EMPTY-02`: nada nos filtros
- given: `FRESH_ACCOUNT` com uma única zerada, em ANO-1
- when: abre a aba Zerados e toca em "Ver todos os anos"
- then:
  - antes do toque aparecem "0 zerados em ANO" e "Nenhum jogo zerado com estes filtros.";
  - depois, "Todos os anos" está escolhido e a zerada aparece.

#### `UI-ERROR-01`: leitura falha
- given: a leitura dos jogos falha e não há nada em cache
- when: abre a aba Zerados e, com a leitura de volta, toca em "Tentar de novo"
- then:
  - antes do toque aparece "Não foi possível carregar os jogos zerados.";
  - depois, a lista aparece.

### Capa

#### `UI-COVER-01`: capa que falta ou não carrega
- given: um jogo zerado sem capa, um com capa que falha e um com capa que carrega; um resultado de busca com capa que falha
- when: os cartões são mostrados
- then:
  - os que não têm capa visível mostram a inicial do título, inclusive o da busca;
  - o outro mostra a imagem "Capa de <título>".

### Layout

#### `UI-LAYOUT-01`: dois tamanhos e teclado
- given: `HISTORICO` e um jogo zerado com título de 80 caracteres e comentário de 140 sem espaços, em 390×844 e 1280×800
- when: percorre a tela, em 1280×800 só com o teclado
- then:
  - sem rolagem lateral nem conteúdo cortado; no celular, o último cartão fica acima da navegação e do "+";
  - dá para trocar o ano e a plataforma e abrir um cartão por teclado, com foco visível;
  - nenhum erro no console.

#### `UI-LOOK-01`: aparência
- given: `HISTORICO` com capas, em "Todos os anos", em 390×844 e 1280×800
- when: a tela é capturada
- then:
  - no celular, cartões horizontais em uma coluna; no computador, grade com a capa em cima;
  - parece a tela 5 das imagens de referência, com grupos por mês.
- notes: visual: screenshot
