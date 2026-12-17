# Dívida técnica

Achados não bloqueantes e atalhos aceitos. Cada item é decidido no `close-feature` da feature que o registrou.

## F00 Base do projeto

| ID | Origem | O que é | Por que não agora | Quando revisitar | Status |
|---|---|---|---|---|---|
| TD-F00-01 | avaliador (confirmação final) | `tests/integration/health.test.ts:11` (criação de conta) falhou uma vez e passou nas 8 execuções seguintes. Hipótese não provada: o Auth local ainda se recuperava de um restart do container do banco (500 "Database error querying schema" por alguns segundos). | Não reproduzido; nenhum item do contrato falha. | Se voltar a falhar: tornar a factory tolerante ao Auth subindo (espera pela saúde do Auth) ou investigar o restart. | accepted (resolvida na F01: a factory espera `/auth/v1/health`; nenhuma falha desde então) |
| TD-F00-02 | fixer / revisor de segurança | A CSP do `vercel.json` só foi conferida lendo o arquivo e pelo e2e local (sem erro de CSP no console); não há runtime Vercel local. | Não dá para testar sem deploy. | F01 (login Google via Supabase), a feature de PWA (vite-plugin-pwa pode injetar script inline) e um domínio próprio do Supabase exigem conferir/ajustar `script-src` e `connect-src`. | accepted (resolvida na F01: MAN-CLOUD-01 sem erro de CSP do app; reconferir na PWA e em domínio próprio) |
| TD-F00-03 | avaliador | No Git Bash, `npm run browser:shot -- /` converte `/` em caminho do Windows (tratado com `cygpath`; `MSYS_NO_PATHCONV=1` também resolve). PowerShell não é afetado. | Funciona; é atrito de shell. | Virou gotcha no `AGENTS.md`. | accepted (gotcha registrado) |
| TD-F00-04 | avaliador | O requisito "instala o Chromium se faltar" (S5) não tem item de contrato que o force. | Comportamento existe no `env:start`; só falta prova automática. | Quando o contrato do ambiente for revisto. | accepted (risco baixo) |

## F01 Login e acesso

| ID | Origem | O que é | Por que não agora | Quando revisitar | Status |
|---|---|---|---|---|---|
| TD-F01-01 | build (developer, avaliador) | O bundle JS tem 660 kB (192 kB gzip), acima do aviso de 500 kB do Vite. | Não falha nenhum gate; o app ainda tem poucas telas. | Quando entrar a PWA ou as telas de lista: code splitting por rota (`import()` em `router.tsx`). | accepted (resolvida na F02: páginas com `React.lazy` e grupos de vendor em `vite.config.ts`; maior chunk 314 kB, build sem aviso) |
| TD-F01-02 | developer | `readReturnError` e `returnErrorSearch` (`src/data/auth.ts`) só são testados indiretamente (testes do `LoginPage` e e2e); faltam casos diretos para erro no fragmento da URL (`#error=...`). | O caminho real (erro na query string) está coberto; o hook impediu o developer de criar testes. | Próxima feature que mexer em `auth.ts`: o tester adiciona `src/data/auth.test.ts`. | accepted (caminho real coberto por testes do LoginPage e e2e; retorno com erro visto funcionando na nuvem) |

## F04 Detalhe do jogo

| ID | Origem | O que é | Por que não agora | Quando revisitar | Status |
|---|---|---|---|---|---|
| TD-F04-01 | fixer (ciclo 1) | `validateGameEdit` (`src/domain/games/edit-game.ts`) compara `startedOn` com hoje como texto, sem conferir se é uma data real (mesma classe do R-CODE-02, corrigido para as datas de posse com `isCalendarDate`). | Fora do diff do ciclo; o campo vem de um `input type="date"`, que só entrega `YYYY-MM-DD` ou vazio. | Próxima feature que mexer em `edit-game.ts`, ou se o campo deixar de ser `type="date"`: usar `isCalendarDate` e recusar `date-invalid`. | accepted (o campo é `input type="date"`; confirmado pelo dono em 2026-12-10) |
| TD-F04-02 | developer | O commit 7326ef2 contém a mudança de pasta para `src/pages/games/` sem a troca do roteador (não compila sozinho; HEAD compila). | Não reescrevemos histórico. | Só importa para `git bisect` dentro da branch; nada a fazer. | accepted |

