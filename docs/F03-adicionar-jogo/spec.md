# Spec: F03 Adicionar jogo

_PRD: docs/PRD.md#f03-adicionar-jogo. Decisões: adicionar-jogo/TD-01, TD-02, TD-03; architecture/TD-02, TD-05, TD-06, TD-07, TD-08, TD-09, TD-13, TD-14, TD-15; login-acesso/TD-01; estrutura-app/TD-01; project-base/TD-01, TD-05, TD-07, TD-09. Depende de: F02._

## 1. Visão geral

A tela `/adicionar` (aberta pelo "+" da F02) deixa de ser provisória. Ela tem:
- a busca por título no IGDB, com filtro de plataforma;
- a escolha de plataforma, destino e categoria;
- o "Cadastrar sem IGDB";
- o aviso de duplicado.

Peças novas:
- **Função `GET /api/games-search`**: proxy sem estado (architecture/TD-02, TD-05) que só atende quem tem sessão (adicionar-jogo/TD-01). Fala com o IGDB por um adaptador isolado (`api/_lib/sources/igdb.ts`). O contrato app↔api fica em `shared/`.
- **Banco**: as tabelas `games` e `account_categories`, com dono e RLS (login-acesso/TD-01, adicionar-jogo/TD-02, TD-03).
- **Domínio**: as regras de destino, categoria e duplicado ficam em `src/domain/games/` (G2).
- **Detalhe provisório** em `/jogos/:id`, só de leitura. É para onde o app vai depois de salvar e pelo "Abrir o existente". A F04 substitui o conteúdo e mantém a rota.

## 2. Escopo

**Incluído**
- Busca no IGDB por título, com filtro de plataforma.
- Formulário do jogo escolhido: plataforma, destino e categoria, com criação de categoria nova.
- Cadastro sem IGDB.
- Aviso de duplicado.
- Detalhe provisório.
- Ids do IGDB no catálogo de plataformas.
- Catálogo de gêneros traduzidos.
- Credenciais Twitch no ambiente das funções (local e Vercel).

**Excluído**
- Atualizar automático ao salvar e histórico de datas: F05.
- Edição, cadeado, "Ligar ao IGDB", mudança de status e exclusão: F04.
- Listas De olho, Meus jogos e Backlog: F07, F08 e F09. A F03 só grava os jogos; as listas são construídas nessas features.
- Renomear ou apagar categorias criadas: fora da v1.
- Busca por jogos já cadastrados: F08.

## 3. Requisitos

### Regras de negócio

Os números são os de `docs/rules.md`. R13 a R15 ficam reservados para a F05, que é dona desses números no PRD.

- **R7** Destino **De olho** grava posse `DE_OLHO`, fora do backlog, com ano da lista.
  - O ano é o do lançamento conhecido, qualquer que seja a precisão (dia, mês, trimestre ou ano).
  - Sem data ou com TBD, o ano é o seguinte ao ano atual, pelo fuso do aparelho.
  - O ano pode ser trocado antes de salvar, entre 2000 e o ano atual + 10. Fora disso, é recusado.
- **R8** Destino **Meus jogos** grava posse `COMPRADO`, compra não planejada e data de compra = hoje (pelo fuso do aparelho), fora do backlog.
- **R9** Posse `ASSINATURA` exige o serviço: PS Plus, Game Pass, NSO ou Outro.
  - Outro exige o nome do serviço (1 a 40 caracteres depois de aparar).
  - Sem serviço, ou Outro sem nome, é recusado no app e no banco.
- **R10** Destino **Backlog** grava `NA_FILA` e a posse escolhida entre Comprado (pré-selecionado), Assinatura (com serviço, R9) e Não tenho.
  - Comprado grava compra não planejada e data de compra = hoje.
- **R11** A categoria sugerida é o primeiro gênero do jogo no IGDB, na ordem do IGDB, que existe no catálogo de gêneros traduzidos. Sem nenhum gênero conhecido, não há sugestão.
- **R12** Uma categoria nova tem nome de 1 a 40 caracteres depois de aparar.
  - É recusada quando já existe na lista: um gênero traduzido ou uma categoria criada pela conta.
  - A comparação ignora maiúsculas, acentos e espaços repetidos ou nas pontas.
  - Recusada, a existente fica selecionada.
