---
features: [F17]
status: decided
date: 2026-12-15
scope: "Layout para computador e novo visual (F17): conjunto de ícones das plataformas e sua licença; origem do nome e da foto da conta Google"
supersedes: ["layout-visual/TD-01"]
---

# Technical decisions: Layout para computador e novo visual

## TD-01: Conjunto de ícones das plataformas
<!-- status: superseded-by: layout-visual/TD-03 -->

**Layer:** frontend
**Driver:** PRD F17 (logotipo de uma cor só para toda plataforma do catálogo, vindo de um conjunto com licença conferida; sigla quando não há ícone); estrutura-app/TD-01 (catálogo fixo de 10 plataformas).
**Context:** O PRD deixou a escolha para a pesquisa. Os conjuntos foram baixados e conferidos em 2026-12-15. Nenhum deles tem ícone do 3DS, que usa a sigla em qualquer opção.

**Options:**
- **A. Bootstrap Icons 1.13 (MIT), só os desenhos usados copiados para um componente de `src/ui`, com o aviso de copyright**: Switch, PlayStation, Xbox, monitor (PC), Steam (Steam Deck) e telefone. Pros: um conjunto e uma licença só; desenhos cheios, legíveis em 16 px e iguais aos da referência visual; nenhuma dependência nova; tem também ícones de interface no mesmo traço. Cons: o Steam Deck usa o símbolo da Steam, não o do aparelho; atualizar um desenho é copiar de novo.
- **B. Material Design Icons 7.4 (`@mdi/js`, Apache 2.0)**: cobre as mesmas plataformas. Pros: importação por nome, só o usado entra no pacote. Cons: última versão publicada em dezembro de 2023; uma dependência a mais para seis desenhos; a licença ressalva que alguns ícones têm licença própria.
- **C. Simple Icons 16 (CC0)**: Pros: tem o símbolo próprio do Steam Deck. Cons: não tem Switch, Xbox, PC nem celular; o próprio projeto avisa que a CC0 não vale para todos os ícones.
- **D. Tabler Icons 3 (MIT)**: Pros: conjunto grande e ativo. Cons: não tem o logotipo do PlayStation, só os símbolos dos botões; o traço fino perde leitura em 16 px.
- **E. Bootstrap Icons (opção A) + símbolo do Steam Deck do Simple Icons**: Pros: os da opção A, e o Steam Deck aparece com o símbolo do aparelho, como na referência visual. Cons: duas fontes para registrar; o Simple Icons não declara licença para esse ícone, só aponta para as regras de marca da Valve.

