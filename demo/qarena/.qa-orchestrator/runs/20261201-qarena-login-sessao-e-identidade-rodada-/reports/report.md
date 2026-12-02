# Relatório de qualidade: QARENA · Login, sessão e identidade (rodada 2)

- Execução: `20261201-qarena-login-sessao-e-identidade-rodada-`
- Fonte: file requirements/login.md
- Ambiente: qarena
- Veredito: **Não liberar** (Há defeitos críticos/altos abertos ou cenários bloqueados.)

## Indicador

| Indicador | Valor |
|---|---|
| Cenários | 23 |
| Executados (aprovados + reprovados) | 23 |
| Aprovados / Reprovados / Bloqueados / Ignorados / Não executados | 8 / 15 / 0 / 0 / 0 |
| Taxa de aprovação | 34.8% |
| Requisitos exercitados | 100% |
| Defeitos (crítico/alto/médio/baixo) | 0/2/7/3 |
| Defeitos por prioridade (P1/P2/P3) | 2/5/5 |
| Riscos / Dúvidas / Melhorias / Ambiente | 1 / 5 / 0 / 0 |
| Evidências | 79 |
| Automatizados / documentados | 0/23 · 0/23 |

## Rastreabilidade: requisitos → cenários → achados

| ID | Requisito | Cobertura | Cenários | Achados |
|---|---|---|---|---|
| REQ-001 | Usuário com status bloqueado não deve conseguir acessar o sistema | Com falha | SCN-002 (Reprovado) | FND-003 |
| REQ-002 | Senha incorreta deve exibir uma mensagem clara informando que a senha está incorreta | Com falha | SCN-003 (Reprovado), SCN-017 (Aprovado) | FND-009, FND-010 |
| REQ-003 | O e-mail informado deve ser validado, incluindo espaços em branco no início ou no fim | Com falha | SCN-004 (Reprovado) | FND-001, FND-011 |
| REQ-004 | O botão de entrar só deve ficar habilitado quando e-mail e senha estiverem preenchidos | Com falha | SCN-005 (Reprovado), SCN-006 (Reprovado) | FND-012 |
| REQ-005 | O formato do e-mail deve ser validado antes do envio do formulário | Com falha | SCN-007 (Reprovado) | FND-013 |
| REQ-006 | Usuário sem permissão de acesso deve ver uma mensagem clara, nunca uma tela vazia | Com falha | SCN-008 (Reprovado) | FND-008 |
| REQ-007 | Uma conta suspensa deve ser barrada no login, com uma mensagem clara explicando o motivo | Verificado | SCN-009 (Aprovado) | — |
| REQ-008 | Depois de sair da conta, voltar no navegador não deve mostrar novamente uma tela autenticada | Verificado | SCN-010 (Aprovado), SCN-021 (Aprovado), SCN-022 (Aprovado), SCN-023 (Aprovado) | — |
| REQ-009 | A opção "Lembrar-me" deve realmente manter a sessão ativa por mais tempo quando marcada | Com falha | SCN-011 (Reprovado) | FND-002, FND-014 |
| REQ-010 | Uma conta em primeiro acesso deve ser obrigada a trocar a senha antes de continuar usando o sistema | Com falha | SCN-012 (Reprovado) | FND-006 |
| REQ-011 | Um cadastro pendente de regularização não deve dar acesso ao restante do sistema até ser regularizado | Com falha | SCN-013 (Reprovado) | FND-005 |
| REQ-012 | Depois de regularizar o cadastro, o status pendente não deve voltar a aparecer nos próximos logins | Com falha | SCN-014 (Reprovado) | FND-007 |
| REQ-013 | Um cadastro pendente de regularização não deve conseguir finalizar compras acessando rotas diretamente pela URL | Com falha | SCN-015 (Reprovado) | FND-004 |
| REQ-014 | Uma conta ativa com credenciais válidas acessa a área logada | Verificado | SCN-001 (Aprovado), SCN-016 (Aprovado) | — |
| REQ-015 | Mensagens de falha de autenticação não revelam se a conta existe (OWASP Authentication Cheat Sheet: Authentication Responses) | Verificado | SCN-017 (Aprovado) | FND-009 |
| REQ-016 | A recuperação de senha responde da mesma forma para e-mails cadastrados e não cadastrados (OWASP Forgot Password Cheat Sheet) | Com falha | SCN-018 (Reprovado) | FND-015 |
| REQ-017 | O sistema deve avisar quando o e-mail informado no cadastro já estiver cadastrado | Com falha | SCN-019 (Reprovado) | FND-017, FND-018 |
| REQ-018 | O e-mail é reconhecido no login sem diferenciar maiúsculas de minúsculas (normalização de identificador, OWASP WSTG-IDNT-04) | Com falha | SCN-020 (Reprovado) | FND-016 |