- **R16** Salvar um jogo com uma duplicata na mesma plataforma mostra o aviso.
  - Jogo com id do IGDB: é duplicata, na mesma plataforma, o jogo da conta com o mesmo `igdb_id`, ou o jogo cadastrado sem IGDB com o mesmo título normalizado. Jogos com outro id não são comparados por título.
  - Jogo sem id do IGDB: é duplicata o jogo da conta com o mesmo título normalizado na mesma plataforma, tenha ele id ou não. Normalizar = ignorar maiúsculas, acentos e espaços repetidos ou nas pontas; a pontuação conta.
  - Sem duplicata, salva direto.
- **R5** (da F02, passa a ter prova nos jogos) Jogos já cadastrados numa plataforma removida de Minhas plataformas não mudam.

### Função de busca

- **S1** `GET /api/games-search?q=<texto>&platform=<chave>` responde conforme a tabela abaixo.
  - `q` é aparado. `platform` é opcional; sem ele, a busca não restringe plataforma.

| Situação | Resposta |
|---|---|
| Sem `Authorization: Bearer`, ou token recusado pelo Supabase Auth | 401 `{ reason: 'unauthorized' }`, sem chamar o IGDB |
| `q` com menos de 2 ou mais de 100 caracteres | 400 `{ reason: 'invalid-query' }` |
| `platform` fora do catálogo | 400 `{ reason: 'invalid-platform' }` |
| Sucesso | 200 `{ results: GameSearchResult[] }`, no máximo 20, na ordem do IGDB |
| IGDB fora do ar, timeout (8 s), resposta que não passa no esquema, ou credenciais Twitch ausentes | 503 `{ reason: 'source-down' }` e `console.warn` com a fonte (`igdb`) e o motivo (TD-14, E5) |

- **S2** Cada resultado tem:
  - `igdbId` (número);
  - `title`;
  - `year`: ano UTC de `first_release_date`, ou `null`;
  - `coverUrl`: `https://images.igdb.com/igdb/image/upload/t_cover_big/<image_id>.jpg`, ou `null`;
  - `platforms`: as chaves do catálogo em que o jogo existe, na ordem do catálogo; plataformas do IGDB fora do catálogo são ignoradas;
  - `genres`: as chaves do catálogo de gêneros, na ordem do IGDB; gêneros desconhecidos são ignorados;
  - `releases`: para cada chave de plataforma do resultado, `{ precision, date }` (seção 4.3).
- **S3** O filtro de plataforma restringe a busca aos ids do IGDB daquela chave. A busca só traz jogos principais, expansões vendidas à parte, remakes, remasters, versões expandidas e ports; DLCs e pacotes ficam de fora.
- **S4** O token Twitch (client credentials) fica em memória na instância da função e é reutilizado até 60 s antes de vencer. Se o IGDB responder 401, a função renova o token uma vez e repete a chamada.

### Tela Adicionar jogo

- **S5** A busca começa com 2 letras ou mais, após 400 ms sem digitar.
  - Com 1 letra, mostra "Digite pelo menos 2 letras." e não chama a função.
  - Os chips de filtro são "Todas" (padrão) e cada uma das Minhas plataformas, em ordem.
  - Estados: "Buscando…"; lista de resultados; "Nenhum jogo encontrado."; erro "Busca indisponível agora. Tente de novo ou cadastre sem IGDB.".
  - O botão "Cadastrar sem IGDB" fica sempre visível.
- **S6** Cada resultado mostra a capa (ou um quadro vazio com a inicial do título), o título, o ano (ou "Sem data") e os nomes das plataformas do catálogo.
- **S7** Tocar num resultado abre o formulário do jogo.
  - O título vem do IGDB e não é editável aqui.
  - A plataforma é um seletor só com Minhas plataformas. Vem preenchida com a do filtro; sem filtro, com a primeira das Minhas plataformas em que o jogo existe; se não houver nenhuma, vem vazia.
  - O lançamento mostrado é o da plataforma escolhida (`releases`), ou TBD quando o resultado não tem data para ela. Ele muda ao trocar a plataforma.
  - "Voltar à busca" retorna aos resultados com a busca mantida.
- **S8** O destino é obrigatório, com as opções De olho, Meus jogos, Assinatura e Backlog, sem pré-seleção. Campos de cada destino:
  - De olho: "Ano da lista", preenchido pela R7 e editável.
  - Assinatura: seletor de serviço; com Outro, o campo "Nome do serviço".
  - Backlog: posse (Comprado marcado, Assinatura, Não tenho); com Assinatura, os mesmos campos de serviço.
