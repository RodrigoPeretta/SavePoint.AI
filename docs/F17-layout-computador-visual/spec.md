# Spec: F17 Layout para computador e novo visual

Lane: full (tamanho: 17 critérios do PRD; dado pessoal e externo: nome e foto da conta Google)

_PRD: docs/PRD.md#f17. Decisões: layout-visual/TD-02 e TD-03, estrutura-app/TD-01 e TD-02, architecture/TD-03, TD-09 e TD-10, project-base/TD-01 e TD-09. Depende de: F04._

## 1. Visão geral

Dá às telas da F01 a F04 o visual aprovado em dois tamanhos: celular (navegação inferior e "+", como hoje) e computador (navegação lateral). Mexe só no front: `src/app`, `src/pages`, `src/ui`, a leitura da conta em `src/data/auth.ts`, os arquivos de `public/` e o seed local. Sem migração, sem função `/api` e com uma dependência nova, a fonte `@fontsource/jersey-10` (estrutura-app/TD-02, revisão).

## 2. Escopo

**Incluído:** navegação lateral; nome e foto da conta; logotipo do app nas duas versões e ícones da PWA; selo das plataformas; letra pixelada nos títulos; degradê sem corte; topo do Detalhe com a capa desfocada no celular; ícones nas abas; cor nos botões de ação; textos das listas vazias por tamanho; uso por teclado no computador.

**Excluído:**
- Cartões e listas com jogos (F07 a F10), busca e filtros dessas listas.
- Parallax e qualquer animação nova (F16).
- Estúdio do jogo, número de versão e a busca global que aparecem nas imagens de referência.
- Navegação inferior em Adicionar jogo, Detalhe e Configurações no celular: a imagem mostra, mas o PRD mantém as telas de hoje.

## 3. Requisitos

**Regras de negócio:** nenhuma nova e nenhuma alterada; `docs/rules.md` não muda. R4 a R6 (Minhas plataformas), R7 a R12 e R16 (Adicionar), R13 e R17 a R24 (Detalhe) continuam valendo com os mesmos testes.

**Outros requisitos**

Layout e navegação
- **S1** Com 1024 px ou mais de largura vale o layout de computador; com 1023 px ou menos, o de celular. A troca depende só da largura e acontece sem recarregar: o que está digitado na tela não se perde.
- **S2** No computador, toda tela com a conta logada (abas, Adicionar jogo, Detalhe, Configurações, incluindo os estados de carregando e de erro) mostra a navegação lateral, com nome acessível "Navegação lateral". De cima para baixo: logotipo simplificado com "SavePoint", conta, Adicionar jogo, Backlog, Meus jogos, De olho, Zerados e, no fim, Configurações. Painel não aparece. Navegação inferior, "+" e engrenagem do cabeçalho não aparecem.
- **S3** Na lateral, o item da tela aberta tem `aria-current="page"`. No Detalhe, a aba de origem fica marcada com `aria-current="true"` (sem origem, Backlog).
- **S4** Adicionar jogo e Configurações abertos pela lateral guardam a aba de origem: a aba atual ou, vindo de uma tela secundária, a origem dela. "Voltar" continua nas telas secundárias, nos dois tamanhos, e leva a essa aba.
- **S5** No celular, a navegação inferior, o "+" e a engrenagem aparecem nas quatro abas, como hoje; nas telas secundárias, não. A lateral não aparece. O cabeçalho das abas ganha uma linha com o logotipo simplificado e "SavePoint".
- **S6** Cada aba e Configurações têm ícone decorativo (fora da leitura de tela) ao lado do nome, na lateral; na navegação inferior, o ícone fica acima do nome. O nome acessível dos links não muda.
- **S7** A lateral fica parada enquanto o conteúdo rola. Se a janela for baixa demais para ela, a própria lateral rola e todos os itens continuam alcançáveis.
- **S8** O aviso de sem conexão aparece no topo nos dois tamanhos e não cobre nenhum item da lateral nem o título da tela.

