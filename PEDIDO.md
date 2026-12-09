# Games.AI — Especificação v1

> Nome provisório. App pessoal para controlar a lista de compras, a biblioteca, o backlog e os jogos zerados, com nota do Metacritic, tempo do HowLongToBeat e aviso de adiamento. Substitui a planilha anual (abas "Zerados AAAA" e "Compras AAAA").

---

## 1. Visão geral

### 1.1 Objetivo
Ter num lugar só, instalável no celular:
- os jogos que quero comprar no ano e se foram adiados;
- os jogos que tenho;
- os jogos que quero jogar (backlog) e em que pé estão;
- o histórico de jogos zerados por ano, com a meta de 1 por mês.

### 1.2 Princípios
- **Um jogo, um cadastro.** As telas são visões da mesma lista; o jogo muda de tela quando muda de status, sem ser digitado de novo.
- **Atualização sob demanda.** Não há job agendado: os dados externos são buscados quando eu toco em **Atualizar**.
- **Edição manual sempre vence.** Se eu corrigir um valor à mão, o Atualizar não sobrescreve.
- **Cada versão é um jogo.** Ocarina of Time (3DS) e Ocarina of Time (Switch 2) são cadastros diferentes.

---

## 2. Arquitetura

Mesmo modelo do Finance.AI e do Financeiro Casa: PWA, Vercel e Supabase.

| Camada | Escolha |
|---|---|
| Front-end | React + Vite, PWA (manifest + service worker), instalável no celular |
| Back-end | Funções serverless da Vercel em `/api` |
| Hospedagem | Vercel |
| Banco | Supabase (decidido) |
| IA | Opcional, só em "Por que adiou?" e no modo IA do "Qual jogo agora?" |

**Por que `/api` é obrigatório:** guardar as chaves (IGDB, IA) fora do navegador e contornar o CORS de HowLongToBeat e Metacritic.

---

## 3. Conceitos

Cada jogo cadastrado tem **duas informações independentes**:

### 3.1 Posse — "eu tenho?"
| Valor | Significado |
|---|---|
| `QUERO_COMPRAR` | Está na lista de compras do ano |
| `COMPRADO` | É meu (físico ou digital, pago ou grátis) |
| `ASSINATURA` | Tenho acesso por PS Plus, Game Pass etc. |
| `NAO_TENHO` | Não tenho e não pretendo comprar agora (ex.: desisti da compra) |

### 3.2 Backlog — "eu quero jogar?"
| Valor | Significado |
|---|---|
| `null` | Fora do backlog |
| `NA_FILA` | Quero jogar, ainda não comecei |
| `JOGANDO` | Em andamento |
| `ZERADO` | Finalizei |
| `ABANDONADO` | Desisti |

Exemplos:
- FF VI pelo PS Plus, quero jogar → `ASSINATURA` + `NA_FILA`.
- Advance Wars comprado, sem pressa → `COMPRADO` + `null`.
- Wolverine, quero no lançamento → `QUERO_COMPRAR` + `null`.

---

## 4. Modelo de dados

### 4.1 `game` (um registro por jogo + plataforma)
| Campo | Tipo | Observação |
|---|---|---|
| id | uuid | |
| titulo | texto | |
| plataforma | enum | `SWITCH`, `SWITCH_2`, `PS5`, `PC`, `3DS`, ... |
| igdbId | int? | Para buscar dados |
| capaUrl | texto? | IGDB |
| categoria | enum | RPG, Ação, Plataforma, Aventura, Estratégia, Esporte, Party, Corrida, Puzzle, Outro. Sugerida a partir dos gêneros do IGDB, editável |
| dataLancamento | data? | Da plataforma do registro |
| dataLancamentoTexto | texto? | Quando não há dia exato: "2026", "T3 2026", "TBD" |
| historicoDatas | lista | `{ data, texto, registradaEm }` — cada mudança de data |
| adiado | bool | Calculado: a data mais recente é posterior à anterior |
| metacritic | int? | Nota da crítica |
| hltbMainExtra | decimal? | Horas (Main + Extra) |
| hltbMain | decimal? | Horas (Main Story), informativo |
| camposManuais | lista | Campos editados à mão que o Atualizar não pode sobrescrever |
| atualizadoEm | datahora? | Último Atualizar com sucesso |

