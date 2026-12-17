# PRD: SavePoint

## 1. Resumo

O SavePoint é um app pessoal para celular e computador, usado no navegador ou instalado (PWA), para controlar os jogos que estou de olho a cada ano, os que tenho, o backlog e os que zerei. Cada jogo em cada plataforma é cadastrado uma vez só, e as telas são visões desse cadastro, mudando conforme a posse e o status do backlog. Nota, tempo de jogo, capa e data de lançamento vêm de fontes externas sob demanda (botão Atualizar), e a edição manual sempre vence. Substitui a planilha anual (abas "Zerados AAAA" e "Compras AAAA").

Documento de origem: `PEDIDO.md` (especificação v1 do usuário). Este PRD prevalece onde os dois divergem.

## 2. Problema e oportunidade

Hoje tudo vive numa planilha anual:
- nota, tempo, capa e data são digitados à mão; adiamentos passam despercebidos;
- o mesmo jogo se repete entre abas e anos (ex.: FF VI na fila de 2024, 2025 e 2026);
- não há visão do ano nem ajuda para escolher o próximo jogo;
- no celular a planilha é ruim de usar.

No fim de cada ano o usuário monta a lista dos lançamentos do ano seguinte que o interessaram, para acompanhar, ver se gosta quando lançar e decidir se compra. O SavePoint junta tudo num cadastro único, busca os dados sozinho, detecta adiamentos e torna o uso agradável, com cara de menu de console.

## 3. Usuários

- **v1: uma pessoa só**, o dono do app, que joga em várias plataformas (Switch, Switch 2, PS5, PC, 3DS). Monta a lista de olho do ano, acompanha datas e adiamentos, compra parte dos jogos, tem jogos por assinatura (PS Plus, Game Pass) e mantém uma fila do que quer jogar.
- Usa o app no celular e no computador, com os mesmos dados e as mesmas funções nos dois.
- Acesso só com a conta Google do dono (lista de contas autorizadas que começa só com ele).
- **Preparado para várias contas:** todo dado pertence à conta que o cadastrou, e a regra de acesso é "cada um só vê e altera o seu". Abrir para mais pessoas fica fora da v1.

## 4. Objetivos e medidas de sucesso

| Objetivo | Como saberemos |
|---|---|
| Substituir a planilha | Com o app pronto, o usuário passa a usá-lo no lugar da planilha; o histórico importado aparece completo |
| Acompanhar lançamentos sem digitação | Um toque em Atualizar traz data, capa, nota e tempo da maioria dos jogos ligados ao IGDB, sem digitar |
| Nunca perder um adiamento | Todo jogo cuja data mudou para depois (ou ficou mais vaga) aparece como "Adiado (n×)" e troca de ano na lista De olho quando for o caso |
| Saber em que pé está cada jogo | Cada jogo aparece na tela certa conforme posse e status do backlog, sem ser digitado de novo |

## 5. Features

### Conceitos usados pelas features

Cada jogo cadastrado é **um título numa plataforma** (Ocarina of Time 3DS e Switch 2 são cadastros diferentes) e tem duas informações independentes:

- **Posse:** `DE_OLHO` (na lista De olho de um ano), `COMPRADO`, `ASSINATURA` (com serviço: PS Plus, Game Pass, NSO, outro), `NAO_TENHO` (inclui "Não me interessou").
- **Backlog:** fora do backlog, `NA_FILA`, `JOGANDO`, `ZERADO`, `ABANDONADO`.

Exemplos: FF VI pelo PS Plus, quero jogar → `ASSINATURA` + `NA_FILA`. Advance Wars comprado, sem pressa → `COMPRADO` + fora do backlog. Wolverine, quero ver quando lançar → `DE_OLHO` + fora do backlog.

**Data de lançamento** pode ser exata (dia), ou vaga: mês ("mar/2026"), trimestre ("T3 2026"), ano ("2026") ou "TBD".

**Regra de adiamento** (usada em F05 e F07):
- Data sem dia exato vale pelo último dia possível: "2026" = 31/12/2026, "T3 2026" = 30/09/2026, "mar/2026" = 31/03/2026.
- É adiamento quando esse dia fica **depois** do anterior, ou quando a data fica **mais vaga** (data exata que vira "2026"; qualquer data que vira "TBD").
- Data que só fica mais precisa ("2026" → 15/03/2026) não é adiamento.
- O contador n× soma cada adiamento. O selo "Adiado (n×)" continua enquanto o jogo não lança, mesmo que seja antecipado depois.
- **Não conta como adiamento:** mudança em que a data do IGDB passou a vir de outra região ou de outro tipo de lançamento, a não ser que a região ou o tipo anterior também tenha adiado e a data mostrada seja adiamento (ver F05); mudança feita à mão que o usuário marcou como correção; troca para uma data que já passou (correção de jogo antigo).
- Data mudada à mão: só quando a mudança contaria como adiamento, o app pergunta "Foi adiado ou é correção?". A correção entra no histórico, mas não conta no selo.

**Regra geral de telas** (da F17 em diante, em toda feature com tela): funcionam no celular (390×844) e no computador (1280×800), sem rolagem lateral e sem conteúdo cortado, conferidas nos dois tamanhos. No computador, tudo funciona por teclado, com foco visível.

**Referência visual** (F17 e F07 a F10): imagens aprovadas pelo dono, guardadas só na máquina dele (`docs/design/`, fora do repositório): `celular.png` e `computador.png` para as telas, `logo.png` para o logotipo. O disquete e o cubo que aparecem nas telas não valem mais. Onde uma imagem divergir deste PRD, vale o PRD.

### F00. Base do projeto
Ferramentas do repositório, ambiente local, quality gates e infraestrutura de testes, como aprovado em `docs/project-base-proposal.md`. Toda feature de produto depende dela.

### F01. Login e acesso
**Story:** Como dono do app, quero entrar com minha conta Google e ter certeza de que só eu vejo e altero meus dados.
**Capacidades:** login só com Google; lista de contas autorizadas (v1: só o dono, mantida fora do app, sem tela de administração); sessão persistente; sair. Todo dado ligado à conta que o cadastrou; regra de acesso "cada um só vê e altera o seu", valendo também para chamadas diretas ao banco.
**Experiência:** abrir o app → tela de entrada → "Entrar com Google" → app aberto na aba Backlog. Nas próximas aberturas, entra direto.
**Erros:** conta Google não autorizada vê "Acesso não autorizado" e nenhum dado; sessão expirada volta à tela de entrada.
**Provê:** identidade da conta, usada por todas as features para ligar e filtrar dados.

