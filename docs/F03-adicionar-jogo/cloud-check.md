# Roteiro de conferência na nuvem: F03 Adicionar jogo

Conferência da busca real no IGDB e da gravação de um jogo na preview da Vercel (spec S18, S19). Cobre os itens MAN-CLOUD-09 e MAN-CLOUD-10 do contrato e serve de apoio ao MAN-LOOK-02. Quem executa é o dono do projeto, durante a conferência humana.

Marcadores usados no roteiro:
- `<preview>`: a URL da preview da Vercel da branch `f03-adicionar-jogo` (aba **Deployments** do projeto, deployment da branch).
- `<bypass>`: o segredo de **Protection Bypass for Automation** do projeto na Vercel (Settings > Deployment Protection), só se as previews estiverem protegidas.

## 0. Antes de começar

1. **Migração nova:** a F03 cria as tabelas `games` e `account_categories` (`supabase/migrations/20261210140000_games_and_categories.sql`). Ela chega ao banco da nuvem pelo CI (`.github/workflows/migrations.yml`) no push que a contém; ninguém roda `supabase db push` à mão. Confira na aba **Actions** do GitHub que o workflow de migrações da branch terminou verde (ou, no Supabase, em **Table Editor**, que as duas tabelas existem).
2. **Credenciais do IGDB (Twitch):** se ainda não tiver um app Twitch, crie em https://dev.twitch.tv/console/apps (**Register Your Application**, categoria *Application Integration*, OAuth Redirect `http://localhost`) e copie o **Client ID** e um **Client Secret** novo.
3. **Variáveis na Vercel:** em **Settings > Environment Variables**, crie `TWITCH_CLIENT_ID` e `TWITCH_CLIENT_SECRET` marcando **Preview** e **Production**. Elas são só das funções `/api` (sem o prefixo `VITE_`, nunca vão para o app no navegador; architecture/TD-13).
4. **Redeploy:** as variáveis só valem para deploys novos. No deployment da branch `f03-adicionar-jogo`, **⋯ > Redeploy**.
5. **Local (opcional):** para buscar de verdade no ambiente local, acrescente as duas linhas ao `.env.local` (nunca ao `.env.example`) e reinicie com `npm run env:stop` e `npm run env:start`. Sem elas, a busca local responde "Busca indisponível agora." e o resto funciona.

## 1. Busca real e gravação (MAN-CLOUD-09)

1. Abra `<preview>` no computador ou no celular e entre com a sua conta Google. Se a preview estiver protegida, use o contorno da seção 1 de `docs/F02-estrutura-app/cloud-check.md`.
2. Abra o DevTools (F12) na aba **Console** (no computador).
3. Toque no **+** e digite `zelda` em **Buscar jogo**. Toque no chip **Switch**.
4. Confira:
   - aparece "Buscando…" e depois a lista;
   - os resultados mostram capa, título, ano (ou "Sem data") e as plataformas do catálogo (por exemplo, "Switch");
   - nenhum erro no Console (nem de CSP para `images.igdb.com`).
5. Toque num resultado. Confira que a plataforma vem **Switch**, o lançamento aparece formatado e a categoria vem sugerida.
6. Escolha **De olho** e toque em **Salvar**.
7. Confira: o app abre o detalhe do jogo (`/jogos/<id>`) com título, capa, plataforma, "De olho · lista de <ano>", "Fora do backlog", categoria e lançamento.
8. Repita a busca com o mesmo jogo e salve de novo na mesma plataforma: o aviso "Você já cadastrou <título> em Switch." aparece. Toque em **Abrir o existente**.

Se a busca mostrar "Busca indisponível agora. Tente de novo ou cadastre sem IGDB.", abra os logs da função na Vercel (deployment > **Logs**, filtro `/api/games-search`): a linha `igdb: ...` diz o motivo (credenciais ausentes, token recusado pelo Twitch, timeout ou resposta inesperada).

## 2. A função recusa sem sessão (MAN-CLOUD-10)

No terminal, com a URL da preview:

```sh
curl -i "<preview>/api/games-search?q=zelda"
```

Se a preview estiver protegida pela Vercel, acrescente o cabeçalho de bypass:

```sh
curl -i -H "x-vercel-protection-bypass: <bypass>" "<preview>/api/games-search?q=zelda"
```

Confira: `HTTP/2 401` e o corpo `{"reason":"unauthorized"}`. Uma página HTML de login da Vercel significa que o pedido não passou da proteção; refaça com o bypass.

## 3. Aparência no celular (MAN-LOOK-02)

No celular, percorra a busca com resultados, o formulário de um resultado com **Backlog** + **Assinatura** + **Outro**, o **Cadastrar sem IGDB** e o aviso de duplicado. Confira que a tela segue o tema (fontes, cores das plataformas, degradê), cabe na largura sem rolar para os lados e é confortável de usar com uma mão.

## 4. Depois

Os jogos de teste gravados ficam na sua conta da nuvem. Até a F04 (edição e exclusão), apague-os no Supabase em **Table Editor > games**, se quiser.