### 4.2 Dados pessoais (no mesmo registro ou em `user_game`, conforme o banco)
| Campo | Tipo | Observação |
|---|---|---|
| posse | enum | Seção 3.1 |
| servicoAssinatura | enum? | `PS_PLUS`, `GAME_PASS`, `NSO`, outro. Só com `ASSINATURA` |
| saiDoCatalogoEm | data? | Manual na v1 |
| anoListaCompra | int? | Ano em que entrou na lista de compras |
| planejado | bool | `true` se foi comprado a partir da lista de compras |
| dataCompra | data? | |
| backlog | enum? | Seção 3.2 |
| ordemFila | int? | Ordem manual no backlog |
| dataInicio | data? | Ao virar `JOGANDO` |
| dataFim | mês/ano? | Ao virar `ZERADO` ou `ABANDONADO` |
| notaPessoal | 0–10? | Ao zerar |
| comentario | texto? | Uma frase ao zerar |

### 4.3 `config`
| Campo | Padrão |
|---|---|
| metaAnual | 12 |
| plataformasAtivas | Switch, Switch 2, PS5, PC, 3DS |

---

## 5. Regras de negócio

### 5.1 Compras
- **R1** Adicionar à lista de compras → `posse = QUERO_COMPRAR`, `anoListaCompra = ano atual`.
- **R2** "Comprei" a partir da lista → `posse = COMPRADO`, `planejado = true`, `dataCompra = hoje`.
- **R3** Adicionar direto em Meus jogos → `posse = COMPRADO`, `planejado = false`. É assim que as compras fora da lista ficam registradas.
- **R4** "Desisti" → `posse = NAO_TENHO`. O jogo continua aparecendo na lista daquele ano, riscado.
- **R5** Virada do ano: itens ainda em `QUERO_COMPRAR` aparecem na lista do ano novo com o selo "Do ano anterior". Ao abrir a lista do ano novo, oferecer "Manter todos" ou revisar um a um.

### 5.2 Backlog
- **R6** "Adicionar ao backlog" (de Meus jogos, Assinaturas ou da busca) → `backlog = NA_FILA`. Não exige `COMPRADO`.
- **R7** `NA_FILA → JOGANDO` grava `dataInicio`. Mais de um jogo pode estar `JOGANDO`.
- **R8** `→ ZERADO` pede mês/ano (padrão: mês atual), nota pessoal e comentário opcionais. O jogo passa a aparecer em Zerados.
- **R9** `→ ABANDONADO` grava `dataFim`. Não conta na meta.
- **R10** "Tirar do backlog" → `backlog = null`. Não vale para `ZERADO` (o histórico não se perde).
- **R11** Zerar um jogo que não estava no backlog é permitido (ex.: a partir de Meus jogos).
- **R12** Um jogo `ZERADO` continua em Meus jogos com o selo "Zerado".

### 5.3 Adiamento
- **R13** No Atualizar, se a data de lançamento mudou, adicionar a nova data em `historicoDatas`.
- **R14** Se a nova data é posterior à anterior (ou virou "TBD"), `adiado = true` e o jogo ganha o selo "Adiado" na lista de compras. Mostrar quantas vezes foi adiado.
- **R15** Quando a data de lançamento passa, o selo vira "Lançado".

---

## 6. Telas

Navegação inferior com 5 abas: **Backlog · Meus jogos · Comprar · Zerados · Painel**. Botão flutuante "+" para adicionar jogo.

### 6.1 Backlog
- Lista de jogos com `backlog` em `NA_FILA` ou `JOGANDO`. Os `JOGANDO` aparecem primeiro, em destaque.
- Cartão: capa, título, plataforma, categoria, nota, horas, status.
- Ações rápidas: Começar a jogar · Zerei · Abandonei · Tirar do backlog.
- Filtros: plataforma, categoria, status. Chips extras para ver `ZERADO` e `ABANDONADO`.
- Ordenação: manual (arrastar), nota, menor tempo, maior tempo, data de inclusão.
- Rodapé: total de jogos e soma de horas da fila.
- Botão **"Qual jogo agora?"** (6.6).