### F02. Estrutura do app
**Story:** Como usuário, quero um app para celular e computador, no navegador ou instalado, com navegação simples e cara de menu de console, e configurar as minhas plataformas.
**Capacidades:**
- PWA instalável no celular e no computador (nome e ícone SavePoint; o ícone é o logotipo simplificado, F17).
- Abas: Backlog · Meus jogos · De olho · Zerados · Painel. A aba Painel fica escondida até a F11 existir. No celular, navegação inferior e botão flutuante "+", que abre Adicionar jogo; no computador, navegação lateral (F17).
- Tema: escuro por padrão; fundo em degradê suave que muda de tom por aba e se dissolve no fundo; uma cor própria por plataforma, no selo com o nome (F17); letra pixelada nos títulos das telas, fonte display nos demais títulos e fonte legível no resto.
- Telas vazias com orientação em todas as listas.
- Configurações: **Minhas plataformas** (padrão: Switch, Switch 2, PS5, PC, 3DS); **Som** (desligado por padrão); **Importar** e **Exportar** (entradas para F14 e F15); **Sair**.
- Sem internet: mensagem clara (o app depende de conexão na v1).
**Provê:** casca de navegação, tema, Configurações e a lista "Minhas plataformas" usada por F03 e pelos filtros.

### F03. Adicionar jogo
**Story:** Como usuário, quero cadastrar um jogo rapidamente buscando pelo título, ou à mão quando ele acabou de ser anunciado.
**Capacidades:**
- Busca por título no IGDB com filtro de plataforma; resultado com capa, título, ano e plataformas.
- Ao escolher: plataforma (só entre Minhas plataformas) e destino:
  - **De olho** → posse `DE_OLHO`; ano da lista = ano de lançamento conhecido, ou ano seguinte ao atual quando não há data; editável.
  - **Meus jogos** → `COMPRADO`, compra fora da lista (não planejada).
  - **Assinatura** → `ASSINATURA` + serviço.
  - **Backlog** → `NA_FILA`; pergunta a posse (Comprado / Assinatura / Não tenho), com "Comprado" marcado.
- Categoria principal (uma por jogo), sugerida pelo primeiro gênero do IGDB, editável. Lista de categorias = gêneros do IGDB traduzidos + categorias criadas pelo usuário (pertencem à conta).
- **Cadastrar sem IGDB:** título, plataforma, lançamento (data, mês, trimestre, ano ou "TBD") e categoria.
- **Aviso de duplicado:** mesmo título e plataforma já cadastrados → "Abrir o existente" ou "Cadastrar mesmo assim".
**Provê:** o cadastro de jogos usado por todas as listas.

### F04. Detalhe do jogo
**Story:** Como usuário, quero ver e corrigir tudo de um jogo e mudar seu status num lugar só.
**Capacidades:**
- Todos os campos editáveis. Campo editado à mão ganha cadeado (o Atualizar não o sobrescreve); tocar no cadeado devolve ao modo automático.
- **Ligar ao IGDB** um jogo cadastrado sem IGDB, sem perder o que foi preenchido (o que foi preenchido à mão fica com cadeado).
- Histórico de datas de lançamento em linha do tempo.
- Mudança de posse (inclui serviço de assinatura e data de saída do catálogo, manual).
- Mudança de backlog:
  - **Começar a jogar** → `JOGANDO`, grava data de início. Mais de um jogo pode estar em `JOGANDO`.
  - **Zerei** → `ZERADO`; pede mês/ano (padrão: mês atual), nota pessoal 0–10 e comentário de uma frase, ambos opcionais. Permitido para jogo fora do backlog.
  - **Abandonei** → `ABANDONADO`, grava mês/ano.
  - **Tirar do backlog** → fora do backlog; não disponível para `ZERADO` (o histórico não se perde).
- **Excluir** com confirmação; o jogo some de todas as listas.
- Links externos: Metacritic, HowLongToBeat, Deku Deals (Switch/Switch 2), PS Store (PS5), Steam (PC).
**Provê:** fluxo de mudança de status (Começar, Zerei, Abandonei, Tirar) reutilizado pelas ações rápidas das listas.

### F05. Atualizar: dados do IGDB e adiamento
**Story:** Como usuário, quero tocar em Atualizar e ter data, capa e categoria em dia, sabendo quais jogos foram adiados.
**Capacidades:**
- **Atualizar um jogo** (Detalhe): busca no IGDB a data de lançamento da plataforma do cadastro, a capa e os gêneros (sugerem categoria se ela não tiver cadeado).
- **Data com várias regiões no IGDB:** vale a primeira região com data para a plataforma, mesmo vaga, nesta ordem: Brasil, mundial, América do Norte, Europa, depois as outras. Um "TBD" só vale quando nenhuma região tem data. Dentro da região, o lançamento completo vence o acesso antecipado e a data mais precisa vence a mais vaga. A mesma regra vale na busca (F03) e no Atualizar.
- Ao salvar um jogo novo ligado ao IGDB, o Atualizar roda sozinho; ao usar "Ligar ao IGDB", também.
- Categoria diferente da sugerida, escolhida ao adicionar um jogo do IGDB, já nasce com cadeado.
- **A1** Campo com cadeado não é sobrescrito. **A2** Valor vazio vindo da fonte não apaga valor existente.
- **R13** Toda mudança de data entra no histórico (data, texto, quando foi registrada).
- **R14** Adiamento conforme a regra da seção "Conceitos": selo "Adiado (n×)".
- **R15** Quando a data de lançamento passa, o selo vira "Lançado".
- Jogo de olho cuja data muda para outro ano (adiado, antecipado ou que ganhou data) muda sozinho para a lista daquele ano; jogo que vira "TBD" vai para a lista do ano seguinte ao da lista em que estava. Vale também para data mudada à mão.
- **Atualizar todos os jogos** (Configurações): o Atualizar tudo sobre todos os jogos da conta.
- **Atualizar tudo** (oferecido por cada lista a partir da F07): processa os jogos da lista em tela, respeitando filtros, em sequência com ~1 s entre jogos, com progresso ("7 de 31") e **Cancelar** (mantém o que já foi atualizado). O progresso acompanha o usuário em todas as telas. **A3**
- **A4** Resumo no fim ("2 adiados · 3 notas novas · 1 tempo atualizado · 1 falha"); tocar abre a lista das mudanças.
- **A5** Falha numa fonte não impede as outras; o jogo fica marcado "Atualização parcial".
- **A6** Cada jogo mostra "Atualizado há X dias". Jogo sem IGDB é pulado, com aviso.
**Erros:** IGDB fora do ar → jogo fica como estava, marcado com falha no resumo. Fechar o app no meio do Atualizar tudo equivale a Cancelar: o que já foi atualizado fica.
**Provê:** mecanismo de atualização (um e tudo), detecção de adiamento e troca de ano usados por F06, F07, F08, F09 e F14.

### F06. Nota e tempo de jogo
**Story:** Como usuário, quero a nota da crítica e o tempo de jogo de cada título sem digitar.
**Capacidades:**
- O Atualizar passa a trazer a nota da crítica da plataforma (Metacritic, lido da página do jogo; sem nota na plataforma, a nota geral da página, com essa indicação) e o tempo do HowLongToBeat (Main + Extra e Main, em horas). Quando o HowLongToBeat não tem o tempo do jogo, vale o do IGDB, e a tela informa que veio do IGDB.
- No primeiro acerto, guarda a identificação do jogo no HowLongToBeat e passa a usá-la em vez da busca por título.
- Falha numa fonte: campo fica como está, jogo marcado "Atualização parcial", preenchimento manual possível. Se o HowLongToBeat falha e o jogo não tem tempo, entra o do IGDB, com a indicação.
- Em "Editar": nota e horas à mão, com cadeado, ou o link da página certa no Metacritic e no HowLongToBeat, que o Atualizar passa a usar.
- O resumo do Atualizar conta notas novas e tempos atualizados.
**Erros:** página ou endpoint mudou / acesso barrado → falha registrada por fonte, sem afetar IGDB.

