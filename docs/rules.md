# Regras

- **R1.** Só entra no app quem tem o e-mail na lista de contas autorizadas (comparado sem diferenciar maiúsculas e minúsculas); uma conta Google fora da lista não é criada e vê "Acesso não autorizado". (`supabase/migrations/*_authorized_accounts.sql`; F01, PRD F01 "lista de contas autorizadas"; desde 2026-12-09)
- **R2.** Cada conta só lê, altera e apaga os próprios dados, também por chamada direta ao banco; sem login, nenhum dado é acessível. (`supabase/migrations/*_account_preferences.sql` e toda tabela de `public`, login-acesso/TD-01; F01, PRD F01 "cada um só vê e altera o seu"; desde 2026-12-09)
- **R3.** Todo dado gravado fica ligado à conta que o gravou: gravado sem dono, o dono é a conta logada; gravado com o dono de outra conta, é recusado. (`supabase/migrations/*_account_preferences.sql` e toda tabela de `public`, login-acesso/TD-01; F01, PRD F01 "todo dado ligado à conta que o cadastrou"; desde 2026-12-09)
