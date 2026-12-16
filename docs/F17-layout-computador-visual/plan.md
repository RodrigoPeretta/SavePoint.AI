# Plan: F17 Layout para computador e novo visual

## Fase 1: identidade (logotipo, símbolos, botões, degradê)
- Passos:
  - Trocar `public/icon.svg` pelo `logo-simplificado.svg` desta pasta, copiar `logo-completo.svg` para `src/ui/assets/` e regerar os PNGs (`npm run pwa:icons`).
  - Criar `PlatformLogo`, `PlatformBadge` e `icons.tsx` com os desenhos de layout-visual/TD-01, e publicar `public/licenses/bootstrap-icons.txt`.
  - Trocar `PlatformDot` por `PlatformLogo`/`PlatformBadge` no Detalhe, nas Configurações, nos chips de filtro e nos resultados da busca; remover `PlatformDot`.
  - Acrescentar as variantes `success` e `danger` ao `Button` e aplicá-las (S22).
  - Ajustar em `theme.css` os tons de plataforma e de botão para o contraste de S23, e os degradês para chegarem à cor de fundo sem linha (S19).
  - Mostrar o logotipo completo na entrada (S12).
- Arquivos: `public/`, `src/ui/assets/logo-completo.svg`, `src/ui/{PlatformLogo,PlatformBadge,icons,Button,ChipGroup,Toggle}.tsx`, `src/ui/theme.css`, `src/pages/login/LoginPage.tsx`, `src/pages/settings/SettingsPage.tsx`, `src/pages/games/{GameView,ResultCard,SearchPanel,BacklogActions,GamePage,DeleteGameDialog}.tsx`, `pwa-assets.config.mjs` (comentário do ícone provisório).
- Reusa: `src/ui/Badge.tsx` (formato do selo), `src/ui/Button.tsx` (componente de referência), tokens existentes.
- Pronto quando: os testes do tester de selo, símbolo, botão, contraste, degradê, licença e logotipo da entrada passam; `npm run check:commit` e `npm run build` verdes.

## Fase 2: conta e navegação lateral
- Passos:
  - Acrescentar `readAccount` e `useAccount` a `src/data/auth.ts` (S9 a S11) e o `full_name` ao seed.
  - Criar `Avatar`, `Brand` e `SideNav`; exportar a leitura da origem em `BackLink.tsx`.
  - Criar `AppLayout` e reorganizar `router.tsx`: uma rota com sessão envolve as abas e as telas secundárias.
  - Esconder no computador a navegação inferior, o "+" e a engrenagem; acrescentar `Brand` ao cabeçalho das abas no celular e ícones às abas.
  - Acertar a lateral com o aviso de sem conexão e com janela baixa (S7, S8) e acrescentar "Pular para o conteúdo" (S27).
- Arquivos: `src/data/auth.ts`, `supabase/seed.sql`, `src/app/{AppLayout,TabsLayout,router,RequireSession}.tsx`, `src/ui/{Avatar,Brand,SideNav,BottomNav,BackLink,FloatingActionButton,OfflineBanner,PageShell}.tsx`.
- Reusa: `MAIN_TABS` e `tabForPath` (`BottomNav.tsx`), `BackState`, o esquema Zod da sessão guardada em `auth.ts`.
- Pronto quando: os testes de conta, navegação nos dois tamanhos, corte em 1024 px e sem conexão passam; os testes de sessão da F01 e da F02 continuam verdes.

## Fase 3: telas no computador
- Passos:
  - Dar ao `PageShell` a largura de S24 no computador.
  - Pôr resultados da busca, formulários, cartões e Minhas plataformas em colunas no computador; centralizar a entrada.
  - Acrescentar `desktopHint` ao `EmptyState` e os textos de S26 às quatro abas.
- Arquivos: `src/ui/{PageShell,EmptyState}.tsx`, `src/pages/{home,my-games,watching,completed,login,settings}/*.tsx`, `src/pages/games/{AddGamePage,SearchPanel,GameForm,GameEditForm}.tsx`.
- Reusa: componentes de formulário de `src/ui/`; nada novo.
- Pronto quando: os testes de listas vazias, largura, colunas e ausência de rolagem lateral passam nos dois tamanhos.

## Fase 4: Detalhe nos dois tamanhos
- Passos:
  - Criar `CoverBackdrop` e montá-lo no topo do Detalhe, só no celular, com a aba de origem (S20, S21).
  - Fazer a capa do cartão cair para a inicial quando a imagem falha.
  - Pôr o Detalhe em duas colunas no computador, com a ordem de Tab igual à visual (S24, S25).
- Arquivos: `src/ui/CoverBackdrop.tsx`, `src/pages/games/{GamePage,GameView}.tsx`, `src/ui/theme.css`.
- Reusa: degradês por aba de `theme.css`, a leitura da origem da fase 2.
- Pronto quando: os testes do topo do Detalhe (capa branca, preta, sem capa, falha), de colunas e todos os da F04 passam.

## Fase 5: teclado e fechamento
- Passos:
  - Percorrer por teclado os fluxos de S27 em 1280×800 e corrigir foco escondido, invisível ou fora de ordem.
  - Conferir todas as telas em 390×844, 1023, 1024 e 1280 px, com título e nome longos.
  - Registrar em `docs/conventions.md`: corte de 1024 px por CSS, `AppLayout`, `PlatformBadge`/`PlatformLogo`, `icons.tsx`, `desktopHint`, `useAccount` e os ajudantes de teste novos.
- Arquivos: os das fases anteriores que precisarem de ajuste, `docs/conventions.md`.
- Pronto quando: os testes de teclado passam e `npm run check` fica verde.

## Fase 6: ajustes da conferência humana (2026-12-15)
- Passos:
  - Refazer `PlatformBadge` com fundo cheio e só o nome; remover `PlatformLogo` e a forma curta; usar o selo em Minhas plataformas e o mesmo estilo nos chips de filtro (S14 a S16).
  - Trocar em `theme.css` as cores de plataforma pelas de layout-visual/TD-03 e remover as que sobrarem.
  - Servir a Jersey 10 e usá-la nos títulos das telas e no nome "SavePoint"; manter a Chakra Petch no nome do jogo do Detalhe (S30).
  - Tirar os símbolos de plataforma de `public/licenses/bootstrap-icons.txt` (S18) e atualizar `docs/conventions.md`.
- Arquivos: `package.json`, `src/main.tsx`, `src/ui/{PlatformBadge,PlatformLogo,ChipGroup,Toggle,PageShell,Brand}.tsx`, `src/ui/theme.css`, `src/pages/settings/SettingsPage.tsx`, `src/pages/games/{GamePage,GameView,ResultCard,SearchPanel}.tsx`, `public/licenses/bootstrap-icons.txt`, `docs/conventions.md`.
- Pronto quando: os testes de selo, chip, contraste e título passam e `npm run check` fica verde.