- **S9** A categoria é obrigatória e vem preenchida pela R11. O seletor lista os gêneros traduzidos e depois as categorias criadas pela conta, cada grupo em ordem alfabética pt-BR. A opção "Nova categoria…" abre o campo de nome e o botão "Criar", que cria a categoria e a seleciona (R12).
- **S10** O "Cadastrar sem IGDB" abre o formulário manual. Campos:
  - título: 1 a 200 caracteres depois de aparar;
  - plataforma: só Minhas plataformas, sem pré-seleção;
  - lançamento: Data (dia), Mês (mês + ano), Trimestre (T1–T4 + ano), Ano, ou TBD; ano entre 1970 e o ano atual + 10;
  - categoria (S9) e destino (S8).
- **S11** Mensagens de validação no próprio campo, ao salvar:
  - "Informe o título.";
  - "Escolha a plataforma.";
  - "Escolha o destino.";
  - "Escolha o serviço.";
  - "Informe o nome do serviço.";
  - "Escolha a categoria.";
  - "Informe o lançamento.";
  - "Ano entre <min> e <max>.".
- **S12** "Salvar":
  - Confere a duplicata (R16) contra os jogos da conta lidos do banco naquele momento.
  - Grava o jogo e vai para `/jogos/<id>`.
  - Se a gravação falhar, mostra "Não foi possível salvar. Tente de novo." e mantém o formulário.
  - Sem internet, "Salvar" fica desabilitado (a faixa da F02 explica o motivo).
- **S13** O aviso de duplicado é um diálogo com o texto "Você já cadastrou <título> em <plataforma>.".
  - "Abrir o existente" vai para `/jogos/<id da duplicata>`; com mais de uma, a mais recente. Nada é gravado.
  - "Cadastrar mesmo assim" grava e vai para o novo jogo.
  - Fechar o diálogo (Esc ou fora dele) volta ao formulário sem gravar.

### Detalhe provisório

- **S14** `/jogos/:id` (protegida pela guarda de sessão, com Voltar) mostra:
  - título, capa e plataforma (com `PlatformDot`);
  - posse: com serviço, se assinatura; com ano da lista, se De olho;
  - backlog: "Fora do backlog" ou o status;
  - categoria (nome traduzido ou nome da criada);
  - lançamento formatado (seção 4.3).
  - Id inexistente ou de outra conta mostra "Jogo não encontrado." com link para Backlog.

### Dados e ambiente

- **S15** As tabelas `games` e `account_categories` seguem a convenção de dono e RLS (login-acesso/TD-01; o teste estrutural `table-convention` passa) e têm as restrições da seção 4.2.
- **S16** O app lê os jogos da conta numa consulta (`useGames`, architecture/TD-15). Toda gravação passa por hooks de mutação em `src/data`, que invalidam a coleção.
- **S17** O app chama a função com o token da sessão atual (`Authorization: Bearer`).
- **S18** Ambiente:
  - `TWITCH_CLIENT_ID` e `TWITCH_CLIENT_SECRET` são opcionais em `api/_lib/env.ts`: sem elas, a busca responde 503, e `health` e `keepalive` continuam funcionando.
  - O plugin `/api` local repassa as duas; o `.env.example` as documenta vazias.
  - Na Vercel, o dono as define em Preview e Production.
- **S19** Na preview da Vercel, a busca real no IGDB devolve resultados com capa, e um jogo escolhido é salvo.
- **S20** Interface:
  - pt-BR, só tokens do tema (G6), componentes base reutilizados;
  - o diálogo é um primitivo Radix envolvido em `src/ui/`;
  - tudo operável por teclado;
  - em 390×844 os controles cabem sem rolagem lateral, e não há erro no console.

## 4. Design

### 4.1 Componentes

