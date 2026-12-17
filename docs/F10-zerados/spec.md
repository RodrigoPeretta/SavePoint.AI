# Spec: F10 Zerados

Lane: light (no trigger)

_PRD: docs/PRD.md#f10-zerados. Decisões: architecture/TD-08, TD-09, TD-15; detalhe-jogo/TD-03; layout-visual/TD-03. Depende de: F04, F17._

## 1. Visão geral

A aba Zerados deixa de ser uma tela vazia e mostra o histórico de zeradas da conta, agrupado por mês, com filtro de ano e de plataforma, total e média da nota pessoal. Só leitura: deriva da coleção já carregada (`game.completions`), sem migração, função `/api` ou dependência nova.

## 2. Escopo

**Incluído:** lista, filtros, total, média, abertura do Detalhe com volta aos mesmos filtros, estados de carga, erro e vazio, e o componente único de capa (TD-F17-01, nos cartões de jogo).

**Excluído:**
- Nota da crítica no cartão: o dado só existe a partir da F06, que a acrescenta (TD-F10-01).
- Selo "Zerado" em Meus jogos: F08.
- Meta anual (fora da v1), gráficos e horas (F11).
- Editar ou desfazer uma zerada na lista: continua no Detalhe (F04).
- `Avatar` e `CoverBackdrop` não passam a usar o componente de capa: têm forma e papel próprios.

## 3. Requisitos

**Regras de negócio**
- **R33.** Zerados tem uma linha por zerada, no ano e no mês dela, seja qual for o status atual do jogo: um jogo rejogado aparece uma vez por zerada, e a zerada continua na lista se depois ele voltar a Jogando ou for abandonado. Abandono não gera linha. O total conta as zeradas do ano e da plataforma filtrados.
- **R34.** A média da nota pessoal usa as zeradas do ano e da plataforma filtrados que têm nota (0 conta como nota), com uma casa decimal e meio arredondado para cima; sem nenhuma nota, não há média.

**Outros requisitos**
- **S1** A tela abre no ano atual (fuso do aparelho), em todas as plataformas. O filtro de ano oferece "Todos os anos", o ano atual e cada ano com zerada, do mais recente ao mais antigo.
- **S2** O filtro de plataforma oferece "Todas" e as plataformas em que a conta tem zerada em qualquer ano, na ordem do catálogo (fora do catálogo, no fim, com o texto guardado). Os dois filtros se combinam.
- **S3** Os meses vão do mais recente ao mais antigo, cada um com o título "Setembro/2024". Dentro do mês, a zerada registrada por último vem primeiro.
- **S4** O cartão mostra capa (ou a inicial do título), título, selo da plataforma, "Nota: 9/10" e o comentário inteiro. Sem nota ou sem comentário, a linha correspondente não aparece.
- **S5** O topo mostra "9 zerados em 2026" ("1 zerado em 2026"; em "Todos os anos", "31 zerados") e, quando há média, "média 8,9" (inteira sem casa decimal: "média 9"). Nenhuma meta aparece. A mudança do total é anunciada (`role="status"`).
- **S6** Tocar no cartão abre o Detalhe do jogo; "Voltar" retorna a Zerados com os mesmos filtros. Entrar pela navegação abre nos filtros padrão.
- **S7** Conta sem nenhuma zerada: a tela vazia da F02/F17, sem filtros nem total. Conta com zeradas, mas nenhuma nos filtros: o total mostra 0, com "Nenhum jogo zerado com estes filtros." e o botão "Ver todos os anos", que limpa os dois filtros.
- **S8** Enquanto carrega, "Carregando…". Se a leitura falha sem dados em cache, "Não foi possível carregar os jogos zerados." e "Tentar de novo"; com dados em cache, a lista continua.
- **S9** Funciona em 390×844 e 1280×800 sem rolagem lateral nem conteúdo cortado; filtros, cartões e botões funcionam por teclado, com foco visível.
- **S10** Visual conforme `docs/design/celular.png` e `computador.png` (tela 5), agrupado por mês: no celular, cartões horizontais em uma coluna; no computador, grade de cartões com a capa em cima.
- **S11** A capa que não carrega dá lugar à inicial do título também no resultado da busca de Adicionar jogo, pelo componente único.

## 4. Desenho

- **Domínio** `src/domain/games/completed-list.ts` (puro):
  - `completionYears(games, currentYear): readonly number[]`
  - `completionPlatforms(games): readonly string[]`
  - `completedList(games, { year: number | null, platform: string | null })` → `{ count, averageRating: number | null, months: [{ month: 'YYYY-MM-01', entries: [{ game, completion }] }] }`; `null` = todos.
- `formatMonthTitle(month)` em `src/domain/dates.ts`: "Setembro/2024".
- `platformName` passa de `src/pages/games/detail-texts.ts` para `src/domain/platforms/catalog.ts`, porque uma página não importa outra.
- **Dados:** exportar `useGames` de `src/data/games.ts`.
- **UI:** `src/ui/GameCover.tsx` (título, link da capa, tamanho), usado por `GameView`, `ResultCard` e o cartão novo.
- **Página:** `src/pages/completed/CompletedPage.tsx` e os componentes dela na mesma pasta. Filtros no endereço (`?ano=2024`, `?ano=todos`, `?plataforma=switch`), trocados sem criar passo no histórico do navegador; valor desconhecido vale como o padrão.
- **Volta com filtros:** `BackState` ganha `search?: string`; `BackLink` o acrescenta ao caminho da aba de origem só quando ela é conhecida.
- **Decisões aplicadas:** a lista sai da coleção em cache (TD-15); conta zeradas, não jogos `ZERADO` (detalhe-jogo/TD-03); "ano atual" por `localYear()` (TD-08); capa pelo link do IGDB (TD-09).

## 5. Estratégia de testes

- Unit: R33, R34, anos, plataformas, ordem e textos de mês, com `makeGame`; a página com os dados simulados para carga, erro e vazio; `GameCover`.
- E2E: filtros, abertura e volta, dois tamanhos e teclado, com `insertGame`, `completeGame`, `updateGame` e `runnerYear`.
- O teste atual de `CompletedPage` monta a página sem provedor de dados: o tester o adapta, mantendo os textos da tela vazia.

## 6. Premissas e escolhas locais

- O total e a média obedecem aos dois filtros, para descreverem sempre a lista em tela.
- Plataforma em chips coloridos (`ChipGroup`, como em Adicionar jogo); ano em `Select`, porque a lista cresce.
- O mês fica só no título do grupo, não se repete no cartão.
- Filtros no endereço e não guardados na conta: o PRD pede que a lista abra no ano atual.

## As built

Conferido pelo dono em 2026-12-16. Nenhum ciclo de correção; revisão sem achados.

- **S2:** plataformas fora do catálogo ficam no fim, em ordem alfabética.
- **S6:** valor padrão de filtro não vai para o endereço. Os filtros só são mantidos na volta do Detalhe aberto por um cartão; vindo de Configurações ou de Adicionar jogo, a aba abre no padrão.
- **S7:** depois de "Ver todos os anos", que some ao ser usado, o foco vai para o conteúdo.
- **4:** `GameCover` tem três tamanhos (`small`, `card`, `large`). `MONTH_NAMES` ficou em `src/domain/dates.ts`, e `ReleaseFields.tsx` passou a usá-la em vez de uma cópia.
- **Testes:** dois e2e corrigidos depois do código (leitura dos chips sem espera; "Switch" casava com "Switch 2").
- **Dívida:** TD-F10-01 agendada para a F06; TD-F17-01 resolvida nos cartões de jogo.