### F07. De olho
**Story:** Como usuário, quero acompanhar os lançamentos de cada ano que me interessaram, saber quando são adiados e decidir se compro quando lançarem.
**Capacidades:**
- Seletor de ano (padrão: ano atual). Lista agrupada por mês de lançamento; itens sem data exata ("2027", "TBD") no fim.
- Cartão: capa, título, plataforma, data, nota (quando houver), selos "Adiado (n×)", "Lançado", "Esperando promoção", "Do ano anterior".
- Ações:
  - **Comprei** → `COMPRADO`, compra planejada, data de compra = hoje.
  - **Não me interessou** → `NAO_TENHO`; continua na lista daquele ano, riscado.
  - **Esperar promoção** (só jogos já lançados) → marca o jogo.
- **Virada do ano** (ao abrir a lista do ano novo):
  - Adiados já trocaram de ano sozinhos (F05) e não entram na revisão.
  - Jogos **sem data exata** ainda esperando na lista do ano anterior → oferta "Manter todos" (vão para o ano novo com selo "Do ano anterior") ou "Revisar um a um" (Manter / Não me interessou).
  - Jogos marcados "Esperando promoção" passam sozinhos para o ano novo, com o selo.
  - Jogos lançados sem marcação ficam na lista do ano em que lançaram, com selo "Lançado", e as ações continuam disponíveis lá.
- Topo: "5 de 17 comprados · 3 adiados".
- Bloco final "Comprados fora da lista neste ano" (compras não planejadas com data de compra no ano).
- Sugere atualizar jogos atualizados há mais de 30 dias. Botão Atualizar tudo.
- Visual: esta tela não foi desenhada; segue o mesmo estilo das imagens de referência.

### F08. Meus jogos
**Story:** Como usuário, quero ver minha biblioteca e mandar jogos para o backlog.
**Capacidades:**
- Jogos `COMPRADO`; chave "Incluir assinaturas" mostra também `ASSINATURA`, com selo do serviço.
- Selos: "No backlog", "Jogando", "Zerado", "Abandonado".
- Ação principal: **Adicionar ao backlog** (quando fora dele) → `NA_FILA`.
- Filtros: plataforma, categoria, "fora do backlog", "não zerados". Busca por título.
- Botão Atualizar tudo.
- Visual: esta tela não foi desenhada; segue o mesmo estilo das imagens de referência.

### F09. Backlog
**Story:** Como usuário, quero ver o que estou jogando e o que vem na fila, e mover os jogos entre os status com um toque.
**Capacidades:**
- Lista em seções: "Jogando" primeiro, com destaque visual nos cartões, e depois "Na fila". Seção sem jogos não aparece.
- Cartão: capa, título, plataforma, categoria, nota, horas, status.
- Ações rápidas: Começar a jogar · Zerei · Abandonei · Tirar do backlog (fluxos da F04).
- Filtros: plataforma, categoria, status; chips extras para ver `ZERADO` e `ABANDONADO`, cada um na sua seção ("Zerados", "Abandonados") depois de "Na fila", sem ordem manual. Busca por título, combinada com os filtros.
- Ordenação: manual (arrastar ou, no computador, também por teclado; a ordem fica salva), nota, menor tempo, maior tempo, data de inclusão. Toda ordenação vale dentro de cada seção; arrastar não leva um jogo para outra seção, o que só acontece pelas ações (ex.: Começar a jogar).
- Rodapé: total de jogos e soma de horas da fila; jogos sem tempo contados à parte ("3 sem tempo").
- Botão Atualizar tudo (a busca conta como filtro da lista em tela).
- Visual conforme as imagens de referência (celular e computador).

### F10. Zerados
**Story:** Como usuário, quero ver o histórico do que zerei em cada ano.
**Capacidades:**
- Filtro por ano (padrão: ano atual) e "Todos os anos"; filtro por plataforma.
- Lista por mês, do mais recente ao mais antigo: título, plataforma, nota da crítica, nota pessoal, comentário.
- Topo: "9 zerados em 2026" (sem meta na v1) e a média da nota pessoal do período filtrado, sem contar os sem nota. Cada zerada entra com a sua nota, inclusive as de um jogo rejogado; sem nenhuma nota no período, a média não aparece. Abandonados não aparecem.
- Visual conforme as imagens de referência (celular e computador), mas agrupado por mês, não por ano.

### F11. Painel do ano
**Story:** Como usuário, quero um resumo visual do meu ano de jogos.
**Capacidades:**
- Seletor de ano.
- Cards: zerados no ano; horas estimadas (soma do Main + Extra dos zerados, com quantos estão sem tempo); abandonados; compras planejadas × fora da lista; % da lista De olho comprada; horas restantes no backlog.
- Gráficos: zerados por mês, por plataforma, por categoria.
- A aba Painel passa a aparecer na navegação.

### F12. Qual jogo agora?
**Story:** Como usuário, quero uma sugestão do que jogar a seguir conforme o tempo que tenho.
**Capacidades:**
- Modal aberto a partir do Backlog.
- Fonte: "Só o backlog" (padrão) ou "Backlog + meus jogos" (incluindo assinaturas). `ZERADO` e `ABANDONADO` ficam sempre de fora.
- Tempo disponível em horas: filtra Main + Extra ≤ valor; jogos sem tempo entram com aviso.
- Plataforma e categoria opcionais.
- Modo simples: até 5 sugestões por nota decrescente, desempate pelo menor tempo; jogos sem nota no fim.
- Se houver jogos `JOGANDO`: aviso "Você está jogando X".
- Cada sugestão tem "Começar a jogar".
**Provê:** candidatos filtrados para o modo IA (F13).

### F13. Recursos com IA
**Story:** Como usuário, quero uma sugestão mais esperta do que jogar e entender por que um jogo foi adiado.
**Capacidades:**
- **Modo IA do "Qual jogo agora?":** envia os candidatos já filtrados e os 3 últimos zerados; devolve até 5 sugestões com uma frase de justificativa cada.
- **Por que adiou?** (só com selo Adiado): busca a notícia do adiamento na web, resume em 1–2 frases com o link da fonte e salva no jogo (não chama a IA de novo para o mesmo adiamento).
**Erros:** IA indisponível → mensagem clara; modo simples continua disponível.

### F14. Importação
**Story:** Como usuário, quero trazer minha planilha atual e listas de títulos para o app sem redigitar.
**Capacidades:**
- Configurações → Importar: aceita o .xlsx inteiro ou um CSV por aba.
- Mapeamento:
  - "Zerados AAAA", seção de zerados → `ZERADO`, mês/ano = mês da linha + ano da aba.
  - "Zerados AAAA", seção "Na Fila para Zerar" → `NA_FILA`; posse pela coluna "Comprado?".
  - "Compras AAAA" → lista De olho do ano AAAA; posse pela coluna "Comprado?".