## F17 Layout para computador e novo visual

| ID | Origem | O que é | Por que não agora | Quando revisitar | Status |
|---|---|---|---|---|---|
| TD-F17-01 | revisão geral (R-CODE-01, LOW) | O bloco com a inicial do título e o "se a imagem falhar, mostra outra coisa" estão repetidos em `GameCover` (`src/pages/games/GameView.tsx`), `ResultCard`, `Avatar` e `CoverBackdrop`. | Pede um componente novo em `src/ui` usado por várias telas; sem erro de comportamento. | F07 a F10, que criam os cartões de jogo com capa. | resolved (6d0c7ea: `GameCover` em `src/ui`, usado no Detalhe, na busca e em Zerados; `Avatar` e `CoverBackdrop` ficam à parte, por terem forma própria) |
| TD-F17-02 | orquestrador | `portFree` (`tools/env/lib.mjs`) não percebe uma porta que outro programa usa como porta de saída: com o Spotify na 54322, `env:start` falhou ao subir o Postgres. | Fora do escopo; depende do acaso, porque as portas do projeto estão na faixa dinâmica do Windows. | Se voltar a acontecer: testar a porta também em 0.0.0.0 ou usar portas abaixo de 49152. | accepted (raro; gotcha registrado no `AGENTS.md`) |
| TD-F17-03 | revisão geral (R-TEST-02, LOW) | O contrato da F02 (UI-THEME-02 e UI-THEME-03) ainda descreve os títulos em Chakra Petch e os marcadores de cor por plataforma, substituídos na F17. | Só documentação; o comportamento novo tem teste na F17. | No fechamento da F17: anotar a substituição no contrato da F02. | accepted (resolvida no fechamento: nota nos itens do contrato da F02) |
| TD-F17-04 | avaliador (lacunas de cobertura) | Sem teste automático: o formato do selo (retângulo; chips em pílula), as licenças `/licenses/jersey-10.txt` e `/licenses/chakra-petch.txt` e a fonte do sistema enquanto a Jersey 10 carrega. | Formato e licenças conferidos à mão no app em 29138cd; a fonte de reserva não foi conferida. | Próxima feature que mexer nos selos ou nas fontes. | accepted (risco baixo; formato do selo e licenças conferidos à mão) |

## F05 Atualizar: dados do IGDB e adiamento

| ID | Origem | O que é | Por que não agora | Quando revisitar | Status |
|---|---|---|---|---|---|
| TD-F05-01 | revisão geral (R-CODE-52, LOW) | "Editar" (`src/pages/games/GameEditForm.tsx`) grava sem conferir `updated_at`. Salvo entre a gravação de um Atualizar e a releitura da tela, regrava os valores antigos. | Janela de milissegundos, e a atualização seguinte corrige os campos sem cadeado; pede gravação condicionada e releitura no formulário. | Próxima feature que mexer na gravação de "Editar". | accepted (raro, e a atualização seguinte corrige os campos sem cadeado; confirmado pelo dono em 2026-12-16) |
| TD-F05-02 | avaliador (lacunas de cobertura) | Sem item de contrato: Atualizar tudo em conta vazia ou só com jogos sem IGDB; o texto "O IGDB não tem mais este jogo."; os botões de atualizar desligados sem conexão; a faixa "Não foi possível ler os jogos. Tente de novo." | Falta prova automática. Conta vazia, só sem IGDB e botão de Configurações sem conexão foram vistos funcionando pelo avaliador; os outros não foram vistos na tela. | F06, que acrescenta fontes ao mesmo Atualizar. | accepted (F06: Atualizar tudo coberto por UI-ALL-03 e UI-REFRESH-06; o resto visto funcionando) |

## F10 Zerados

| ID | Origem | O que é | Por que não agora | Quando revisitar | Status |
|---|---|---|---|---|---|
| TD-F10-01 | spec (decidido pelo dono em 2026-12-16) | O cartão de Zerados não mostra a nota da crítica, que o PRD da F10 pede. | O dado só passa a existir na F06. | F06: acrescentar a nota da crítica ao cartão de Zerados (`src/pages/completed/`). | done (F06: "Crítica: 93" no cartão de Zerados) |

