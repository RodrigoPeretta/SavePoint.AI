# Dívida técnica

Achados não bloqueantes e atalhos aceitos. Cada item é decidido no `close-feature` da feature que o registrou.

## F00 Base do projeto

| ID | Origem | O que é | Por que não agora | Quando revisitar | Status |
|---|---|---|---|---|---|
| TD-F00-01 | avaliador (confirmação final) | `tests/integration/health.test.ts:11` (criação de conta) falhou uma vez e passou nas 8 execuções seguintes. Hipótese não provada: o Auth local ainda se recuperava de um restart do container do banco (500 "Database error querying schema" por alguns segundos). | Não reproduzido; nenhum item do contrato falha. | Se voltar a falhar: tornar a factory tolerante ao Auth subindo (espera pela saúde do Auth) ou investigar o restart. | scheduled (F01) |
| TD-F00-02 | fixer / revisor de segurança | A CSP do `vercel.json` só foi conferida lendo o arquivo e pelo e2e local (sem erro de CSP no console); não há runtime Vercel local. | Não dá para testar sem deploy. | F01 (login Google via Supabase), a feature de PWA (vite-plugin-pwa pode injetar script inline) e um domínio próprio do Supabase exigem conferir/ajustar `script-src` e `connect-src`. | scheduled (F01) |
| TD-F00-03 | avaliador | No Git Bash, `npm run browser:shot -- /` converte `/` em caminho do Windows (tratado com `cygpath`; `MSYS_NO_PATHCONV=1` também resolve). PowerShell não é afetado. | Funciona; é atrito de shell. | Virou gotcha no `AGENTS.md`. | accepted (gotcha registrado) |
| TD-F00-04 | avaliador | O requisito "instala o Chromium se faltar" (S5) não tem item de contrato que o force. | Comportamento existe no `env:start`; só falta prova automática. | Quando o contrato do ambiente for revisto. | accepted (risco baixo) |
