# Roteiro de conferência na nuvem: F02 Estrutura do app

Conferência da PWA na preview da Vercel (spec S21, S22, S23): console sem erro de CSP, instalação no Android e no iPhone, ícone, nome, abertura em tela cheia e a faixa de sem internet. Cobre os itens MAN-CLOUD-05 a MAN-CLOUD-08 do contrato. Quem executa é o dono do projeto, durante a conferência humana.

Marcadores usados no roteiro:
- `<preview>`: a URL da preview da Vercel da branch `f02-estrutura-app` (aba **Deployments** do projeto, deployment da branch).
- `<ref>`: o id do projeto Supabase da nuvem.

## 0. Antes de começar

1. **Migração nova:** a F02 acrescenta `my_platforms` e `sound_enabled` em `account_preferences`. Aplique na nuvem, na raiz do repositório, com a branch da F02:

   ```sh
   npx supabase db push --remote
   ```

   Sem `--remote`, o push vai para o banco local. Sem essa migração, Configurações mostra "Não foi possível ler suas preferências.".
2. **Redirect da preview:** em **Authentication > URL Configuration** do Supabase, a lista de Redirect URLs precisa aceitar a URL da preview (o padrão `https://*-<slug>.vercel.app/**` da F01 já cobre).
3. **Variáveis `VITE_*`:** as mesmas da F01. Se foram criadas ou mudadas depois do último deploy da branch, faça **Redeploy** desse deployment (elas entram no build).

## 1. Proteção das previews da Vercel (leia antes de instalar)

As previews da Vercel costumam ficar atrás da **Vercel Authentication** (Settings > Deployment Protection). Sem a sessão da Vercel no navegador, o manifesto, os ícones e o service worker podem voltar 401 ou a página de login da Vercel, e o celular não oferece instalar o app ou instala sem ícone.

O que já está feito no app e como contornar:
- O manifesto é pedido **com credenciais** (`<link rel="manifest" crossorigin="use-credentials">`), então ele passa quando o navegador tem o cookie da Vercel.
- **No celular**, entre na Vercel (https://vercel.com/login) **no mesmo navegador** que vai abrir a preview (Chrome no Android, Safari no iPhone) antes de abrir `<preview>`. Ou gere um link de compartilhamento: no deployment, **Share** (ou **Protection Bypass for Automation / Shareable Link**) e abra a preview por esse link, que grava o cookie de acesso.
- **Em último caso**, desligue a proteção só da preview em **Settings > Deployment Protection** durante a conferência e **religue logo depois**.

## 2. Console e service worker no computador (MAN-CLOUD-08)

1. Abra `<preview>` num navegador de computador (Chrome ou Edge), entre com a sua conta Google e abra o DevTools (F12) na aba **Console**.
2. Navegue por Backlog, Meus jogos, De olho, Zerados e Configurações (engrenagem no cabeçalho).
3. Confira: nenhum erro com "Content Security Policy" (nem do service worker, nem do manifesto, nem da fonte, nem dos ícones).
4. Em **Application > Service workers**: `sw.js` aparece **activated and is running** para a origem da preview.
5. Em **Application > Manifest**: nome "SavePoint", ícones 192, 512 e o maskable, sem avisos de erro.
6. Em **Network**, filtrando por *Font*: os arquivos `chakra-petch-*.woff2` vêm da própria origem da preview.

Se aparecer erro de CSP, anote a diretiva e o recurso: a CSP fica em `vercel.json` (dívida TD-F00-02).

## 3. Instalar no Android (MAN-CLOUD-05)

1. No Chrome do Android, com o contorno da seção 1 se a preview estiver protegida, abra `<preview>` e entre com a sua conta Google.
2. Menu ⋮ > **Instalar app** (ou **Adicionar à tela inicial** > **Instalar**).
3. Confira na tela inicial: o ícone é o cristal do SavePoint sobre fundo escuro, com o nome **SavePoint**.
4. Abra pelo ícone: o app abre em tela cheia (sem a barra de endereço do Chrome), na aba **Backlog**, sem pedir login.

## 4. Instalar no iPhone (MAN-CLOUD-06)

1. No Safari do iPhone, com o contorno da seção 1 se preciso, abra `<preview>` e entre com a sua conta Google.
2. **Compartilhar** > **Adicionar à Tela de Início** > **Adicionar**.
3. Confira: o ícone é o do SavePoint, com o nome **SavePoint**.
4. Abra pelo ícone: tela cheia (sem a barra do Safari), na aba **Backlog**.

Observação: no iPhone, o app instalado tem armazenamento separado do Safari; se ele abrir na tela de entrada, entre de novo uma vez dentro do app instalado.

## 5. Sem internet no celular (MAN-CLOUD-07)

1. Com o app instalado aberto (Android ou iPhone), ligue o **modo avião**.
2. Confira: aparece no topo a faixa "Sem conexão. O SavePoint precisa de internet para funcionar.", e a tela continua visível.
3. Feche e abra o app pelo ícone ainda em modo avião: a casca (título da aba e barra inferior) aparece com a faixa, sem levar à tela de entrada.
4. Desligue o modo avião: a faixa some, sem pedir login.

## 6. Depois da conferência

- Se desligou a proteção da preview na seção 1, **religue** em **Settings > Deployment Protection**.
- Anote no resultado da conferência humana qualquer item que falhou, com o print do console ou da tela.
