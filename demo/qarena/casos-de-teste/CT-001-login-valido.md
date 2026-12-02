# CT-001 · Login com conta ativa e credenciais válidas

- **Requisito:** REQ-001 (login válido acessa a área logada)
- **Perfil / massa:** conta pública de treino "sucesso" (Massa de dados do QARENA)
- **Pré-condição:** usuário deslogado

| # | Passo | Resultado esperado |
|---|---|---|
| 1 | Abrir /login | Formulário de login exibido |
| 2 | Informar e-mail e senha da conta "sucesso" | Campos preenchidos |
| 3 | Clicar em Entrar | Redireciona para /app com saudação e número da conta (QA-0000) |

Automação: `tests/exemplo.spec.ts` · `[SCN-001]`