- Coluna "Comprado?":

  | Valor | Compras AAAA | Na fila |
  |---|---|---|
  | Sim / SIM | `COMPRADO`, planejado | `COMPRADO` |
  | Plus | `ASSINATURA`, PS Plus | `ASSINATURA`, PS Plus |
  | Game Pass | `ASSINATURA`, Game Pass | `ASSINATURA`, Game Pass |
  | Não | `NAO_TENHO` (Não me interessou, riscado) | `NAO_TENHO` + `NA_FILA` (não entra no De olho) |
  | Adiado | `DE_OLHO` (a data vem do Atualizar) | Ver regra abaixo |
  | vazio | `DE_OLHO` | Ver regra abaixo |

- **Na fila com "Adiado" ou vazio:** o jogo continua `NA_FILA` e a posse depende da data de lançamento obtida na ligação com o IGDB (I3):
  - ainda não lançou → `DE_OLHO`, na lista do ano de lançamento (sem data conhecida: ano seguinte ao atual, como na F03);
  - já lançou → `NAO_TENHO`.

- **I1** Normalizar plataforma ("Switch 2", "Switch2", "Switch 2 " → Switch 2; "Switch " → Switch).
- **I2** Juntar duplicados de título + plataforma; vale o status mais avançado (Zerado > Jogando > Na fila).
- **I3** Ligar cada título ao IGDB por busca; acertos de baixa confiança ("DeathStranding", "Zelda Tears of the king") vão para uma tela de confirmação antes de salvar: confirmar, escolher outro resultado ou importar sem IGDB.
- **I4** Zerado e também na fila de outro ano, mesma plataforma → um só registro `ZERADO`. Plataformas diferentes são jogos diferentes.
- **I5** No fim, Atualizar em todos os importados (progresso e cancelar) e resumo: importados, juntados, sem IGDB.
- **Reimportar** só acrescenta jogos novos; jogos já existentes (mesmo título e plataforma) não são alterados — o app é a fonte da verdade.
- **Lista de títulos:** colar um título por linha, escolher plataforma, posse e se entram no backlog; passa pela mesma confirmação de I3.

### F15. Exportar dados
**Story:** Como usuário, quero baixar meus dados para ter uma cópia fora do app.
**Capacidades:** Configurações → Exportar: baixa só os dados da conta em CSV (uma linha por jogo) e JSON (tudo, incluindo histórico de datas e cadeados).

### F16. Transições e comemorações
**Story:** Como usuário, quero que usar o app seja divertido, como um menu de console.
**Capacidades:**
- Efeitos da seção 6.10 do PEDIDO: troca de aba com deslize e ícone que salta; capa que cresce e vira o topo do Detalhe; parallax no Detalhe (o fundo desfocado do celular já vem da F17); listas em cascata e reposicionamento animado; cartão que "levanta" ao arrastar; gestos no cartão (direita: Começar a jogar; esquerda: Zerei / Abandonei); shimmer e números piscando no Atualizar; tremor no selo Adiado e linha do tempo animada; gráficos desenhados e números contando no Painel; roleta no "Qual jogo agora?"; pressão visual e vibração curta nos botões.
- **Zerar um jogo:** tela de "conquista desbloqueada" com selo animado, confete e nota pessoal em estrelas (sem barra de meta).
- Sombra colorida dos cartões tirada da cor dominante da capa.
- Som opcional (cliques estilo menu de console), conforme a chave das Configurações.
- **D1** Animar só `transform` e `opacity`. **D2** 200–350 ms; comemorações até ~1,5 s, sempre puláveis com um toque. **D3** Respeitar `prefers-reduced-motion` (fades simples, sem confete e parallax). **D4** Vibração com `navigator.vibrate` (Android; no iPhone só visual). **D5** Nenhuma animação bloqueia o uso.

### F17. Layout para computador e novo visual
**Story:** Como usuário, quero usar o SavePoint com conforto também no computador, com o novo visual aprovado nos dois tamanhos.
**Capacidades:**
- Adapta só o que já existe (F01 a F04): entrada, navegação, listas vazias, Adicionar jogo, Detalhe, Configurações e sem conexão. Não antecipa as listas da F07 a F10.
- **Computador** (janela a partir de 1024 px de largura; abaixo disso vale o layout de celular): navegação lateral em todas as telas com a conta logada, com as abas, Adicionar jogo, Configurações e o nome e a foto da conta Google (sem foto, a inicial do nome). O conteúdo aproveita a largura. Tudo funciona por teclado, com foco visível.
- **Celular:** mantém a navegação inferior e o botão "+", nas mesmas telas de hoje.
- O degradê continua mudando de tom por aba e se dissolve no fundo, sem corte seco.
- **Logotipo do app:** cartão de memória com um cristal no centro, desenhado em SVG a partir da referência `logo.png`, em duas versões:
  - **completa**, na tela de entrada, com o nome "SavePoint" em letra pixelada como parte do desenho;
  - **simplificada**, no ícone do app, na aba do navegador, no cabeçalho e na navegação lateral: só o contorno do cartão e o cristal, legível em 16 px. O nome ao lado dela usa a letra pixelada dos títulos.
- O cristal é o da imagem de referência (hexágono alongado com facetas, em azul e verde), por escolha do dono.
- Ícones nas abas e em Configurações, e cor nos botões de ação como nas telas de referência: Zerei em verde; Abandonei, Sair e Excluir jogo em vermelho.
- **Topo do Detalhe no celular:** a capa do jogo, ampliada e desfocada, é o fundo e se dissolve no fundo da tela, com o texto sempre legível, seja a capa clara ou escura. Sem capa, ou se ela não carregar, usa o degradê da aba de onde o Detalhe foi aberto (sem origem, o do Backlog). No computador, o Detalhe não tem esse fundo. O movimento (parallax) fica na F16.
- **Letra pixelada** nos títulos das telas (Backlog, Configurações e as demais). No Detalhe, o nome do jogo continua na fonte display, por ser longo.
- **Selo das plataformas:** fundo cheio na cor da plataforma e o nome completo em branco, como nas telas de referência, sem logotipo nem sigla. Cada plataforma do catálogo tem uma cor só dela: Switch vermelho, Switch 2 vermelho-escuro, PS5 azul, PS4 azul-escuro, Xbox Series verde, Xbox One verde-oliva, PC verde-azulado, Steam Deck roxo, 3DS cinza-azulado, Celular laranja-escuro.
- O mesmo selo aparece no Detalhe, nos resultados da busca, nos filtros e em Minhas plataformas.
- Os textos de orientação das listas vazias citam o botão que existe na tela: "+" no celular, "Adicionar jogo" no computador.
- Fora essas mudanças visuais, nenhum comportamento da F01 a F04 muda.
**Provê:** navegação, layout nos dois tamanhos e selos de plataforma usados por todas as telas seguintes.

