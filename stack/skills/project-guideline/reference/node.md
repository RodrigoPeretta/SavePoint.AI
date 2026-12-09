# Regras das funções `/api` (N1–N10)

Filtradas de mcollina/skills `skills/node`, commit `c75d70d` (MIT). Ficaram só as que valem em Vercel Functions sem estado e sem banco (architecture/TD-02, TD-05) e têm quem as garanta. Fora: graceful shutdown, streams, profiling, `close-with-grace`, `@fastify/create-error`, bibliotecas de cache e de log, e "use barrel exports" (conflita com R1). A recomendação de rodar TypeScript por type stripping vale só para `tools/`; as funções são empacotadas pela Vercel.

| # | Regra | Por que aqui | Quem garante |
|---|---|---|---|
| N1 | Fontes independentes de um mesmo jogo são consultadas em paralelo com `Promise.allSettled` (ou adaptadores que nunca rejeitam), e cada uma vira seu próprio status | A5: falha numa fonte não impede as outras | testes do handler com uma fonte falhando; reviewer |
| N2 | Todo `fetch` externo tem tempo limite: `signal: AbortSignal.timeout(ms)` | HLTB e páginas de nota podem travar; a função tem limite de duração no plano Hobby | reviewer; teste de timeout com MSW |
| N3 | Nunca engolir erro: `catch` vira `{ ok: false, reason }` com `console.warn` da fonte e do motivo, ou relança | Falha silenciosa some do resumo do Atualizar (A4) | ESLint `no-empty`; reviewer |
| N4 | Ao embrulhar um erro, preserve a causa: `new Error('...', { cause })` | Logs da Vercel são a única investigação (architecture/TD-14) | reviewer |
| N5 | Variáveis de ambiente lidas e validadas uma vez com Zod em `api/_lib/env.ts`; variável faltando falha com nome claro | Chaves do IGDB/Twitch e IA só existem na Vercel (architecture/TD-13) | ESLint `no-restricted-properties` (`process.env` fora de `env.ts`) |
| N6 | Sem `NODE_ENV` para decidir comportamento; uma variável explícita por necessidade | Evita comportamento escondido entre local, preview e produção | reviewer |
| N7 | Estado de módulo só para valores do processo inteiro com validade (token Twitch em cache, architecture/TD-05); nunca dado de usuário ou de request | Instâncias da função são reaproveitadas entre requests de pessoas diferentes | reviewer |
| N8 | Handlers são `export function GET/POST(request: Request): Promise<Response>`; exports nomeados, sem `export default` | Formato Web padrão da Vercel, testável chamando com `Request` | ESLint `no-restricted-syntax` |
| N9 | async/await, sem cadeias `.then()`; nenhuma promessa solta | Leitura e tratamento de erro uniformes | typescript-eslint `no-floating-promises`, `promise-function-async` |
| N10 | `import type` para tipos; nada que exija transformação (enum, namespace, parameter properties) | Compatível com o empacotamento da Vercel e com os scripts de `tools/` rodando por type stripping | tsconfig `verbatimModuleSyntax`, `erasableSyntaxOnly` |