### 6.2 Meus jogos
- Jogos com `posse = COMPRADO`. Chave "Incluir assinaturas" para mostrar também `ASSINATURA`, com selo do serviço.
- Selos: "No backlog", "Jogando", "Zerado", "Abandonado".
- Ação principal: **Adicionar ao backlog** (quando fora dele).
- Filtros: plataforma, categoria, "fora do backlog", "não zerados".
- Busca por título.

### 6.3 Quero comprar
- Seletor de ano (padrão: ano atual).
- Lista por data de lançamento, agrupada por mês; itens sem data exata no fim ("2026", "TBD").
- Cartão: capa, título, plataforma, data, selo "Adiado (n×)" ou "Lançado", nota (quando houver).
- Ações: Comprei · Desisti · Remover.
- Bloco "Comprados fora da lista neste ano" ao final, com os jogos de R3.
- Contador no topo: "5 de 17 comprados · 3 adiados".

### 6.4 Zerados
- Filtro por ano (padrão: ano atual) e opção "Todos os anos".
- Lista por mês, do mais recente ao mais antigo: título, plataforma, nota Metacritic, nota pessoal, comentário.
- Topo: "9 de 12 na meta de 2026" com barra de progresso.
- Filtro por plataforma.

### 6.5 Painel do ano
- Seletor de ano.
- Cards: zerados × meta · horas estimadas (soma do Main + Extra dos zerados) · abandonados · compras planejadas × fora da lista · % da lista de compras comprada · horas restantes no backlog.
- Gráficos: zerados por mês; zerados por plataforma; zerados por categoria.

### 6.6 Qual jogo agora? (modal a partir do Backlog)
Entradas:
- **Fonte:** "Só o backlog" (padrão) ou "Backlog + meus jogos". Nos dois casos ficam de fora `ZERADO` e `ABANDONADO`.
- **Tempo disponível:** horas (filtra `hltbMainExtra <= valor`; jogos sem tempo entram com aviso).
- **Plataforma** e **categoria** (opcionais).

Saída: até 5 sugestões.
- **Modo simples (padrão, sem IA):** ordena por nota desc; desempate pelo menor tempo.
- **Modo IA (botão):** envia os candidatos e os últimos 3 zerados para a IA, que escolhe e justifica em uma frase (ex.: alternar um RPG longo com algo curto).
- Se já houver jogos `JOGANDO`, mostrar aviso: "Você está jogando X".
- Ação em cada sugestão: "Começar a jogar".

### 6.7 Adicionar jogo
- Busca por título no IGDB (via `/api/search`), com filtro de plataforma.
- Resultado: capa, título, ano, plataformas.
- Ao escolher: selecionar plataforma e destino → Quero comprar · Meus jogos · Assinatura · Backlog.
- Ao salvar, já executar o Atualizar daquele jogo.
- Opção "Cadastrar sem IGDB" (título, plataforma e campos manuais).

### 6.8 Detalhe do jogo
- Todos os campos, editáveis. Campo editado à mão ganha um cadeado (entra em `camposManuais`); tocar no cadeado devolve ao modo automático.
- Histórico de datas de lançamento.
- Botões: **Atualizar** · **Por que adiou?** (só com `adiado = true`) · links externos (Metacritic, HowLongToBeat, Deku Deals / PS Store).
- Mudança de posse e de status de backlog.

### 6.9 Importar (Configurações)
Ver seção 9.

### 6.10 Design, transições e efeitos

**Direção visual:** interface com cara de menu de console moderno, não de app de produtividade.
- Tema escuro por padrão, com fundo em degradê suave que muda de tom conforme a aba.
- As capas são o elemento principal: cartões grandes, cantos arredondados, sombra colorida tirada da cor dominante da capa.
- Cor de destaque por plataforma (só cor, sem logotipos): Switch/Switch 2 vermelho, PS5 azul, PC verde, 3DS cinza-azulado.
- Tipografia com personalidade nos títulos (fonte display) e uma fonte legível para o resto.
- Números importantes (meta, horas, notas) em destaque, com contagem animada.