## Cenários e resultados

| ID | Cenário | Tipo | Resultado | Execução | Evidências |
|---|---|---|---|---|---|
| SCN-001 | Conta ativa com credenciais válidas acessa a área logada | functional/web | Aprovado | EXE-019 | 2 |
| SCN-002 | Usuário bloqueado é barrado no login | negative/web | Reprovado | EXE-020 | 3 |
| SCN-003 | Senha incorreta informa claramente que a senha está incorreta | negative/web | Reprovado | EXE-025 | 3 |
| SCN-004 | E-mail com espaços no início e no fim é tratado pela validação | boundary/web | Reprovado | EXE-026 | 3 |
| SCN-005 | Botão Entrar fica desabilitado com e-mail e senha vazios | functional/web | Reprovado | EXE-027 | 3 |
| SCN-006 | Botão Entrar continua desabilitado com apenas o e-mail preenchido | boundary/web | Reprovado | EXE-028 | 3 |
| SCN-007 | Formato de e-mail inválido é barrado antes do envio do formulário | negative/web | Reprovado | EXE-029 | 3 |
| SCN-008 | Usuário sem permissão vê uma mensagem clara, nunca uma tela vazia | negative/web | Reprovado | EXE-021 | 3 |
| SCN-009 | Conta suspensa é barrada com mensagem explicando o motivo | negative/web | Aprovado | EXE-022 | 2 |
| SCN-010 | Depois de sair, voltar no navegador não mostra tela autenticada | security/web | Aprovado | EXE-005 | 2 |
| SCN-011 | Sem 'Lembrar-me', a sessão não sobrevive ao reinício do navegador | functional/web | Reprovado | EXE-030 | 5 |
| SCN-012 | Conta em primeiro acesso é obrigada a trocar a senha antes de continuar | functional/web | Reprovado | EXE-023 | 3 |
| SCN-013 | Cadastro pendente não acessa o restante do sistema antes de regularizar | security/web | Reprovado | EXE-024 | 3 |
| SCN-014 | Após regularizar o cadastro, o status pendente não volta nos próximos logins | regression/web | Reprovado | EXE-017 | 4 |
| SCN-015 | Cadastro pendente não finaliza compra acessando o checkout pela URL | security/web | Reprovado | EXE-018 | 3 |
| SCN-016 | Da página inicial à área logada com conta e créditos visíveis | e2e/web | Aprovado | EXE-031 | 2 |
| SCN-017 | Falha de login responde igual para conta existente e inexistente | security/web | Aprovado | EXE-001 | 3 |
| SCN-018 | Recuperação de senha responde igual para e-mail existente e inexistente | security/web | Reprovado | EXE-002 | 5 |
| SCN-019 | Cadastro com e-mail já existente avisa o usuário | functional/web | Reprovado | EXE-003 | 3 |
| SCN-020 | Login aceita o e-mail com letras maiúsculas | boundary/web | Reprovado | EXE-004 | 3 |
| SCN-021 | Após navegar por várias páginas e sair, voltar três vezes não mostra área autenticada | security/web | Aprovado | EXE-006 | 2 |
| SCN-022 | Após sair, acesso direto às rotas protegidas não mostra área autenticada | security/web | Aprovado | EXE-007 | 2 |
| SCN-023 | Captura imediata ao voltar após o logout não exibe conteúdo protegido | security/web | Aprovado | EXE-016 | 3 |

## Defeitos

### FND-003 Conta bloqueada consegue acessar a área logada (severidade alta · prioridade P1 · Vulnerabilidade comprovada)

