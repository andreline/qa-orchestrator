# Comportamento validado · QARENA, laboratório de Login

Run `20261201-qarena-login-e-perfis-de-acesso` · ambiente `qarena` (https://qarenaqa.vercel.app) · Chromium desktop ·
execução de 2026-12-01. Cada afirmação abaixo cita a execução e a evidência que a sustentam.
Comportamento **esperado** não é descrito como observado: requisitos sem execução estão na última seção.

## Verificado (o comportamento observado atende ao requisito)

| Requisito | Comportamento observado | Execução |
|---|---|---|
| REQ-014 (implícito) login válido | A conta `usuario.sucesso` é redirecionada para `/app`, com saudação, número da conta no formato `QA-0000` e créditos | EXE-001, EXE-014 |
| REQ-007 conta suspensa | A conta `usuario.suspenso` permanece em `/login` com a mensagem "Esta conta está suspensa e sem acesso ao sistema." | EXE-004 |
| REQ-008 logout + voltar | Depois de "Sair", o botão voltar do navegador não exibe o dashboard e a URL não volta para `/app` (Chromium, navegação via Playwright) | EXE-012 |

## Observado e divergente do requisito (ver defeitos e dúvidas)

| Requisito | Comportamento observado | Execução | Achado |
|---|---|---|---|
| REQ-001 | A conta bloqueada entra em `/app` normalmente | EXE-002 | FND-003 |
| REQ-002 | Senha incorreta mostra "Usuário não encontrado" | EXE-007 | FND-008, FND-007 |
| REQ-003 | E-mail existente com espaços nas pontas resulta em "Usuário não encontrado" | EXE-008 | FND-009, FND-001 |
| REQ-004 | Botão Entrar habilitado com os dois campos vazios e com só o e-mail preenchido | EXE-009, EXE-010 | FND-010 |
| REQ-005 | E-mail sem "@" é enviado; nenhuma validação de formato antes do envio | EXE-011 | FND-011 |
| REQ-006 | Conta sem permissão vê a área principal em branco, sem mensagem | EXE-003 | FND-006 |
| REQ-009 | Sem "Lembrar-me", a sessão é restaurada após reiniciar o navegador | EXE-013 | FND-012, FND-002 |
| REQ-010 | Conta em primeiro acesso vai direto ao dashboard, sem troca de senha | EXE-005 | FND-005 |
| REQ-011 | Cadastro pendente vê `/regularizacao`, mas "Continuar mesmo assim" leva ao dashboard completo | EXE-006 | FND-004 |

## Não validado nesta execução

- REQ-012 (status pendente após regularizar): cenário SCN-014 planejado, não executado.
- REQ-013 (checkout por URL com cadastro pendente): cenário SCN-015 planejado, não executado.
- Qualquer navegador além do Chromium; dispositivos móveis; o modo "Lembrar-me" **marcado**.