## 6. Fora do escopo

Na v1 o SavePoint não terá:
- **Meta anual** de zerados e a comemoração de bater a meta (depois, V2).
- **Upload de imagem** de capa para jogos sem IGDB (depois, V2).
- **Opções para o adiamento de ano** na lista De olho (v1: o jogo muda de ano sozinho) (depois, V2).
- Preços e promoções (só links para lojas; "Esperando promoção" é apenas uma marcação).
- Aviso automático de saída do catálogo de assinaturas (na v1 a data é manual).
- Notificações push.
- Uso offline (o app depende de internet na v1).
- App nativo (celular ou computador): o app é web, instalável como PWA.
- Estúdio do jogo (aparece nas imagens de referência, mas não entra).
- Mais de um usuário (os dados já ficam separados por conta).
- Tela para gerenciar a lista de contas autorizadas (na v1 ela é mantida fora do app).

## 7. Dependências e ondas

| ID | Feature | Prioridade | Depende de |
|----|---------|----------|------------|
| F00 | Base do projeto | 1 | — |
| F01 | Login e acesso | 1 | F00 |
| F02 | Estrutura do app | 1 | F01 |
| F03 | Adicionar jogo | 1 | F02 |
| F04 | Detalhe do jogo | 1 | F03 |
| F05 | Atualizar: dados do IGDB e adiamento | 1 | F04, F17 |
| F06 | Nota e tempo de jogo | 1 | F05 |
| F07 | De olho | 1 | F05 |
| F08 | Meus jogos | 1 | F05 |
| F09 | Backlog | 1 | F05 |
| F10 | Zerados | 1 | F04, F17 |
| F11 | Painel do ano | 2 | F06, F07, F09, F10 |
| F12 | Qual jogo agora? | 2 | F06, F09 |
| F13 | Recursos com IA | 3 | F05, F12 |
| F14 | Importação | 1 | F05, F07 |
| F15 | Exportar dados | 1 | F03, F17 |
| F16 | Transições e comemorações | 3 | F07, F08, F09, F10, F11, F12 |
| F17 | Layout para computador e novo visual | 1 | F04 |

- **Ondas:**
  - Onda 0: F00
  - Onda 1: F01
  - Onda 2: F02
  - Onda 3: F03
  - Onda 4: F04
  - Onda 5: F17
  - Onda 6: F05, F10, F15
  - Onda 7: F06, F07, F08, F09
  - Onda 8: F11, F12, F14
  - Onda 9: F13, F16
- **Prioridade:** 1 essencial, 2 importante, 3 desejável.
- As listas F07–F09 dependem da F05 porque cada uma oferece o seu "Atualizar tudo". Com uma pessoa construindo, as ondas são a ordem de execução.
- F05, F10 e F15 dependem da F17 para já nascerem no novo layout, nos dois tamanhos.

## 8. Critérios de aceite

### Todas as telas (da F17 em diante)
- Toda tela nova ou alterada funciona em 390×844 e em 1280×800, sem rolagem lateral e sem conteúdo cortado, conferida nos dois tamanhos.
- No computador, toda ação da tela pode ser feita por teclado, com foco visível.

### F00. Base do projeto
- O ambiente sobe de um clone novo com um comando (`npm run env:start`), mesmo com a porta padrão ocupada (escolhe outra e informa).
- Cada branch usa um banco com as suas migrações e seed: trocar de branch e rodar `env:start` recria o banco local sem passo manual.
- `check`, `check:fast` e `check:commit` rodam e passam; um teste vermelho que importa um módulo ainda inexistente pode ser commitado antes do código.
- Um teste unitário, um de integração e um de ponta a ponta de exemplo passam.
- Um commit ruim é rejeitado pelos dois git hooks (lint pelo pre-commit, mensagem pelo commit-msg), provado tentando um de cada.
- A ferramenta de navegador (Playwright) abre o app e tira uma captura.
- Os componentes base e os tokens de tema existem, a página inicial usa só eles, e o gate rejeita uma cor crua em código de feature.
- A coluna "Copiar de" da guideline aponta para um arquivo de referência de cada tipo, e todos existem.
- A URL de saúde (`/api/health`) responde OK com o app e o banco no ar, e erro com o banco fora.
- A guideline e as permissões em `stack/` batem com o que foi construído e estão instaladas.
- As seções `[STACK]` do `AGENTS.md` estão preenchidas.

### F01. Login e acesso
- Sem login, nenhuma tela além da de entrada e nenhum dado ficam acessíveis.
- "Entrar com Google" com a conta autorizada abre o app; com outra conta Google mostra "Acesso não autorizado" e nenhum dado.
- A lista de contas autorizadas começa só com a conta do dono.
- Fechar e reabrir o app mantém a sessão, sem pedir login.
- "Sair" nas Configurações encerra a sessão e volta à tela de entrada.
- Todo dado gravado fica ligado à conta que o cadastrou; uma conta não consegue ler nem alterar dados de outra, nem por chamada direta ao banco.

### F02. Estrutura do app
- O app pode ser instalado no celular (Android e iPhone) e no computador com nome e ícone SavePoint.
- A navegação (inferior no celular; lateral no computador, F17) mostra Backlog · Meus jogos · De olho · Zerados; a aba Painel não aparece enquanto a F11 não existir. No celular, o botão "+" abre Adicionar jogo.
- Tema escuro por padrão; o degradê do fundo muda de tom ao trocar de aba; cada plataforma tem sua cor, no selo com o nome (F17); os títulos das telas usam a letra pixelada (F17), e os demais, a fonte display.
- Cada lista vazia mostra uma orientação de como adicionar jogos.
- Configurações mostra Minhas plataformas (padrão Switch, Switch 2, PS5, PC, 3DS), Som (desligado), Importar, Exportar e Sair.
- Plataforma removida de Minhas plataformas deixa de aparecer na escolha de plataforma ao adicionar jogo; jogos já cadastrados nela continuam nas listas e estatísticas.
- Sem conexão, o app mostra uma mensagem clara de que precisa de internet.

### F03. Adicionar jogo
- Buscar por título retorna resultados do IGDB com capa, título, ano e plataformas; o filtro de plataforma restringe os resultados.
- A escolha de plataforma só oferece Minhas plataformas.
- Destino De olho grava posse De olho com ano da lista = ano de lançamento, ou ano seguinte ao atual quando não há data; o ano pode ser trocado antes de salvar.
- Destino Meus jogos grava Comprado, compra não planejada.
- Destino Assinatura exige o serviço (PS Plus, Game Pass, NSO, outro).
- Destino Backlog grava Na fila e pergunta a posse, com "Comprado" pré-selecionado.
- A categoria vem sugerida pelo primeiro gênero do IGDB e pode ser trocada por outra da lista ou por uma categoria nova criada pelo usuário.
- "Cadastrar sem IGDB" salva um jogo com título, plataforma, lançamento (data, mês, trimestre, ano ou TBD) e categoria.
- Cadastrar título + plataforma já existentes mostra o aviso com "Abrir o existente" e "Cadastrar mesmo assim".