## F06 Nota e tempo de jogo

| ID | Origem | O que é | Por que não agora | Quando revisitar | Status |
|---|---|---|---|---|---|
| TD-F06-01 | revisão geral (R-CODE-01, MEDIUM) | `rowSchema` (`src/data/games.ts`) recusa a coleção inteira quando `locked_fields` traz um valor que aquela versão do app não conhece. Uma aba aberta com versão anterior à F06 mostra erro depois que um jogo recebe cadeado de nota ou de tempo. | A versão já publicada não pode ser mudada; recarregar a página resolve e nenhum dado se perde. Ler com tolerância só protege versões futuras e precisa de regra para não apagar, ao salvar, o cadeado desconhecido. | Próxima feature que acrescentar um valor a `locked_fields`. Até o merge da F06: não gravar cadeado de nota ou de tempo pelo preview do pull request. | accepted (some após o merge, com a atualização automática do app; revisitar ao criar outro valor de cadeado) |
| TD-F06-02 | avaliador (lacunas de cobertura) | Sem teste automático na tela: "O IGDB não informou o tempo de jogo." e "O Metacritic mudou de página: confira o link em Editar.". | Regras testadas no domínio; os dois avisos foram vistos no app pelo avaliador, com respostas simuladas. | Próxima feature que mexer no resultado do Atualizar. | accepted |
| TD-F06-03 | revisão de segurança (R-SEC-01, LOW) | `YEAR_SUFFIX` (`api/_lib/sources/metacritic.ts`) é quadrática quando o nome da página tem uma sequência muito longa de espaços, e o nome do JSON-LD não tem limite de tamanho. | Só acontece se o metacritic.com mandar uma página hostil, e o custo é só de CPU. Achado baixo em ciclo de correção vai para dívida. | Próxima mudança no adaptador do Metacritic: limitar o nome (`max(200)`) ou usar uma expressão linear. | accepted |
| TD-F06-04 | revisões geral e de segurança (R-SEC-02 = R-CODE-04, LOW) | A procura pelo nome no Metacritic abre em paralelo 1 + N páginas (N = anos de lançamento distintos no IGDB), sem limite explícito. | O número vem do IGDB, não do usuário, costuma ser 2 ou 3, e todas dividem o mesmo tempo limite de 10 s. | Próxima mudança no adaptador do Metacritic: limitar os candidatos (por exemplo, os 4 anos mais próximos do primeiro lançamento). | accepted |
| TD-F06-05 | revisão geral (R-CODE-03, LOW) | Só os anos exatos do IGDB viram `<endereço>-<ano>`; a R37 aceita página a 1 ano, então uma página cujo ano no Metacritic difere 1 do IGDB não é tentada. | Tentar ano-1 e ano+1 triplica as consultas; o link pode ser colado em Editar. | Quando aparecer um jogo real nessa situação. | accepted |
| TD-F06-07 | fechamento da F06 (CI) | O workflow `check` falhou nos dois primeiros pushes para o `develop` depois do merge da F06 (runs 50071164738 e 50071290183, commits 9166741 e e878c2a) e passou ao rodar de novo o job que falhou do segundo. O mesmo código passou no PR #12 e na verificação completa local (unit 704, integration 138, e2e 204, build). O `check.mjs` só disse "falhou sem dizer o motivo" e mostrou as últimas linhas de stderr, sem o teste que falhou; o workflow não guarda relatório. **A causa ainda é desconhecida.** | Sem o nome do teste não há o que corrigir; mudar o workflow ou o `check.mjs` para guardar o relatório é decisão do dono (arquivos do harness e do CI). | Na próxima falha do `check` no CI: anotar o run; se repetir, decidir com o dono como guardar o relatório dos testes. | open |
| TD-F06-06 | revisão geral (R-TEST-53, LOW) | Sem teste para a mesma página do Metacritic alcançada por dois endereços (redirecionamento); a deduplicação pela URL final pode ser removida sem nenhum teste falhar. | O simulador de páginas não tem redirecionamento; o caso não foi visto no site real. | Próxima mudança no adaptador do Metacritic. | accepted |