**Bibliotecas:**
- **Motion (Framer Motion)** para transições de tela, listas e gestos.
- **View Transitions API** do navegador como apoio, onde houver suporte.
- **canvas-confetti** (ou equivalente leve) para as comemorações.

**Transições e efeitos por momento:**
| Momento | Efeito |
|---|---|
| Troca de aba | Deslize lateral com leve fade; o ícone da aba ativa "salta" |
| Abrir um jogo | A capa do cartão cresce e vira o topo do Detalhe (transição de elemento compartilhado) |
| Detalhe do jogo | Capa com parallax ao rolar; fundo desfocado com as cores da capa |
| Listas | Itens entram em cascata (stagger); ao filtrar ou reordenar, os cartões se reposicionam animados |
| Arrastar no Backlog | Cartão "levanta" (escala + sombra) ao ser segurado |
| Gestos no cartão | Deslizar para a direita: "Começar a jogar"; para a esquerda: abre Zerei / Abandonei |
| **Zerar um jogo** | Tela de "conquista desbloqueada": selo animado, confete, nota pessoal com estrelas e a barra da meta avançando |
| Bater a meta anual | Comemoração maior (troféu animado + confete em tela cheia) |
| Botão Atualizar | Ícone girando; cartões com brilho (shimmer) enquanto carregam; números que mudaram piscam em destaque |
| Selo "Adiado" | Entra com um leve tremor; o histórico de datas aparece como linha do tempo animada |
| Painel do ano | Gráficos desenhados ao entrar na tela; números contam do zero |
| Qual jogo agora? | Cartões embaralham e viram um a um, estilo roleta, até revelar as sugestões |
| Toques em botões | Pressão visual (escala 0,96) e vibração curta no Android |

**Som (opcional, desligado por padrão):** cliques e sons curtos estilo menu de console, com chave nas Configurações.

**Regras de qualidade:**
- **D1** Animar só `transform` e `opacity`, para manter 60 fps no celular.
- **D2** Duração padrão de 200–350 ms; comemorações até ~1,5 s e sempre puláveis com um toque.
- **D3** Respeitar `prefers-reduced-motion`: com a opção ligada no sistema, trocar movimentos por fades simples e desligar confete e parallax.
- **D4** Vibração usa `navigator.vibrate`, que funciona no Android; no iPhone o efeito é apenas visual.
- **D5** Nenhuma animação bloqueia o uso: dá para tocar no próximo item durante uma transição.

---

## 7. Botão Atualizar

### 7.1 Onde
- No Detalhe do jogo: atualiza aquele jogo.
- Em cada lista (Backlog, Meus jogos, Comprar): **Atualizar tudo**, atualiza os jogos da lista em tela, respeitando os filtros.

### 7.2 O que busca
| Campo | Fonte |
|---|---|
| Data de lançamento (por plataforma) | IGDB |
| Capa, gêneros | IGDB |
| Nota | Metacritic (ver 8.2) |
| Main + Extra, Main | HowLongToBeat (ver 8.3) |

### 7.3 Regras
- **A1** Campos em `camposManuais` não são sobrescritos.
- **A2** Valor vazio vindo da fonte não apaga valor existente.
- **A3** "Atualizar tudo" processa em sequência, com ~1 s entre jogos, e mostra progresso ("7 de 31").
- **A4** Ao final, resumo do que mudou: "2 adiados · 3 notas novas · 1 tempo atualizado · 1 falha". Tocar abre a lista das mudanças.
- **A5** Falha numa fonte não impede as outras; o jogo fica marcado "Atualização parcial".
- **A6** Cada jogo mostra "Atualizado há X dias". Na lista de compras, sugerir atualizar se passou de 30 dias.

---

## 8. Fontes de dados e `/api`

### 8.1 IGDB
- API oficial e gratuita, autenticação por client credentials da Twitch.
- Token guardado em cache na função (validade ~60 dias).
- Usado para busca, capa, gêneros, plataformas e `release_dates` por plataforma.