- Esperado: Acesso negado; permanece em /login
- Obtido: Redireciona para /app com o dashboard da conta QA-0002
- Por que esta severidade: Uma regra de controle de acesso é contornada para todas as contas bloqueadas, com uso completo do sistema (inclusive compras com os créditos da conta). Não é crítica: exige a senha correta da própria conta e não expõe dados de outros usuários.
- Por que esta prioridade: Bloqueio costuma ser controle de fraude ou inadimplência; enquanto falhar, o negócio perde o controle. Corrigir antes da liberação.
- Justificativa: Vulnerabilidade comprovada: o cenário de segurança falhou com evidência.
- Vínculos: REQ-001, SCN-002, EXE-020

### FND-004 Cadastro pendente finaliza compra acessando o checkout pela URL (severidade alta · prioridade P1 · Vulnerabilidade comprovada)

- Esperado: Compra bloqueada até a regularização
- Obtido: Pedido criado com sucesso (checkout-sucesso)
- Por que esta severidade: A regularização protege uma regra de negócio (dados obrigatórios antes de comprar) e é contornada sem nenhum desvio técnico, só digitando a rota. Transação financeira concluída por conta irregular. Não é crítica porque o valor é debitado corretamente da própria conta.
- Por que esta prioridade: Afeta transação e conformidade do cadastro; precisa ser corrigida antes da liberação, junto com FND do REQ-011.
- Justificativa: Rotas protegidas verificam apenas se há sessão, não o status do cadastro.
- Vínculos: REQ-013, SCN-015, EXE-018

### FND-005 Cadastro pendente acessa a área logada pelo link 'Continuar mesmo assim' (severidade média · prioridade P2 · Vulnerabilidade comprovada)

- Esperado: Sem regularizar, o restante do sistema permanece inacessível
- Obtido: Redireciona para /app com o dashboard completo
- Por que esta severidade: A regra é anulada por um link oferecido na própria tela. Avaliada como média, e não alta, porque o dano concreto (comprar) já é tratado no defeito do REQ-013; aqui o impacto adicional é navegação e leitura da própria conta.
- Por que esta prioridade: Deve ser corrigido junto com o REQ-013 (mesma regra), mas sozinho não bloqueia a liberação.
- Justificativa: Mesma causa provável do defeito do REQ-013: o status do cadastro não é checado no acesso.
- Vínculos: REQ-011, SCN-013, EXE-024

### FND-006 Conta em primeiro acesso entra sem ser obrigada a trocar a senha (severidade média · prioridade P2 · Vulnerabilidade comprovada)

- Esperado: Troca de senha obrigatória antes de usar o sistema
- Obtido: Redireciona para /app (conta QA-0016) sem pedir troca de senha
- Por que esta severidade: Enfraquece a segurança da conta: a senha inicial (normalmente enviada por terceiros ou compartilhada) continua válida. Não há exposição imediata: quem entra é o próprio titular, e explorar exige conhecer a senha inicial.
- Por que esta prioridade: Corrigir no próximo ciclo; vira P1 se a senha inicial for padrão ou enviada em canal inseguro (pergunta para produto).
- Justificativa: Reavaliado em relação à rodada 1 (era high): o impacto depende de como a senha inicial é distribuída, informação que o requisito não traz.
- Vínculos: REQ-010, SCN-012, EXE-023

### FND-007 Status pendente volta a aparecer depois de regularizar o cadastro (severidade média · prioridade P2)

- Esperado: Logins seguintes vão direto à área logada
- Obtido: A tela /regularizacao aparece de novo
- Por que esta severidade: O usuário que fez tudo certo fica preso na tela de pendência a cada login; o único contorno é um link que é ele mesmo um defeito (REQ-011).
- Por que esta prioridade: Afeta todo usuário que regulariza, mas não bloqueia quem já está regular; próximo ciclo.
- Justificativa: A regularização não persiste o novo status (ou ele é recalculado no login).
- Vínculos: REQ-012, SCN-014, EXE-017

### FND-008 Usuário sem permissão vê a área principal vazia, sem mensagem (severidade média · prioridade P3)

- Esperado: Mensagem clara sobre a falta de permissão
- Obtido: Área principal em branco
- Por que esta severidade: O acesso continua corretamente restrito; o problema é a comunicação, que parece erro do sistema e gera chamados.
- Por que esta prioridade: Afeta só o perfil sem permissão e não expõe dados; pode esperar outras correções.
- Justificativa: Contradiz REQ-006 ('nunca uma tela vazia').
- Vínculos: REQ-006, SCN-008, EXE-021

### FND-010 Senha incorreta exibe 'Usuário não encontrado' para uma conta existente (severidade baixa · prioridade P3)