Conta
- **S9** A lateral mostra o nome da conta: `full_name`, senão `name` da sessão, senão a parte do e-mail antes do "@". Nome que não cabe é cortado com reticências, e o nome completo fica no `title`.
- **S10** A foto é `avatar_url`, senão `picture`, da sessão, aceita só com `https:`, pedida sem enviar o endereço do app (`referrerpolicy="no-referrer"`). Sem foto, com link recusado ou quando a imagem não carrega, aparece a primeira letra do nome em maiúscula. A foto é decorativa: o nome já está ao lado.
- **S11** Sessão sem esses dados, ou com dados em formato inesperado, não quebra o app nem desloga.

Logotipo
- **S12** A entrada mostra o logotipo completo (cartão, cristal e nome em letra pixelada) como título da página, com nome acessível "SavePoint". A arte é a de `logo-completo.svg` desta pasta.
- **S13** O simplificado (`logo-simplificado.svg` desta pasta) aparece no cabeçalho das abas no celular, na lateral, no favicon e nos ícones da PWA (inclusive o mascarável e o da Apple, sobre o fundo do tema). O ícone provisório da F02 sai.

Plataformas
- **S14** O selo de plataforma tem fundo cheio na cor da plataforma e o nome completo em branco, sem símbolo e sem sigla, num retângulo de cantos levemente arredondados (os chips de filtro são em pílula). As dez plataformas têm cores diferentes entre si, as de layout-visual/TD-03.
- **S15** O nome está sempre escrito, e o leitor de tela o anuncia uma vez só. O selo tem uma forma só: não há versão curta.
- **S16** Onde aparece: no Detalhe; nos resultados da busca, um por plataforma na ordem do catálogo, quebrando linha quando não cabem; em Minhas plataformas, no lugar do nome ao lado da chave; nos chips de filtro, que têm o mesmo fundo e texto. O chip escolhido, "Todas" incluído, é marcado por um contorno claro além do estado para o leitor de tela. Nos campos de seleção nativos fica só o nome.
- **S17** Plataforma guardada num jogo que não está no catálogo aparece só com o texto, sem selo e sem erro.
- **S18** Os ícones de interface do Bootstrap Icons têm o aviso de copyright e a licença MIT publicados com o app em `/licenses/bootstrap-icons.txt`. O arquivo não cita mais símbolos de plataforma. As licenças OFL das duas fontes ficam em `/licenses/jersey-10.txt` e `/licenses/chakra-petch.txt`.

Visual
- **S19** O degradê tem um tom por aba e chega exatamente à cor de fundo, sem linha visível, nos dois tamanhos e com a página rolada. Adicionar jogo, Configurações e o Detalhe no computador usam o neutro.
- **S20** No celular, o topo do Detalhe tem como fundo a capa ampliada e desfocada, que se dissolve no fundo da tela. "Voltar", título e os textos sobre ela têm contraste de pelo menos 4,5:1 com capa toda branca e com capa toda preta. A imagem de fundo é decorativa.
- **S21** Sem capa, enquanto ela carrega ou se ela falhar, o topo mostra o degradê da aba de origem (sem origem, Backlog). No estado "Jogo não encontrado" também. Na capa do cartão, falha de carregamento mostra a inicial do título, como no jogo sem capa.
- **S22** Zerei aparece em verde; Abandonei, Sair, Excluir jogo e a confirmação de excluir, em vermelho. Textos, posições lógicas e regras de quando cada botão aparece não mudam.
- **S23** Contraste mínimo de 4,5:1 nos textos de selos, chips e botões.
- **S30** Os títulos das telas (Backlog, Meus jogos, De olho, Zerados, Adicionar jogo e Configurações) e o nome "SavePoint" do cabeçalho e da lateral usam a Jersey 10, servida pelo app, no peso normal da fonte e em tamanho equivalente ao de hoje. No Detalhe, o título da tela é o nome do jogo e continua em Chakra Petch, como os títulos de cartões, diálogos e listas vazias. Enquanto a fonte carrega, o texto aparece na fonte do sistema.

