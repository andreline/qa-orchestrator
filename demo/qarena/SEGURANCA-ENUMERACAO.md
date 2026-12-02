# Investigação de segurança: enumeração de contas no QARENA

Este documento mostra como o QA Orchestrator analisa um risco que **não estava escrito nos requisitos
funcionais** e como ele diferencia dúvida, risco e vulnerabilidade. Ambiente: somente o QARENA
(https://qarenaqa.vercel.app), declarado como autorizado. Dados: contas públicas e fictícias da Massa de Dados
e e-mails inventados. Nenhuma força bruta, nenhuma carga, nenhum dado de terceiros.

## Por que investigar

O requisito público de Login diz: *"Senha incorreta deve exibir uma mensagem clara informando que a senha está
incorreta"* (REQ-002). Uma mensagem assim revela que o e-mail digitado tem conta. Isso é **enumeração de contas**,
tratada pela OWASP:

- *Authentication Cheat Sheet*, seção **Authentication and Error Messages → Authentication Responses**: a
  aplicação deve responder com uma mensagem genérica, seja o usuário inexistente, a senha errada ou a conta
  bloqueada. A orientação vale também para recuperação de senha e criação de conta, e o tempo de resposta deve ser
  equivalente.
- *Forgot Password Cheat Sheet*: retornar uma mensagem consistente para contas existentes e inexistentes, em tempo uniforme.
- *Web Security Testing Guide*, **WSTG-IDNT-04 (Account Enumeration and Guessable User Account)**: comparar respostas
  para usuário válido com senha errada e usuário inexistente (mensagem, tamanho, código, tempo), analisar a
  recuperação de senha e verificar se identificadores com outra grafia (maiúsculas, espaços) são tratados como o
  mesmo usuário.

## O que foi testado (WSTG-IDNT-04 aplicado a três fluxos)

| Fluxo | Comparação | Cenário |
|---|---|---|
| Login | Conta existente com senha errada × conta inexistente: mensagem, tamanho e tempo | SCN-017 |
| Recuperação de senha | E-mail cadastrado × e-mail não cadastrado | SCN-018 |
| Cadastro | E-mail já cadastrado (o requisito Cadastro #5 pede um aviso) | SCN-019 |
| Normalização | O mesmo e-mail em letras maiúsculas no login | SCN-020 |

## Três níveis, conforme o que foi demonstrado

| Nível | Definição no plugin | Caso no QARENA |
|---|---|---|
| **Dúvida de segurança** (`question` + `security`) | Algo no requisito ou no desenho pode criar um problema, mas nada foi observado | REQ-002 pede uma mensagem que, se implementada, criaria enumeração no login. Hoje o login **não** enumera (ver abaixo). Precisa de decisão de produto e segurança antes de "corrigir" |
| **Risco identificado** (`risk` + `security`) | Uma exposição foi observada com evidência, mas o dano não foi demonstrado, ou o comportamento é exigido pelo negócio | Aplicável ao cadastro se ele avisar "e-mail já cadastrado", como pede o requisito: a exposição é intencional e precisa de decisão (mensagem genérica, confirmação por e-mail ou CAPTCHA, como sugere a OWASP) |
| **Vulnerabilidade comprovada** (`defect` + `security`) | A exploração foi demonstrada por um cenário de segurança que falhou | Recuperação de senha: e-mail cadastrado recebe "Enviamos um link de recuperação…", e-mail inexistente recebe "E-mail não cadastrado." Qualquer pessoa consegue listar contas |

## Resultados da exploração (antes da execução formal)

- **Login: não enumera.** "Usuário não encontrado" aparece igual (22 caracteres) para conta existente com senha
  errada, conta inexistente, senha vazia e contas bloqueada/suspensa com senha errada. O tempo de resposta ficou
  entre 21 e 51 ms nos dois casos, sem diferença perceptível (a aplicação roda no navegador).
- **Recuperação de senha: enumera.** As duas mensagens são diferentes para e-mail existente e inexistente.
- **Normalização: o login diferencia maiúsculas.** `USUARIO.SUCESSO@QAZERO.COM` é tratado como inexistente,
  inclusive na recuperação de senha.
- **Nuance registrada:** com a senha **correta**, a conta suspensa vê "Esta conta está suspensa…". A OWASP lista
  "conta desabilitada" entre as respostas a evitar, mas aqui o status só aparece para quem já sabe a senha, por isso
  não permite enumeração. Fica como observação, não como achado.

Os resultados formais, com evidências e classificação final, estão no relatório da rodada 2 do Login
(`.qa-orchestrator/runs/*-rodada-2/reports/report.html`) e resumidos no [README da demo](README.md).