| Caminho | Responsabilidade |
|---|---|
| `src/domain/platforms/catalog.ts` | Cada `Platform` ganha `igdbIds: readonly number[]`: switch 130, switch2 508, ps5 167, ps4 48, xbox-series 169, xbox-one 49, pc 6, steam-deck 6, 3ds 37, mobile 34 e 39. Conferir os ids no IGDB ao gravar as fixtures. |
| `src/domain/games/genres.ts` | `GenreKey`, `GENRE_CATALOG` (chave, nome pt-BR, id IGDB), `genreKeysFromIgdb(ids)` |
| `src/domain/games/release.ts` | `Release` (`precision` + `date`), validação de alinhamento, `formatRelease`, `releaseYear` |
| `src/domain/games/new-game.ts` | `Destination`, `buildNewGame(input, today)`: aplica R7–R10 e devolve `Result<NewGame, reason>`; `defaultWatchYear(release, today)` |
| `src/domain/games/category.ts` | `suggestCategory(genres)` (R11), `checkNewCategoryName(name, existing)` (R12) |
| `src/domain/games/duplicate.ts` | `normalizeTitle`, `findDuplicate(candidate, games)` (R16) |
| `src/domain/dates.ts` | `localToday()` e `localYear()` pelo fuso do aparelho (G8). Criar só se não existir. |
| `shared/games-search.ts` | Esquemas Zod e tipos de `GameSearchResult`, da resposta 200 e das razões de erro |
| `api/_lib/auth.ts` | `requireUser(request)`: `Result<{ userId }, 'unauthorized'>` via `GET /auth/v1/user` |
| `api/_lib/sources/igdb.ts` | Token Twitch em cache, consulta Apicalypse, esquema Zod da resposta bruta, mapeamento para `GameSearchResult`; devolve `Result<GameSearchResult[], 'source-down'>` |
| `api/games-search.ts` | `export async function GET(request)`: valida, autentica e chama o adaptador |
| `api/_lib/env.ts`, `vite.config.ts`, `.env.example` | Variáveis Twitch (S18) |
| `src/data/api-client.ts` | `apiGet` aceita o token da sessão (S17) |
| `src/data/games-search.ts` | `useGameSearch(q, platform)`: TanStack Query, validação com o esquema de `shared/` |
| `src/data/games.ts` | `useGames()`, `useGame(id)`, `useAddGame()` |
| `src/data/categories.ts` | `useCategories()`, `useCreateCategory()` |
| `src/ui/Dialog.tsx` | Diálogo (Radix), uso geral |
| `src/ui/` (se faltar) | `Select`, `RadioGroup`, `ChipGroup` sobre os tokens. Reusar `TextField`, `Button`, `Card`, `Badge`, `PlatformDot`. |
| `src/pages/add-game/` | `AddGamePage` (busca e formulários) e componentes da página |
| `src/pages/game/GamePage.tsx` | Detalhe provisório (S14), rota `/jogos/:id` em `src/app/router.tsx` |

**Catálogo de gêneros (S9, R11).** Os ids são do IGDB; os nomes aparecem em ordem alfabética na tela.

| Chave | Id | Nome |
|---|---|---|
| `point-and-click` | 2 | Point-and-click |
| `fighting` | 4 | Luta |
| `shooter` | 5 | Tiro |
| `music` | 7 | Música |
| `platform` | 8 | Plataforma |
| `puzzle` | 9 | Quebra-cabeça |
| `racing` | 10 | Corrida |
| `rts` | 11 | Estratégia em tempo real |
| `rpg` | 12 | RPG |
| `simulator` | 13 | Simulação |
| `sport` | 14 | Esporte |
| `strategy` | 15 | Estratégia |
| `turn-based-strategy` | 16 | Estratégia por turnos |
| `tactical` | 24 | Tático |
| `hack-and-slash` | 25 | Hack and slash |
| `quiz` | 26 | Quiz |
| `pinball` | 30 | Pinball |
| `adventure` | 31 | Aventura |
| `indie` | 32 | Indie |
| `arcade` | 33 | Arcade |
| `visual-novel` | 34 | Visual novel |
| `card-board` | 35 | Cartas e tabuleiro |
| `moba` | 36 | MOBA |

### 4.2 Dados (migração `games_and_categories`)

**`account_categories`**
- `id uuid pk default gen_random_uuid()`
- `user_id`, pela convenção
- `name text not null`, com `check (char_length(btrim(name)) between 1 and 40)`
- `name_key text not null` (normalizado pelo app)
- `created_at timestamptz not null default now()`
- `unique (user_id, name_key)` e `unique (id, user_id)`

**`games`**
- `id uuid pk default gen_random_uuid()`
- `user_id`, pela convenção
- `title text not null`, com `check (char_length(btrim(title)) between 1 and 200)`
- `platform text not null` (chave do catálogo, validada no app)
- `igdb_id integer null` e `cover_url text null`
- `release_precision text not null`, com `check (in ('day','month','quarter','year','tbd'))`
- `release_date date null`, com check de coerência:
  - `tbd` ↔ nulo;
  - `month` → dia 1;
  - `quarter` → dia 1 de jan, abr, jul ou out;
  - `year` → 1º de janeiro.