### F04. Detalhe do jogo
- Editar um campo à mão mostra o cadeado nele; tocar no cadeado remove a marcação.
- "Ligar ao IGDB" num jogo cadastrado sem IGDB liga o jogo e preserva os campos preenchidos à mão, com cadeado.
- O histórico de datas aparece em ordem, com cada data e quando foi registrada.
- Começar a jogar grava a data de início; dois jogos podem estar Jogando ao mesmo tempo.
- Zerei pede mês/ano com o mês atual pré-selecionado, nota 0–10 e comentário opcionais; funciona também para jogo fora do backlog; o jogo passa a aparecer em Zerados e continua em Meus jogos com selo "Zerado".
- Abandonei grava o mês/ano; o jogo não aparece em Zerados.
- "Tirar do backlog" não é oferecido para jogo Zerado.
- Excluir pede confirmação e o jogo some de todas as listas.
- Links externos abrem Metacritic, HowLongToBeat e a loja da plataforma (Deku Deals para Switch/Switch 2, PS Store para PS5, Steam para PC).

### F05. Atualizar: dados do IGDB e adiamento
- Atualizar no Detalhe preenche data da plataforma do cadastro, capa e categoria sugerida a partir do IGDB.
- Salvar um jogo novo ligado ao IGDB dispara o Atualizar dele.
- Campo com cadeado não muda após o Atualizar, mesmo com valor diferente na fonte.
- Valor vazio na fonte não apaga valor existente.
- Mudança de data acrescenta uma entrada ao histórico.
- Data 15/03/2026 → 20/05/2026 marca "Adiado (1×)"; uma segunda mudança para depois marca "Adiado (2×)".
- "T3 2026" → 15/09/2026 não é adiamento; "2026" → 31/12/2026 não é adiamento; 15/03/2026 → "2026" é adiamento; qualquer data → "TBD" é adiamento.
- Jogo adiado e depois antecipado continua com o selo "Adiado (n×)" até lançar.
- Quando a data de lançamento passa, o selo vira "Lançado".
- Com datas de várias regiões, vale a ordem Brasil, mundial, América do Norte, Europa, outras; na mesma região, o lançamento completo vence o acesso antecipado e a data mais precisa vence a mais vaga, na busca e no Atualizar. Um "TBD" só vale quando nenhuma região tem data para a plataforma.
- Se a região usada muda entre duas atualizações, a data muda e entra no histórico; só conta como adiamento se a região anterior também adiou (ou virou "TBD") e a data mostrada também é adiamento.
- Mudar a data à mão de um jeito que contaria como adiamento pergunta "Foi adiado ou é correção?"; a correção entra no histórico e não conta no selo.
- Categoria diferente da sugerida, escolhida ao adicionar, não muda no Atualizar.
- Jogo De olho na lista de 2028 antecipado para 2027 aparece na lista de 2027; jogo De olho sem data que ganha uma data de 2028 aparece na lista de 2028.
- Jogo De olho na lista de 2027 adiado para 2028 aparece na lista de 2028; jogo De olho na lista de 2027 que vira "TBD" aparece na lista de 2028.
- O botão em Configurações atualiza todos os jogos da conta, mostra "n de N" e pode ser cancelado mantendo os já atualizados. (Que o Atualizar tudo de cada lista respeita os filtros dela é provado na F07, na F08 e na F09.)
- Fechar o app no meio do Atualizar tudo mantém os jogos já atualizados, como no Cancelar.
- No fim aparece o resumo das mudanças; tocar nele lista o que mudou por jogo.
- Falha numa fonte marca o jogo "Atualização parcial" e não impede as outras fontes.
- Cada jogo mostra "Atualizado há X dias"; jogo sem IGDB é pulado com aviso.

### F06. Nota e tempo de jogo
- Atualizar preenche a nota da crítica da plataforma do cadastro e as horas Main + Extra e Main do HowLongToBeat.
- Jogo sem tempo no HowLongToBeat recebe o do IGDB, com a indicação de que veio do IGDB.
- Jogo sem nota na plataforma do cadastro recebe a nota geral do Metacritic, com a indicação "nota geral".
- Colar em "Editar" o link da página certa do Metacritic ou do HowLongToBeat faz o Atualizar usar essa página.
- Após o primeiro acerto, o Atualizar seguinte usa a identificação guardada do HowLongToBeat, mesmo que o título do jogo tenha sido editado.
- Falha na fonte da nota ou no HowLongToBeat deixa o campo como estava, marca "Atualização parcial" e permite preenchimento manual; tempo vazio recebe o do IGDB, com a indicação.
- O resumo conta notas novas e tempos atualizados.

### F07. De olho
- O seletor de ano abre no ano atual; a lista agrupa por mês de lançamento e põe os jogos sem data exata no fim.
- Comprei grava Comprado, compra planejada e data de compra de hoje; o jogo passa a aparecer em Meus jogos.
- Não me interessou mantém o jogo riscado na lista daquele ano.
- "Esperar promoção" só aparece em jogos já lançados.
- O topo mostra "X de Y comprados · Z adiados" para o ano selecionado.
- O bloco "Comprados fora da lista neste ano" lista as compras não planejadas daquele ano.
- Ao abrir o ano novo, jogos sem data exata ainda esperando do ano anterior geram a oferta "Manter todos" / "Revisar um a um"; "Manter todos" os leva para o ano novo com o selo "Do ano anterior".
- Jogos adiados com data nova não entram nessa revisão.
- Jogos marcados "Esperando promoção" aparecem no ano novo com o selo, sem revisão.
- Jogos lançados sem marcação continuam na lista do ano em que lançaram, com "Lançado", e Comprei / Não me interessou continuam disponíveis.
- Jogos atualizados há mais de 30 dias geram a sugestão de atualizar.
- O Atualizar tudo processa só os jogos do ano e dos filtros em tela.

### F08. Meus jogos
- A lista mostra os jogos Comprado; "Incluir assinaturas" acrescenta os de Assinatura com o selo do serviço.
- Os selos refletem o status do backlog (No backlog, Jogando, Zerado, Abandonado).
- "Adicionar ao backlog" aparece só em jogos fora do backlog e os coloca Na fila.
- Os filtros (plataforma, categoria, fora do backlog, não zerados) e a busca por título se combinam.
- O Atualizar tudo processa só os jogos que a busca e os filtros deixam na lista.

### F09. Backlog
- A lista mostra a seção "Jogando", com cartões em destaque, e depois a seção "Na fila", em qualquer ordenação; seção sem jogos não aparece.
- As ações rápidas aplicam os mesmos fluxos e regras do Detalhe.
- Os chips mostram também Zerados e Abandonados quando ligados, cada um na sua seção, depois de "Na fila".
- A busca por título se combina com os filtros; o Atualizar tudo processa só os jogos que a busca e os filtros deixam na lista.
- A ordem manual, por arrastar ou por teclado no computador, funciona dentro das seções Jogando e Na fila, não muda o status do jogo e fica salva entre aberturas; as outras ordenações (nota, menor tempo, maior tempo, data de inclusão) ordenam dentro de cada seção.
- O rodapé mostra o total de jogos e a soma de horas da fila, e quantos estão sem tempo.

