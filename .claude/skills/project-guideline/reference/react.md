# Regras de React (R1–R10)

Filtradas de vercel-labs/agent-skills `skills/react-best-practices`, commit `5a37a63` (MIT, declarada na skill). Ficaram só as que valem numa SPA com TanStack Query e têm quem as garanta. Fora: tudo de servidor, RSC, hidratação, `next/dynamic`, SWR, `better-all` e ajustes de baixo impacto.

| # | Regra | Por que aqui | Quem garante |
|---|---|---|---|
| R1 | Sem arquivos barrel (`index.ts` que reexporta); importe direto do arquivo | Barrel carrega módulos sem uso e esconde ciclos entre camadas | reviewer |
| R2 | Módulos pesados carregam sob demanda: `React.lazy` nas telas pesadas e `import()` dentro da ação para bibliotecas grandes (leitura de xlsx na F14, gráficos na F11, efeitos na F16) | PWA aberta no celular; essas partes são raras | reviewer |
| R3 | Valor que dá para calcular de props/estado é calculado no render, nunca guardado em estado e atualizado num efeito | Listas, contadores e filtros derivam da coleção em cache (architecture/TD-15) | eslint-plugin-react-hooks 7 (`set-state-in-effect`) |
| R4 | Ação do usuário (Zerei, Comprei, Atualizar) roda no handler do evento, não como estado + efeito | Evita ação repetida quando o efeito roda de novo | reviewer |
| R5 | Nunca definir componente dentro de componente; passe props | Remonta a cada render, perde foco e estado | eslint-plugin-react-hooks 7 (`static-components`) |
| R6 | `setState` que depende do valor anterior usa a forma funcional (`set(curr => ...)`) | Evita closure velha em callbacks (arrastar no Backlog, progresso do Atualizar tudo) | reviewer |
| R7 | Renderização condicional com ternário quando a condição pode ser `0` ou `NaN` (`{n > 0 ? <X/> : null}`) | Contadores ("3 sem tempo", "Adiado (n×)") renderizariam "0" | reviewer; typescript-eslint `strict-boolean-expressions` |
| R8 | `toSorted`/`toReversed`/`with`, nunca `sort`/`reverse` em array vindo de props, estado ou cache do TanStack Query | Ordenar mutando o cache corrompe outras telas | ESLint `no-restricted-syntax` |
| R9 | Buscas repetidas por chave usam `Map`/`Set`, não `find`/`includes` em laço | Importação (I2, I4) e junção com categorias percorrem centenas de jogos | reviewer |
| R10 | Busca e filtro que recalculam listas grandes usam `useDeferredValue` + `useMemo` | Busca por título (F08) responde sem travar a digitação | reviewer |