**Recommendation:** A, porque cobre nove das dez plataformas com uma licença só, sem dependência nova e com o desenho da referência aprovada.
**Decision:** E. Bootstrap Icons, com o símbolo do Steam Deck do Simple Icons; só os desenhos usados, copiados para um componente de `src/ui` (decidido pelo usuário em 2026-12-15)
**Libraries:** nenhuma dependência nova; origem dos desenhos: bootstrap-icons 1.13 (MIT) e simple-icons 16.41 (`steamdeck`)
**Trade-offs accepted:** o 3DS aparece com a sigla. A licença cobre o desenho, não a marca: os logotipos continuam marcas de seus donos e servem aqui só para identificar a plataforma, num app pessoal.
**License check (2026-12-15):**
- Bootstrap Icons: MIT, "Copyright (c) 2019-2024 The Bootstrap Authors". O aviso de copyright e o texto da licença ficam junto dos desenhos.
- Símbolo do Steam Deck: o Simple Icons é publicado em CC0, mas avisa que isso não vale para todos os ícones, e este não tem licença declarada; a origem são as [regras de marca da Valve](https://partner.steamgames.com/doc/marketing/branding). Elas pedem que a marca não sugira vínculo com a Valve nem seja elemento de destaque. O uso previsto (identificar a plataforma, em tamanho pequeno) respeita os dois pontos. O guia específico do Steam Deck, em PDF, não foi lido.
- Se o app for distribuído ou um dono de marca reclamar: trocar o símbolo pela sigla, que já existe no mesmo formato.
**Reversibility:** easy, os desenhos ficam num componente só.
**ADR candidate:** no, não é estrutural.

## TD-02: Origem do nome e da foto da conta Google

**Layer:** frontend
**Driver:** PRD F17 (nome e foto da conta Google na navegação lateral; sem foto, ou se ela não carregar, a inicial do nome).
**Context:** Depende de architecture/TD-10 (Supabase Auth com Google). O Supabase Auth já recebe nome e foto no login e os guarda em `user_metadata` (`full_name`, `avatar_url`), que vem na sessão. Conferido no código do Supabase Auth (`internal/api/external.go`): esses dados são regravados a cada login com Google. A CSP do `vercel.json` já permite imagem `https:`.

**Options:**
- **A. Ler da sessão (`user_metadata`), validado em `src/data/auth.ts`, e mostrar a foto direto do link do Google**: Pros: nada novo a buscar ou guardar; funciona com a sessão mantida sem conexão; conta já existente não precisa de migração. Cons: nome ou foto trocados no Google só aparecem no próximo login.
- **B. Copiar nome e foto para uma tabela da conta**: Pros: o usuário poderia editar o nome. Cons: migração, RLS e sincronização para um dado que a sessão já traz; editar o nome não está no PRD.
- **C. Buscar na API do Google a cada abertura**: Pros: sempre em dia. Cons: exige guardar o token do Google e uma chamada externa a mais.

**Recommendation:** A, porque a sessão já traz os dois dados e o PRD só pede mostrá-los.
**Decision:** A. Ler da sessão (`user_metadata`), sem guardar cópia (decidido pelo usuário em 2026-12-15)
**Trade-offs accepted:** dado desatualizado até o próximo login. A foto é pedida ao Google pelo navegador, sem enviar o endereço do app (`referrerPolicy="no-referrer"`; há relatos de recusa 403 com ele). `user_metadata` é editável pela própria conta: serve só para exibição, nunca para permissão, e só link `https:` é aceito. O usuário de teste local não tem esses dados: o seed e os testes precisam fornecê-los.
**Reversibility:** easy, a leitura fica num lugar só.
**ADR candidate:** no, detalha ADR-0005 sem escolha estrutural.

## TD-03: Selo de plataforma com o nome, sem logotipo

**Layer:** frontend
**Driver:** conferência humana da F17 (2026-12-15): cinco das dez plataformas ficaram cinza, e Switch/Switch 2 e PS5/PS4 repetem o mesmo símbolo. Substitui TD-01.
**Context:** os conjuntos livres têm um símbolo por família, não por aparelho. As imagens de referência usam selo de fundo cheio com o nome em branco.

**Options:**
- **A. Fundo cheio e só o nome, uma cor própria para cada plataforma**: Pros: nada se repete; igual às referências; dispensa siglas e marcas de terceiros. Cons: ocupa mais largura em jogo com muitas plataformas; dez cores para manter com contraste.
- **B. Fundo cheio, símbolo e nome**: Pros: mantém os logotipos. Cons: o símbolo continua repetido na mesma família.

**Recommendation:** A, porque resolve os dois problemas apontados e segue as referências.
**Decision:** A. Fundo cheio e só o nome (decidido pelo usuário em 2026-12-15, com as duas opções renderizadas lado a lado)
**Cores** (texto branco, contraste de 4,9:1 ou mais): Switch `#d9222e`, Switch 2 `#a3123f`, PS5 `#1f62d8`, PS4 `#1c3f94`, Xbox Series `#107c10`, Xbox One `#4c6b12`, PC `#0b7a68`, Steam Deck `#6b3fd0`, 3DS `#4d6584`, Celular `#a35200`.
**Libraries:** nenhuma. Os ícones de interface (abas, Configurações, Adicionar) continuam sendo do Bootstrap Icons 1.13 (MIT), copiados, com o aviso publicado.
**Trade-offs accepted:** sem logotipo de plataforma em nenhuma tela; a cor é apoio, e o nome sempre aparece escrito.
**Reversibility:** easy, o selo e as cores ficam num componente e nos tokens.
**ADR candidate:** no, não é estrutural.

## Summary

| ID | Decision | Recommendation | Choice | Reversibility | ADR |
|----|----------|----------------|--------|---------------|-----|
| TD-01 | Ícones das plataformas (substituída por TD-03) | A | E. Bootstrap Icons + Steam Deck do Simple Icons | easy | no |
| TD-02 | Nome e foto da conta Google | A | A. Sessão do login | easy | no |
| TD-03 | Selo de plataforma | A | A. Fundo cheio e só o nome | easy | no |