### F10. Zerados
- A lista abre no ano atual, agrupada por mês do mais recente ao mais antigo, com título, plataforma, nota da crítica, nota pessoal e comentário.
- "Todos os anos" mostra o histórico completo; o filtro de plataforma restringe a lista.
- O topo mostra "N zerados em AAAA"; nenhuma meta aparece.
- O topo mostra a média da nota pessoal das zeradas do período e da plataforma filtrados: zeradas sem nota não contam (8, 10 e uma sem nota dão média 9); sem nenhuma nota, a média não aparece.
- Abandonados não aparecem.

### F11. Painel do ano
- Os cards mostram, para o ano selecionado: zerados, horas estimadas (com quantos sem tempo), abandonados, planejadas × fora da lista, % da lista De olho comprada e horas restantes no backlog.
- Os gráficos de zerados por mês, plataforma e categoria batem com a lista de Zerados do ano.
- A aba Painel aparece na navegação.

### F12. Qual jogo agora?
- Com "Só o backlog", só entram Na fila e Jogando; com "Backlog + meus jogos", entram também Comprado e Assinatura fora do backlog; Zerados e Abandonados nunca entram.
- Com 10 h informadas, jogos com Main + Extra acima de 10 h não aparecem; jogos sem tempo aparecem com aviso.
- As sugestões (até 5) vêm por nota decrescente, desempate pelo menor tempo, jogos sem nota no fim.
- Com algum jogo Jogando, aparece "Você está jogando X".
- "Começar a jogar" numa sugestão muda o jogo para Jogando.

### F13. Recursos com IA
- O modo IA devolve até 5 sugestões, só entre os candidatos filtrados, cada uma com uma frase de justificativa.
- "Por que adiou?" só aparece em jogos com selo Adiado; mostra 1–2 frases e o link da fonte; reabrir mostra o resultado salvo sem nova chamada.
- Falha da IA mostra mensagem clara e o modo simples continua funcionando.

### F14. Importação
- Importar a planilha (xlsx ou CSV por aba) aplica o mapeamento da coluna "Comprado?" conforme a tabela da F14.
- Jogo da fila com "Não" entra como Não tenho + Na fila e não aparece em De olho.
- Jogo da fila com "Adiado" ou vazio que ainda não lançou entra como De olho + Na fila, na lista do ano de lançamento (sem data: ano seguinte ao atual); se já lançou, entra como Não tenho + Na fila e não aparece em De olho.
- Plataformas com variações de escrita são normalizadas (I1).
- Duplicados de título + plataforma viram um registro com o status mais avançado (I2, I4).
- Acertos de baixa confiança aparecem na tela de confirmação antes de salvar, com confirmar, escolher outro resultado ou importar sem IGDB.
- No fim, o Atualizar roda nos importados com progresso e cancelar, e aparece o resumo (importados, juntados, sem IGDB).
- Reimportar a mesma planilha não altera jogos existentes e não cria duplicados; só jogos novos são acrescentados.
- Colar uma lista de títulos com plataforma, posse e backlog escolhidos cadastra os jogos após a mesma confirmação.

### F15. Exportar dados
- Exportar baixa um CSV (uma linha por jogo) e um JSON com todos os dados da conta, incluindo histórico de datas e cadeados.
- O arquivo contém só dados da conta logada.

### F16. Transições e comemorações
- Cada momento da tabela de efeitos (seção 6.10 do PEDIDO, sem os itens de meta) tem o efeito descrito.
- Deslizar o cartão para a direita inicia "Começar a jogar"; para a esquerda abre Zerei / Abandonei.
- Zerar mostra a tela de conquista com selo, confete e estrelas, e um toque a pula.
- Com `prefers-reduced-motion` ligado, movimentos viram fades, sem confete e sem parallax.
- Durante qualquer transição é possível tocar no próximo item.
- Com Som ligado nas Configurações, os toques fazem sons curtos; desligado, nenhum som.

### F17. Layout para computador e novo visual
- Em 1280×800, as telas com a conta logada mostram a navegação lateral com as abas, Adicionar jogo, Configurações e o nome e a foto da conta Google; a navegação inferior e o "+" não aparecem.
- Conta sem foto, ou cuja foto não carrega, mostra a inicial do nome.
- Em 390×844, a navegação inferior e o "+" aparecem nas mesmas telas de antes; a navegação lateral não aparece.
- Entrada, listas vazias, Adicionar jogo, Detalhe, Configurações e o aviso de sem conexão funcionam nos dois tamanhos, sem rolagem lateral e sem conteúdo cortado; em 1280×800 o conteúdo aproveita a largura.
- O degradê tem um tom por aba e se dissolve no fundo, sem linha de corte visível, nos dois tamanhos.
- A entrada mostra o logotipo completo (cartão de memória com cristal e o nome em letra pixelada); o ícone do app instalado, a aba do navegador, o cabeçalho e a navegação lateral mostram o simplificado. O disquete não aparece em lugar nenhum.
- Em 16 px, dá para reconhecer o contorno do cartão e o cristal no logotipo simplificado.
- O cristal do logotipo é o da imagem de referência (conferência do dono).
- As abas e Configurações têm ícone; Zerei aparece em verde, e Abandonei, Sair e Excluir jogo em vermelho.
- Em 1024 px de largura aparece o layout de computador; em 1023 px, o de celular.
- Em 390×844, o topo do Detalhe de um jogo com capa mostra a capa ampliada e desfocada, sem linha de corte com o fundo, e o texto é legível com capa clara e com capa escura; sem capa, ou com a capa que não carrega, mostra o degradê da aba de origem.
- Toda plataforma do catálogo aparece num selo de fundo cheio, com o nome completo em branco e uma cor que nenhuma outra usa, sem logotipo nem sigla.
- Os títulos das telas e o nome "SavePoint" ao lado do logotipo aparecem em letra pixelada, com os acentos corretos.
- A licença do conjunto de ícones está conferida e registrada.
- O nome da plataforma está sempre escrito; a cor nunca é a única forma de reconhecê-la.
- Em 1280×800, dá para entrar, navegar, adicionar um jogo, editar e mudar o status no Detalhe e alterar as Configurações só com o teclado, sempre com o foco visível.
- A orientação de cada lista vazia cita o botão que existe naquele tamanho de tela.
- Os demais critérios da F01 à F04 continuam valendo sem mudança de comportamento.

### Cross-feature
- Um jogo muda de tela quando muda de posse ou status, sem ser cadastrado de novo (dono: F09).
- Um jogo Zerado continua em Meus jogos com o selo "Zerado" e aparece em Zerados (dono: F10).
- O "Atualizar tudo" de cada lista respeita os filtros dela (donos: F07, F08, F09).
- Após importar a planilha, as listas De olho, Meus jogos, Backlog e Zerados mostram os mesmos jogos da planilha, sem duplicados (dono: F14).