- Esperado: Mensagem clara de senha incorreta (REQ-002)
- Obtido: 'Usuário não encontrado'
- Por que esta severidade: Mensagem imprecisa, sem impacto funcional: a conta continua protegida.
- Por que esta prioridade: Depende da decisão de segurança registrada como dúvida; corrigir agora poderia introduzir enumeração.
- Justificativa: Reavaliado em relação à rodada 1 (era medium): o comportamento atual é o recomendado pela OWASP; o conflito está no requisito.
- Vínculos: REQ-002, SCN-003, EXE-025

### FND-011 E-mail válido com espaços nas pontas é tratado como inexistente (severidade média · prioridade P3)

- Esperado: Remover os espaços e autenticar, ou avisar sobre o e-mail
- Obtido: 'Usuário não encontrado'
- Por que esta severidade: Fluxo principal falha para quem cola o e-mail com espaços, com contorno simples (redigitar) e mensagem enganosa.
- Por que esta prioridade: Frequência baixa e contorno fácil.
- Justificativa: As duas interpretações aceitáveis (FND sobre REQ-003) falharam.
- Vínculos: REQ-003, SCN-004, EXE-026

### FND-012 Botão Entrar fica habilitado com campos obrigatórios vazios (severidade baixa · prioridade P3)

- Esperado: Botão desabilitado
- Obtido: Botão habilitado nos dois estados
- Por que esta severidade: Sem efeito colateral: o envio vazio só gera mensagem de erro.
- Por que esta prioridade: Cosmético/UX.
- Justificativa: Contradiz REQ-004.
- Vínculos: REQ-004, SCN-005, SCN-006, EXE-027, EXE-028

### FND-013 Formato de e-mail não é validado antes do envio (severidade baixa · prioridade P3)

- Esperado: Aviso de formato antes de autenticar
- Obtido: Formulário enviado; 'Usuário não encontrado'
- Por que esta severidade: Validação ausente, sem impacto além da mensagem.
- Por que esta prioridade: Baixa frequência, sem risco.
- Justificativa: Campo type=text sem validação no cliente.
- Vínculos: REQ-005, SCN-007, EXE-029

### FND-015 Recuperação de senha revela quais e-mails têm conta (enumeração) (severidade média · prioridade P2 · Vulnerabilidade comprovada)

- Esperado: Mesma mensagem para os dois casos (OWASP Forgot Password Cheat Sheet)
- Obtido: 'Enviamos um link de recuperação…' × 'E-mail não cadastrado.'
- Por que esta severidade: Divulga a existência de contas para qualquer pessoa, sem autenticação e sem limite aparente; facilita phishing direcionado e ataques de senha. Não dá acesso a nenhuma conta por si só.
- Por que esta prioridade: Exploração trivial e automatizável; corrigir no próximo ciclo, antes de qualquer exposição pública ampla.
- Justificativa: Vulnerabilidade comprovada: cenário de segurança falhou com evidência dos dois lados. Achado fora dos requisitos funcionais, derivado da verificação OWASP para funcionalidades de identidade.
- Vínculos: REQ-016, SCN-018, EXE-002

### FND-017 Cadastro com e-mail já existente não avisa e exibe mensagem de sucesso (severidade média · prioridade P2)