- `ownership text not null`, com `check (in ('DE_OLHO','COMPRADO','ASSINATURA','NAO_TENHO'))`
- `subscription_service text null`, com `check (in ('PS_PLUS','GAME_PASS','NSO','OUTRO'))`, e `subscription_service_name text null`
  - check: `ownership = 'ASSINATURA'` ↔ serviço não nulo;
  - check: serviço `OUTRO` ↔ nome com 1 a 40 caracteres.
- `watch_year smallint null`, com check `ownership <> 'DE_OLHO' or watch_year is not null`. O ano fica gravado depois de uma compra, porque a F07 conta os comprados da lista.
- `purchase_planned boolean null` e `purchased_on date null`
- `backlog_status text null`, com `check (in ('NA_FILA','JOGANDO','ZERADO','ABANDONADO'))`; nulo = fora do backlog
- `backlog_added_at timestamptz null`, gravado junto com `NA_FILA`
- `category_genre text null` e `account_category_id uuid null`
  - `check (num_nonnulls(category_genre, account_category_id) <= 1)`;
  - FK `(account_category_id, user_id) references account_categories (id, user_id)`.
- `created_at timestamptz not null default now()` e `updated_at timestamptz not null default now()`
- índice `(user_id, platform)`

Depois de migrar, rodar `npm run db:types`.

### 4.3 Interfaces

**Lançamento** (`Release`): `{ precision: 'day'|'month'|'quarter'|'year'|'tbd', date: 'YYYY-MM-DD' | null }`, onde `date` é o primeiro dia do período.

| Precisão | Formato na tela |
|---|---|
| day | `15/03/2026` |
| month | `mar/2026` (meses abreviados em pt-BR, minúsculos) |
| quarter | `T3 2026` |
| year | `2026` |
| tbd | `TBD` |

**Conversão do IGDB**, a partir de `release_dates.date_format` com `y` e `m`:

| `date_format` | Precisão |
|---|---|
| 0 | day |
| 1 | month |
| 2 | year |
| 3 a 6 | quarter (T1 a T4) |
| 7 | tbd |

Com mais de uma data para a mesma chave de plataforma, vale a mais antiga. Referência: https://api-docs.igdb.com.

**Consulta ao IGDB:** `POST https://api.igdb.com/v4/games` com `Client-ID` e `Authorization: Bearer <token Twitch>`. Corpo Apicalypse:
- `search "<q>"`;
- campos `name`, `cover.image_id`, `first_release_date`, `genres`, `platforms`, `release_dates.platform`, `release_dates.date_format`, `release_dates.y`, `release_dates.m`, `release_dates.date`;
- `where game_type = (0,4,8,9,10,11)`, mais `& platforms = (<ids>)` com filtro;
- `limit 20`.

As aspas de `q` são escapadas. Token: `POST https://id.twitch.tv/oauth2/token?client_id=…&client_secret=…&grant_type=client_credentials`.

**`NewGame` → linha de `games`:**

| Destino | ownership | backlog_status | Outros campos |
|---|---|---|---|
| De olho | DE_OLHO | null | `watch_year` |
| Meus jogos | COMPRADO | null | `purchase_planned=false`, `purchased_on=hoje` |
| Assinatura | ASSINATURA | null | serviço (+ nome) |
| Backlog | conforme a posse escolhida | NA_FILA | `backlog_added_at=agora`; com Comprado, os mesmos campos de compra de Meus jogos |

**Razões de recusa do domínio:**
- `title-required`, `title-too-long`
- `platform-required`
- `destination-required`
- `service-required`, `service-name-required`
- `category-required`
- `release-required`, `release-invalid`
- `watch-year-out-of-range`
- `category-name-empty`, `category-name-too-long`, `category-exists`

### 4.4 Decisões aplicadas

- **adicionar-jogo/TD-01**: `requireUser` antes de qualquer chamada ao IGDB.
- **adicionar-jogo/TD-02**: chave de categoria no jogo, com FK composta.
- **adicionar-jogo/TD-03**: tabela `games` acima.
- **architecture/TD-08**: precisão + início do período, com "hoje" pelo fuso do aparelho.
- **architecture/TD-09**: `igdb_id` e capa por link.
- **architecture/TD-13**: chaves Twitch só no ambiente das funções.
- **architecture/TD-14**: 503 com a razão e log da fonte.
- **architecture/TD-15**: `useGames` com a coleção inteira.
- **estrutura-app/TD-01**: o jogo guarda a chave da plataforma; ids do IGDB no catálogo.
- **project-base/TD-05**: `api/` sem supabase-js, por isso a autenticação usa `fetch`.