## 9. Plano de versões

| Marco | Objetivo | Features | Versão |
|-----------|------|----------|---------|
| MVP | Substituir a planilha: as três listas, o Atualizar com nota, tempo e adiamento, os zerados e a importação do histórico, no celular e no computador | F00, F01, F02, F03, F04, F05, F06, F07, F08, F09, F10, F14, F15, F17 | v0.1.0 |
| Encanto | Visão do ano, ajuda para escolher o próximo jogo, IA e efeitos | F11, F12, F13, F16 | v0.2.0 |

O MVP já permite largar a planilha. Painel, "Qual jogo agora?", IA e efeitos ficam para a v0.2: dão encanto, mas não substituem a planilha; a IA tem o provedor em aberto e os efeitos são caros de polir.

## 10. Riscos

| Risco | Impacto | Mitigação |
|------|--------|------------|
| A leitura da página do Metacritic quebra quando o site muda | alto | F06 isolada; falha não bloqueia o resto; nota manual; Q1 (OpenCritic como alternativa) |
| O endpoint não oficial do HowLongToBeat muda ou bloqueia | alto | Guardar a identificação do HLTB; "Atualização parcial"; tempo manual |
| Metacritic e HowLongToBeat barram a função publicada na Vercel | alto | Antes da F06, testar a função publicada lendo uma página de cada site e responder a Q1 com esse resultado |
| O Supabase gratuito pausa o projeto após cerca de uma semana sem uso | médio | Cron diário que mantém o banco ativo (architecture/TD-17) |
| Jogo recém-anunciado não existe no IGDB ou não tem data por plataforma | médio | Cadastro manual e "Ligar ao IGDB" depois |
| A importação liga um título ao jogo errado | médio | Tela de confirmação para baixa confiança; importar sem IGDB |
| Perda de dados ou o app parar de funcionar (o plano gratuito do Supabase não tem backups) | médio | Exportar CSV/JSON (F15) |
| Animações pesadas no celular | baixo | Regras D1–D5; efeitos só na v0.2 |

### Respondidas pela arquitetura
As entradas desta seção (PWA com React + Vite, funções da Vercel em `/api`, Supabase, login com Google e lista de contas autorizadas, dados por conta também contra chamada direta ao banco, pausa do Supabase) estão decididas em `docs/architecture.md` e `docs/decisions/technical-decisions-architecture.md`. O teste da função publicada contra Metacritic e HowLongToBeat passou em 2026-12-16 (Q1).

### Entradas para a pesquisa da F17
- Qual conjunto de ícones usar para as plataformas e qual é a licença dele.
- De onde vêm o nome e a foto da conta Google; nenhuma decisão técnica trata disso ainda.

## 11. Papéis

Não se aplica: projeto pessoal, uma pessoa decide, valida e constrói.

## 12. Perguntas em aberto

| # | Pergunta | Afeta | Responder até | Status |
|---|----------|---------|---------------------|--------|
| Q1 | Fonte da nota: Metacritic lido da página ou OpenCritic API (nota diferente). Responder com o resultado do teste da função publicada contra Metacritic e HowLongToBeat | F06 | onda 7 | respondida em 2026-12-16: Metacritic; os dois sites responderam à função publicada (nota-tempo/TD-01 e TD-02) |
| Q2 | Provedor de IA (precisa buscar na web para o "Por que adiou?") | F13 | onda 9 | aberta |

## 13. Histórico
- 2026-12-09: criado a partir do `PEDIDO.md`, com as mudanças da entrevista: sem meta na v1; "Compras" vira "De olho" (lista anual de lançamentos de interesse); regra de adiamento por último dia possível; "Esperando promoção"; Minhas plataformas; dados por conta; nome SavePoint.
- 2026-12-09: F14 corrigida: jogo da fila com "Adiado" ou vazio só vira De olho se ainda não lançou (ano de lançamento); já lançado entra como Não tenho + Na fila.
- 2026-12-09: F00 com critérios de aceite após a aprovação da proposta da base do projeto.
- 2026-12-09: refinado após a arquitetura: F01 com lista de contas autorizadas mantida fora do app (tela de gestão fora do escopo); F05 com fechar o app no meio do Atualizar tudo equivalendo a Cancelar; riscos de pausa do Supabase e de perda de dados atualizados; entradas para a arquitetura marcadas como respondidas.
- 2026-12-15: refinado após a aprovação do novo visual e da versão para computador: app para celular e computador; nova F17 (onda 5, MVP), da qual F05, F10 e F15 passam a depender; ondas seguintes e prazos de Q1 e Q2 deslocados em uma; critério geral de dois tamanhos e teclado; F02 (concluída) com navegação lateral e logotipos de plataforma, pedido de mudança entregue pela F17; F09 com busca por título e ordem manual também por teclado; F10 com média da nota pessoal; app nativo e estúdio do jogo fora do escopo.
- 2026-12-15: refinado após o logotipo definitivo e dois ajustes visuais: F17 com cartão de memória e cristal no lugar do disquete (versões completa e simplificada) e com a capa desfocada no topo do Detalhe no celular, que sai da F16 (onde fica só o parallax); F09 em seções "Jogando" e "Na fila", com ordenação dentro de cada uma e chips extras em seções próprias.
- 2026-12-15: F17 ajustada na spec, por decisão do dono: o cristal do logotipo é o da imagem de referência, sem a exigência de não lembrar a rupia; layout de computador a partir de 1024 px; ícones nas abas e cor nos botões Zerei, Abandonei, Sair e Excluir jogo, como nas telas de referência.
- 2026-12-15: F17 ajustada na conferência humana, por decisão do dono: selos de plataforma com fundo cheio e só o nome, uma cor por plataforma, sem logotipo nem sigla; letra pixelada nos títulos das telas e no nome ao lado do logotipo.
- 2026-12-16: F05 ajustada na spec, por decisão do dono: ordem fixa de regiões para a data do IGDB (na busca e no Atualizar), com "TBD" valendo só quando nenhuma região tem data, e troca de região não conta como adiamento; pergunta "Foi adiado ou é correção?" na data mudada à mão; a lista De olho segue toda mudança de ano; categoria trocada ao adicionar nasce com cadeado; "Atualizar todos os jogos" em Configurações, com o respeito aos filtros provado na F07, F08 e F09.
- 2026-12-16: F05 corrigida depois de concluída, por decisão do dono: troca de região conta como adiamento quando a região anterior também adiou (ou virou "TBD") e a data mostrada também é adiamento; antes, nunca contava.
- 2026-12-16: Q1 respondida na pesquisa da F06, por decisão do dono: nota do Metacritic; tempo do HowLongToBeat, com o do IGDB quando ele não tiver o jogo e a origem informada na tela (critério novo na F06).
- 2026-12-16: F06 ajustada na spec, por decisão do dono: nota geral do Metacritic, com aviso, quando falta a da plataforma; tempo do IGDB também quando o HowLongToBeat falha e o campo está vazio; correção por link colado em "Editar"; o resumo conta tempo novo, de outra fonte ou com mudança de 1 h ou mais.