- Esperado: Aviso de e-mail já cadastrado (Cadastro #5)
- Obtido: Modal 'Conta criada' com número de conta; nenhum aviso
- Por que esta severidade: Mensagem falsa de sucesso: o usuário acredita ter criado a conta e não consegue entrar (confirmado na execução de compras, SCN-006).
- Por que esta prioridade: Afeta todo cadastro repetido; próximo ciclo, junto com a decisão de segurança abaixo.
- Justificativa: Efeito colateral para a segurança: como a resposta é igual para e-mail novo e repetido, hoje o cadastro NÃO enumera. Ver a dúvida sobre o requisito Cadastro #5.
- Vínculos: REQ-017, SCN-019, EXE-003


## Riscos observados

### FND-016 Identificador de conta diferencia maiúsculas e minúsculas (normalização) (severidade média · prioridade P2 · Risco de segurança identificado)

- Justificativa: Observado: USUARIO.SUCESSO@QAZERO.COM é tratado como outra conta no login e na recuperação. Risco (OWASP WSTG-IDNT-04, colisão de identificadores): se o cadastro também diferenciar, podem existir duas contas para o mesmo e-mail, com redefinição de senha enviada à conta errada. A colisão NÃO foi demonstrada nesta execução; próximo passo: cadastrar a variante em maiúsculas em ambiente autorizado. Para o usuário, também é uma falha de usabilidade (não entra digitando com maiúsculas).
- Vínculos: REQ-018, SCN-020, EXE-004


## Dúvidas

### FND-001 REQ-003: espaços no e-mail devem ser removidos automaticamente ou rejeitados com mensagem?

- Justificativa: O requisito pede validação mas não define o resultado; o cenário aceita as duas saídas e só rejeita tratar a conta como inexistente.
- Vínculos: REQ-003

### FND-002 REQ-009: quanto tempo a sessão deve durar com e sem 'Lembrar-me'?

- Justificativa: Sem duração definida, o teste compara os dois modos com a interpretação usual (sem a opção, a sessão termina ao fechar o navegador).
- Vínculos: REQ-009

### FND-009 REQ-002 pede 'senha incorreta': produto e segurança aceitam o risco de enumeração de contas? (Dúvida de segurança)

- Justificativa: Hoje o login NÃO enumera (SCN-017: mesma mensagem e tempo para conta existente e inexistente). Atender o REQ-002 ao pé da letra criaria enumeração, contra a OWASP Authentication Cheat Sheet (Authentication Responses). Decidir antes de corrigir o defeito do REQ-002.
- Vínculos: REQ-002, REQ-015, SCN-003, SCN-017

### FND-014 Sem 'Lembrar-me', a sessão continua ativa após reiniciar o navegador: é o comportamento desejado?

- Justificativa: Observado em EXE-030. Se for intencional, a opção não muda nada; se não for, é defeito. Depende da dúvida sobre a duração da sessão. O modo marcado não foi testado.
- Vínculos: REQ-009, SCN-011, EXE-030

### FND-018 Cadastro #5 pede aviso de 'e-mail já cadastrado': como atender sem permitir enumeração? (Dúvida de segurança)

- Justificativa: O aviso explícito revelaria quais e-mails têm conta. A OWASP sugere mensagem genérica com confirmação por e-mail, ou CAPTCHA quando a mensagem genérica não for viável. Decisão de produto e segurança.
- Vínculos: REQ-017, SCN-019

## Recomendações

- 2 defeito(s) crítico(s)/alto(s) aberto(s): a liberação não é recomendada até a correção ou aceite formal. _(Calculada a partir dos dados)_
- 1 risco(s) observado(s) precisam de decisão (aceitar, mitigar ou investigar mais): FND-016. _(Calculada a partir dos dados)_
- 5 dúvida(s) aberta(s) aguardam resposta de produto/desenvolvimento: FND-001, FND-002, FND-009, FND-014, FND-018. _(Calculada a partir dos dados)_
- Corrigir primeiro os dois defeitos P1 de controle de acesso (conta bloqueada e compra de cadastro pendente): verificar o status da conta em toda rota protegida, não só a existência de sessão. _(Analista, REC-001)_
- Unificar as respostas da recuperação de senha e normalizar o e-mail (trim + minúsculas) em uma única função usada no cadastro, no login e na recuperação (OWASP WSTG-IDNT-04). _(Analista, REC-002)_
- Risco residual de sessão: logout + voltar, rotas diretas e captura imediata passaram em Chromium, Firefox e WebKit automatizados. O comportamento de cache de navegadores reais usados no dia a dia não foi coberto; validar com sessão exploratória manual. _(Analista, REC-003)_
- Responder as dúvidas de segurança sobre REQ-002 e Cadastro #5 antes de corrigir os defeitos ligados a eles, para não introduzir enumeração de contas. _(Analista, REC-004)_
- Risco residual: o bloqueio da conta suspensa (REQ-007) foi verificado por um caminho (login pela tela) em um navegador; não foram testadas rotas diretas nem outros motores com a conta suspensa. _(Analista, REC-005)_
- Risco residual: a ausência de enumeração no login (REQ-015) foi verificada por mensagem e tempo no cliente, em um navegador; não há backend para medir tempo de servidor, e respostas de rede não se aplicam a esta aplicação. _(Analista, REC-006)_

_Todos os indicadores foram calculados a partir de run.json pelo QA Orchestrator._