## 5. Estratégia de testes

**Unit**
- Domínio (R7–R12, R16; release; gêneros; catálogo): datas com `vi.setSystemTime` e fuso explícito.
- `api/games-search.ts` chamado com `Request`, com MSW para o Twitch, o IGDB e o `/auth/v1/user`. Fixtures em `tests/fixtures/igdb/` (token e resposta bruta de busca), cobrindo sucesso, resposta inesperada, fora do ar, timeout, credencial ausente e 401 do IGDB com renovação.
- Componentes da página com hooks mockados quando ajudar.

**Integração** (`tests/integration/`), com contas `createTestUser` e `supabase-js` com a chave pública:
- RLS e convenção das duas tabelas;
- restrições de `check` e FK composta;
- R5 com jogo;
- a função local recusando sem token (`APP_URL/api/games-search`).

**E2E**
- Fluxos na tela com `FRESH_ACCOUNT`.
- `/api/games-search` respondida por `page.route` com fixtures do contrato da função (`tests/fixtures/games-search/`). Isso deixa a busca determinística sem IGDB; o adaptador real é provado nos testes unitários.
- Gravação conferida lendo `games` com o cliente da conta.
- O "hoje" e o ano esperado vêm do relógio do runner, nunca de um relógio movido na página (gotcha do JWT da F02).

**Só humano:** busca real na preview da Vercel (S19) e aparência (S20).

## 6. Suposições e escolhas locais

- **Duplicado entre IGDB e cadastro manual** (decisão do usuário em 2026-12-10): um jogo vindo do IGDB é comparado por id com os jogos que têm id, e por título normalizado com os cadastrados sem IGDB. Dois jogos com ids diferentes e o mesmo título (por exemplo, um remake) não são duplicata.
- **Busca sem filtro:** não restringe plataforma, para achar jogos recém-anunciados que ainda não têm plataforma no IGDB.
- **Lançamento sem data para a plataforma:** fica TBD, mesmo que o jogo tenha data em outra plataforma. É o mesmo critério do Atualizar da F05, que busca a data da plataforma do cadastro.
- **Steam Deck e Celular:** o Steam Deck busca como PC e o Celular como Android e iOS, porque o IGDB não separa o Deck.
- **Destino sem pré-seleção:** a escolha errada de destino custa uma correção na F04; um padrão escondido custaria mais.
- **Faixas de ano:** ano da lista De olho de 2000 ao ano atual + 10; lançamento manual de 1970 ao ano atual + 10.
- **Categoria obrigatória no app, opcional no banco:** a F14 (importação) pode trazer jogos sem categoria.
- **Detalhe provisório só de leitura:** a F04 substitui o conteúdo, como a F02 fez com `/adicionar`.

## As built

- Id de plataforma 6 do IGDB volta como `pc`, nunca `steam-deck`; o Deck usa o lançamento do PC e conta como PC na plataforma padrão de um resultado (virou adicionar-jogo/TD-04).
- Numa plataforma, um lançamento com data vence uma entrada TBD; entre datas, a mais cedo (`src/domain/games/search-choice.ts`).
- A faixa do ano do De olho (2000 a ano atual + 10) vale também para o ano sugerido.
- Auth fora do ar responde 401 `unauthorized`, não 503 (`requireUser` tem uma só recusa; TD-01 aceita os dois).
- Depois de salvar ou de "Abrir o existente", o detalhe substitui `/adicionar` no histórico.
- `useGame` deriva da coleção `useGames` (architecture/TD-15); `useGames` fica interno ao módulo até a primeira feature de lista (F07–F09) exportá-lo.
- Nova dependência `@radix-ui/react-dialog` (diálogo de duplicado); `src/ui/Button.tsx` passou a aceitar `ref` para devolver o foco a "Salvar".
- Revisão: o texto da busca troca caracteres de controle por espaço antes de ir ao IGDB (R-SEC-01, 0c22548).
- Revisão: chips de plataforma com roving tabindex e setas, como `div role="radio"` (R-CODE-01, b0593c3).
- Testes: 4 defeitos dos testes apontados pelo developer foram corrigidos pelo tester (c00704c); nenhum teste de regra foi enfraquecido.
- Check humano aprovado sem problemas; a busca real no IGDB (MAN-CLOUD-09/10) depende das credenciais Twitch no preview.
