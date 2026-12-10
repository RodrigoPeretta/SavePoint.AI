# Plan: F02 Estrutura do app

Ordem: dados e regras primeiro (base de Configurações e da F03), depois a casca, o tema, Configurações, sem internet e por fim a PWA, que só se confere no build. Cada fase termina com um commit, `npm run check:commit` verde e os testes do que ela construiu passando.

## Fase 1: domínio de plataformas e migração
- Passos:
  1. Criar o catálogo ordenado e o tipo `PlatformKey` em `src/domain/platforms/catalog.ts` (S12).
  2. Criar `DEFAULT_MY_PLATFORMS`, `resolveMyPlatforms`, `togglePlatform` (Result com `'last-platform'`) e `platformsForNewGame` em `src/domain/platforms/my-platforms.ts` (R4, R5, R6), puras e imutáveis.
  3. Migração nova `account_preferences_platforms_sound`: colunas `my_platforms text[]` (nula) e `sound_enabled boolean not null default false`, constraint de lista não vazia (R6).
  4. `npm run env:reset` e `npm run db:types`.
- Arquivos: `src/domain/platforms/catalog.ts`, `src/domain/platforms/my-platforms.ts`, `supabase/migrations/<ts>_account_preferences_platforms_sound.sql`, `src/data/database.types.ts`.
- Reusa: `src/domain/.gitkeep` sai (primeira regra de domínio); tipo `Result` da guideline; formato de migração de `supabase/migrations/20261209200100_account_preferences.sql` (nunca editar essa, criar outra).
- Pronto quando: testes R4–R6 de domínio e de integração da constraint passam; o teste estrutural de tabelas continua verde.

## Fase 2: dados de preferências
- Passos:
  1. `src/data/preferences.ts`: `usePreferences` (linha da conta ou o padrão, validada com Zod), `useMyPlatforms`, `useSetMyPlatforms` e `useSetSound` (upsert em `user_id`, invalidação). Erros do Supabase viram exceção na `queryFn`/`mutationFn`.
- Arquivos: `src/data/preferences.ts` (+ teste).
- Reusa: `src/data/supabase.ts`, padrão de hook de `src/data/health.ts`.
- Pronto quando: testes unitários do hook com Supabase simulado passam; tipos verdes.

## Fase 3: casca de navegação e rotas sob demanda
- Passos:
  1. Componentes `BottomNav`, `FloatingActionButton`, `EmptyState` em `src/ui/`; `PageShell` ganha `headerAction`.
  2. Rota de layout `src/app/TabsLayout.tsx` (cabeçalho com engrenagem "Configurações", `Outlet`, barra inferior, "+", `data-tab` por rota).
  3. Páginas `MyGamesPage`, `WatchingPage`, `CompletedPage`, `AddGamePage`; `HomePage` vira o Backlog com `EmptyState` (S10).
  4. `router.tsx`: rotas de S1–S5 com `lazy` e "Carregando…" no carregamento; guarda da F01 em todas.
  5. Ajustar os e2e/unit da F01 que dependiam da tela provisória, só onde o texto ou papel mudou.
- Arquivos: `src/ui/BottomNav.tsx`, `src/ui/FloatingActionButton.tsx`, `src/ui/EmptyState.tsx`, `src/ui/PageShell.tsx`, `src/app/TabsLayout.tsx`, `src/app/router.tsx`, `src/pages/{home,my-games,watching,completed,add-game}/*Page.tsx`.
- Reusa: `src/ui/Button.tsx` (referência de componente), `src/ui/TextLink.tsx`, `src/pages/home/HomePage.tsx` (referência de página), `RequireSession`.
- Pronto quando: e2e de navegação e telas vazias passam; `npm run build` sem aviso de chunk > 500 kB.

## Fase 4: tema
- Passos:
  1. Instalar `@fontsource/chakra-petch`; importar os pesos usados; `--font-display` com Chakra Petch.
  2. Degradês por aba e neutro em `theme.css` (remover `biblioteca`), aplicados pelo `data-tab` da casca (S7).
  3. Tokens de cor das plataformas restantes e `platform-other`; componente `PlatformDot` (S8).
- Arquivos: `package.json`, `src/main.tsx` ou `src/ui/theme.css`, `src/ui/PlatformDot.tsx`, `src/app/TabsLayout.tsx`.
- Reusa: tokens existentes de `theme.css`.
- Pronto quando: e2e de degradê por aba e de fonte dos títulos passam; lint de cor crua verde.

## Fase 5: Configurações
- Passos:
  1. Componente `Toggle` (`role="switch"`; Radix Switch envolvido se usado).
  2. `SettingsPage`: cartões de S11 na ordem; Minhas plataformas com `PlatformDot` e interruptores (S12–S13), recusa do R6 com a mensagem, erro de gravação com volta ao estado anterior (S15); Som (S14); Dados com Importar/Exportar desabilitados e "Em breve"; Conta e Ambiente da F01.
- Arquivos: `src/ui/Toggle.tsx`, `src/pages/settings/SettingsPage.tsx` (+ testes).
- Reusa: `Card`, `Message`, `Button`, `src/data/preferences.ts`, domínio de plataformas.
- Pronto quando: unit da página e e2e de Configurações (padrão, desligar, ligar, última, Som, falha) passam.

## Fase 6: sem internet e sessão
- Passos:
  1. `src/lib/use-online.ts` e `src/ui/OfflineBanner.tsx`; montar o banner em `App.tsx` (S16).
  2. `src/data/auth.ts`: falha de renovação por rede não vira `expired`/`signed-out`; renova ao voltar a conexão (S17). Conferir o comportamento do supabase-js na falha de rede (erro "retryable") antes de mudar.
- Arquivos: `src/lib/use-online.ts`, `src/ui/OfflineBanner.tsx`, `src/app/App.tsx`, `src/data/auth.ts`.
- Reusa: padrão `useSyncExternalStore` de `src/data/auth.ts`.
- Pronto quando: e2e de faixa sem internet e E2E-OFFLINE-01 passam; e2e de sessão da F01 (expirada, sair) continuam verdes.

## Fase 7: PWA
- Passos:
  1. Instalar `vite-plugin-pwa` e `@vite-pwa/assets-generator`; SVG provisório do ícone; `pwa-assets.config.ts` e script `pwa:icons`; gerar e versionar os PNGs (S20).
  2. `VitePWA` em `vite.config.ts`: manifesto (S18), `generateSW` com só a casca, fallback de navegação sem `/api/`, nenhum cache de `/api` ou Supabase, `autoUpdate`, registro por arquivo externo, `useCredentials: true` (S19).
  3. `index.html`: `apple-touch-icon`, `theme-color`, metas iOS.
  4. Conferir o `dist/` (manifesto, `sw.js`, sem script inline) e abrir com `npx vite preview`: SW ativo, abrir sem conexão mostra casca + faixa e mantém a sessão.
  5. Revisar a CSP do `vercel.json` (`worker-src`, `manifest-src`, `font-src`); mudar só se necessário.
  6. Escrever `docs/F02-estrutura-app/cloud-check.md` (S23), com o aviso da proteção de previews da Vercel e os contornos.
- Arquivos: `package.json`, `vite.config.ts`, `pwa-assets.config.ts`, `public/*`, `index.html`, `vercel.json` (se preciso), `docs/F02-estrutura-app/cloud-check.md`.
- Reusa: CSP atual do `vercel.json`; roteiro `docs/F01-login-acesso/cloud-setup.md` como modelo de formato.
- Pronto quando: `npm run check` completo verde; itens CLI-PWA e E2E-PWA-01 conferidos no build; knip sem exports ou dependências sobrando.