Telas no computador
- **S24** O conteúdo usa a largura ao lado da lateral (até um máximo confortável em telas muito largas). Em 1280×800: resultados da busca e Minhas plataformas em duas ou mais colunas; Detalhe em duas colunas, com o jogo, as ações e o status à esquerda e zeradas, histórico e links à direita. A entrada é centralizada.
- **S25** A ordem de leitura e de Tab segue a ordem visual nos dois tamanhos.
- **S26** Orientação das listas vazias no computador:
  - Backlog: "Clique em Adicionar jogo e escolha Backlog para colocar um jogo na fila."
  - Meus jogos: "Clique em Adicionar jogo e escolha Meus jogos ou Assinatura para registrar um jogo que você tem."
  - De olho: "Clique em Adicionar jogo e escolha De olho para acompanhar um lançamento."
  - Zerados: "Quando você zerar um jogo, ele aparece aqui. Comece por Adicionar jogo."

  No celular, os textos de hoje não mudam. Só o texto do tamanho atual é visível e lido.
- **S27** Teclado no computador: toda ação é alcançável por Tab (ou pelas setas nos grupos de opção), o foco é sempre visível e nunca fica escondido sob a lateral ou o aviso de sem conexão. O primeiro Tab nas telas com a lateral mostra "Pular para o conteúdo", que leva o foco ao conteúdo; ele não existe no celular.
- **S28** Toda tela nos dois tamanhos (390×844 e 1280×800): sem rolagem lateral, sem conteúdo cortado, sem erro no console.
- **S29** Cores, fontes e espaços só por tokens; textos em pt-BR; nenhum comportamento da F01 à F04 muda além do que está nesta spec.

## 4. Desenho

**Componentes** (nomes que os testes importam)

| Arquivo | O que faz |
|---|---|
| `src/app/AppLayout.tsx` (`AppLayout`) | Rota de layout com sessão: "Pular para o conteúdo", `SideNav` e a área de conteúdo. Envolve as abas, `/adicionar`, `/jogos/:id` e `/configuracoes`, e continua montada ao trocar de tela |
| `src/app/TabsLayout.tsx` | Continua com `data-tab`, cabeçalho, "+" e navegação inferior; dentro de `AppLayout` |
| `src/ui/SideNav.tsx` (`SideNav`) | Recebe `account: { name: string; photoUrl: string \| null }`. Calcula a tela atual e a origem pela rota |
| `src/ui/Avatar.tsx` (`Avatar`) | `name`, `photoUrl`; foto ou inicial |
| `src/ui/Brand.tsx` (`Brand`) | Logotipo simplificado com "SavePoint" |
| `src/ui/PlatformBadge.tsx` (`PlatformBadge`) | `platform`, `name`; selo de fundo cheio com o nome (S14). Substitui `PlatformDot` e `PlatformLogo`, que saem |
| `src/ui/icons.tsx` | Ícones de interface (abas, Configurações, Adicionar) do Bootstrap Icons |
| `src/ui/CoverBackdrop.tsx` (`CoverBackdrop`) | `coverUrl: string \| null`, `tab`; fundo do topo do Detalhe (S20, S21) |
| `src/ui/PageShell.tsx` | Título em letra pixelada; prop para manter a fonte display, usada pelo Detalhe (S30) |
| `src/ui/Button.tsx` | Variantes novas `success` e `danger` |
| `src/ui/EmptyState.tsx` | Nova prop `desktopHint` |
| `src/ui/BackLink.tsx` | Exporta a leitura da aba de origem, usada por `SideNav` e pelo Detalhe |
| `src/data/auth.ts` (`readAccount(user: unknown)`, `useAccount()`) | `{ name, photoUrl }` a partir da sessão, validado com Zod (S9 a S11) |

- `src/ui` não importa `domain`: chaves e nomes de plataforma chegam por prop, como hoje.
- O lint recusa cor crua em `.tsx`: o logotipo fica em arquivo `.svg` e é usado como imagem. O completo em `src/ui/assets/`; o simplificado em `public/icon.svg`, o mesmo arquivo do favicon e de `npm run pwa:icons`.
- A troca de layout é feita por CSS (variante de 1024 px do Tailwind), sem ler a largura em JavaScript. O que não vale no tamanho atual sai também da leitura de tela (`display: none`).

**Dados:** nenhuma tabela ou migração. `supabase/seed.sql` passa a dar `full_name` "Dev SavePoint" ao usuário de teste, sem foto.

