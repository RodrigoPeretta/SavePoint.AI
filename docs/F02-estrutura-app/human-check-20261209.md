# Human check: F02 Estrutura do app

**Aprovado por Rodrigo Peretta em 2026-12-10.** Achados contestados R-ARCH-01 e R-CODE-02 aceitos como contestados (sem mudança).

**Status:** `verified` · **Branch:** `f02-estrutura-app` · **Contrato:** 28/28 automáticos passam, 5 manuais (eval-report-2026-12-10T02-10-00Z.md) · **Gate:** `npm run check` verde em 755e0de

## Como abrir

- App local: http://127.0.0.1:5174 (subido por `npm run env:start`; health `/api/health` → 200 `{"app":"ok","db":"ok"}`).
- Usuário de teste: `dev@savepoint.local` / `savepoint-dev`.
- Itens na nuvem: seguir `docs/F02-estrutura-app/cloud-check.md` (inclui `npx supabase db push --remote` da migração `20261209230000_account_preferences_platforms_sound.sql` antes de abrir a preview da Vercel, e o contorno da proteção das previews).

## O que só um humano pode julgar

| Item | O que fazer | Esperado |
|---|---|---|
| MAN-CLOUD-05 | Abrir `PREVIEW_URL` no Chrome do Android, logar, "Instalar app" | Ícone e nome "SavePoint" na tela inicial; abre em tela cheia |
| MAN-CLOUD-06 | Abrir `PREVIEW_URL` no Safari do iPhone, "Compartilhar" → "Adicionar à Tela de Início" | Ícone e nome "SavePoint" |
| MAN-CLOUD-07 | App instalado no celular, ligar o modo avião | Aparece "Sem conexão. O SavePoint precisa de internet para funcionar."; a sessão não cai |
| MAN-CLOUD-08 | `PREVIEW_URL` no computador, console aberto, percorrer as 4 abas e Configurações | Nenhum erro de CSP (service worker, manifesto, fonte, ícones) |
| MAN-LOOK-01 | Percorrer as 4 abas, Adicionar jogo e Configurações no celular | Tema escuro, degradê por aba, cores das plataformas e fonte dos títulos agradam |

## Desvios da spec

- O arquivo de configuração dos ícones é `pwa-assets.config.mjs`, não `.ts`: um `.ts` na raiz fica fora de todo tsconfig e a lint com tipos o rejeita; incluir no `tsconfig.node.json` seria mexer em config de gate.
- `@vite-pwa/assets-generator` instalado em ^1 (1.0.4), como pede estrutura-app/TD-02, embora a 2.0.0 exista.

## Lacunas de cobertura

- Nenhuma. A parte "jogos já cadastrados continuam nas listas" do requisito de plataforma removida fica para os contratos da F03 e da F07 (a F02 não tem jogos), como o contrato registra.

## Achados contestados (o humano decide)

- **R-ARCH-01** (MEDIUM): o reviewer pediu que `src/ui/PlatformDot.tsx` importe `PlatformKey` do domínio em vez de repetir as chaves. O fixer contestou: a regra `ui-imports-ui-and-lib` de `.dependency-cruiser.cjs` (linhas 32-37) proíbe `src/ui` → `src/domain`, então a mudança quebraria o gate. A frase do AGENTS.md (`app → pages → ui / data → domain`) pode ser lida como se `ui` pudesse importar `domain`. Se a intenção é permitir tipos do domínio em `ui`, o caminho é `/decide`; senão, nada a fazer.
- **R-CODE-02** (LOW): o reviewer apontou que uma renovação recusada pelo servidor depois da sessão mantida offline terminaria em `signed-out`. O fixer mostrou que termina em `expired` ("Sua sessão expirou", F01 S13) e fixou isso com o teste `src/data/auth.reconnect.test.tsx` (verde; vermelho sob mutação). Nenhum código de produção mudou.

## Dívida registrada

- Nenhuma (sem achados de dívida e sem comentários `shortcut:`).
- Observação: `npm audit` acusa 4 avisos moderados em `glob`/`minimatch` via `workbox-build` (dependência de dev do `vite-plugin-pwa`); não afetam `npm audit --omit=dev`.

## Regressão rápida

1. Entrar com o usuário de teste → abre em Backlog com a barra inferior (Backlog · Meus jogos · De olho · Zerados) e o "+".
2. Trocar de aba → o degradê do fundo muda; cada lista vazia mostra a orientação.
3. "+" → Adicionar jogo ("Chega na próxima versão.") e Voltar retorna à aba de origem.
4. Engrenagem → Configurações sem barra: Minhas plataformas (padrão Switch, Switch 2, PS5, PC, 3DS), Som desligado, Importar/Exportar "Em breve", Sair.
5. Desligar todas as plataformas menos uma → a última não desliga e aparece a mensagem.
6. DevTools → offline → a faixa de sem conexão aparece e a tela continua visível.
7. Sair → volta para a tela de entrada.