### 8.2 Nota (Metacritic)
- O Metacritic **não tem API oficial**. Leitura da página do jogo pela função `/api`, extraindo a nota da crítica da plataforma.
- Frágil: se a página mudar, a leitura quebra. Em caso de falha, o campo fica como está e pode ser preenchido à mão.
- Alternativa estável (decisão pendente): OpenCritic API (oficial, via RapidAPI). A nota é diferente da do Metacritic.

### 8.3 HowLongToBeat
- **Sem API oficial.** Usar o endpoint de busca que o próprio site usa (o mesmo da biblioteca `howlongtobeatpy`), chamado pela função `/api`.
- Guardar o id do HLTB no primeiro acerto para não depender da busca por título depois.
- Em caso de falha, preenchimento manual.

### 8.4 IA (opcional)
- **Por que adiou?:** busca na web a notícia do adiamento e resume em 1–2 frases com o link da fonte. Resultado salvo no jogo para não chamar de novo.
- **Qual jogo agora? (modo IA):** recebe os candidatos já filtrados e os últimos zerados; devolve até 5 ids com uma justificativa cada.

### 8.5 Endpoints
| Método | Rota | Função |
|---|---|---|
| GET | `/api/search?q=&platform=` | Busca no IGDB |
| POST | `/api/refresh` | Body `{ gameId }`. Retorna os campos atualizados e o que mudou |
| POST | `/api/suggest` | Body `{ candidatos, ultimosZerados }`. Modo IA |
| POST | `/api/delay-reason` | Body `{ gameId }`. Resumo do adiamento |

O CRUD dos jogos usa o Supabase, como nos Financeiros.

---

## 9. Importação (uma vez)

### 9.1 Planilha atual
Entrada: cada aba exportada como CSV, ou o .xlsx inteiro.

| Origem | Destino |
|---|---|
| "Zerados AAAA" → Zerados | `backlog = ZERADO`, `dataFim` = mês da linha + ano da aba |
| "Zerados AAAA" → Na Fila para Zerar | `backlog = NA_FILA`; posse pela coluna "Comprado?" (abaixo) |
| "Compras AAAA" | `posse = QUERO_COMPRAR`, `anoListaCompra = AAAA`; coluna "Comprado?" (abaixo) |

Coluna "Comprado?":
| Valor | Resultado |
|---|---|
| Sim / SIM | `COMPRADO` (`planejado = true` nas abas de compras) |
| Plus | `ASSINATURA`, `PS_PLUS` |
| Game Pass | `ASSINATURA`, `GAME_PASS` |
| Não | Compras: `NAO_TENHO` (desisti). Fila: `QUERO_COMPRAR` |
| Adiado | `QUERO_COMPRAR` (a data vem do Atualizar) |
| vazio | `QUERO_COMPRAR` |

Regras de importação:
- **I1** Normalizar plataforma: "Switch 2", "Switch2", "Switch 2 " → `SWITCH_2`; "Switch " → `SWITCH`.
- **I2** Juntar duplicados de título + plataforma (ex.: FF VI aparece na fila de 2024, 2025 e 2026). Vale o status mais avançado: Zerado > Jogando > Na fila.
- **I3** Ligar cada título ao IGDB por busca. Acertos com baixa confiança ("DeathStranding", "Zelda Tears of the king") vão para uma tela de confirmação antes de salvar.
- **I4** Um jogo zerado e também na fila de outro ano com a mesma plataforma vira um só registro `ZERADO`. Plataformas diferentes são jogos diferentes.
- **I5** Ao final, rodar o Atualizar em todos os importados.

### 9.2 Lista de títulos
- Colar uma lista (um título por linha), escolher plataforma, posse e se entram no backlog.
- Passa pela mesma confirmação de I3.

---

## 10. Fora da v1
- Preços e promoções (só links para Deku Deals e PS Store).
- Aviso automático de saída do catálogo de assinaturas (na v1 a data é manual).
- Notificações push.
- Mais de um usuário.

---

## 11. Decisões pendentes
1. ~~**Banco**~~ **Decidido: Supabase**, com Vercel e PWA, como nos Financeiros.
2. **Fonte da nota:** Metacritic lido da página (8.2) ou OpenCritic API.
3. **Provedor de IA** para 8.4.
4. **Nome do app.**
5. **Categorias:** confirmar a lista da seção 4.1.