**Decisões aplicadas**
- layout-visual/TD-03: selo de fundo cheio com o nome, uma cor por plataforma; ícones de interface do Bootstrap Icons, copiados.
- estrutura-app/TD-02 (revisão de 2026-12-15): Jersey 10 nos títulos das telas.
- layout-visual/TD-02: `user_metadata` só para exibição, nunca para permissão.
- estrutura-app/TD-02: já previa trocar o SVG provisório e regerar os PNGs.
- architecture/TD-09: a capa continua sendo um link; nada é copiado para desfocar.

## 5. Estratégia de testes

- **Unit:** `readAccount`; `Avatar` (foto, falha, inicial); `PlatformBadge` para as dez plataformas; `SideNav` (ordem, item atual, origem); `CoverBackdrop` (sem capa, falha); `EmptyState`; `Button`.
- **E2E:** layout, navegação, contraste, degradê, teclado e fluxos, em 390×844 e 1280×800.
- **Testes existentes:** os e2e rodam hoje em 1280×720, que passa a ser layout de computador. O tester fixa em 390×844 os que provam a navegação inferior, o "+" e os textos do celular (`navigation`, `empty-states`, `theme`, `home`), sem mudar o que provam. Também adapta os que mudam de aparência por esta spec: marcador de cor em `theme.spec.ts` (vira o fundo do selo), plataformas do resultado em texto com " · " (viram selos) e o título da entrada. Testes com número de regra não mudam.
- **Cobertura da F01 à F04 no computador:** os e2e de Adicionar jogo, Detalhe, Configurações, login e sem conexão continuam em largura de computador.
- **Fixtures:** capas sólidas em `tests/fixtures/covers/`; conta com nome e foto criada pelos ajudantes de `tests/support/`, com `user_metadata` opcional.
- **Só avaliador ou dono:** fidelidade ao logotipo, leitura em 16 px, aparência geral e a conta Google real na nuvem.

## 6. Premissas e escolhas locais

- Corte em 1024 px: escolha do dono na entrevista.
- O cristal é o da imagem do dono e o nome usa letra pixelada: escolha do dono. O redesenho em SVG foi comparado por ele com o original.
- Selos sem logotipo, uma cor por plataforma e letra pixelada nos títulos: escolhas do dono na conferência humana de 2026-12-15, que substituem a primeira versão (símbolo e sigla).
- "Excluir jogo" fica no fim da coluna direita no computador: aprovado pelo dono em 2026-12-15 (S24).
- Nome completo da conta, não só o primeiro: a conta Google não garante a separação.
- Clicar em "Adicionar jogo" já estando nessa tela não apaga o que foi digitado.
- O ícone de um app já instalado pode demorar a mudar, ou exigir reinstalar: isso depende do sistema.

## As built

- Selos de plataforma refeitos depois da conferência humana (H-01): a primeira versão tinha símbolo, sigla e cinco plataformas em cinza. Ficou o fundo cheio com o nome, uma cor por plataforma (`src/ui/platform-fill.ts`, layout-visual/TD-03), e `PlatformLogo.tsx` foi removido.
- Letra pixelada nos títulos e em "SavePoint" (H-02): dependência nova `@fontsource/jersey-10` (OFL 1.1, estrutura-app/TD-02). `PageShell` recebe `titleFont`; o Detalhe usa `display` também enquanto carrega, para a fonte não trocar quando o jogo chega.
- Chip escolhido: borda clara de 2 px; o foco é um contorno por fora dela, e os dois aparecem juntos (S16).
- "Excluir jogo" fica no fim da coluna direita no computador, e não à esquerda como previa a S24; aprovado pelo dono.
- "Voltar" fica acima do título nas telas secundárias, nos dois tamanhos.
- Em janela baixa, só os itens da lateral rolam; Configurações fica fixa embaixo.
- Capa do topo do Detalhe no celular com 36% de opacidade sobre o fundo, e "Voltar" na cor do texto: 4,5:1 ou mais mesmo com capa branca (S20).
- Interruptor que está gravando usa `aria-disabled` e ignora cliques, em vez de `disabled`, para não perder o foco do teclado.
- O gate não confere o formato do selo, as licenças das fontes nem a fonte de reserva (TD-F17-04, accepted).
- Dívida: TD-F17-01 agendada para a F07; TD-F17-02 a TD-F17-04 accepted.
- Nenhum `Ruling:` virou TD: são escolhas locais e fáceis de trocar. Nenhum ADR novo.
