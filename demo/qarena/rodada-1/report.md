# Quality report: QARENA · Login e perfis de acesso

- Run: `20261201-qarena-login-e-perfis-de-acesso`
- Source: file requirements/login.md
- Environment: qarena
- Verdict: **Not ready** (Open critical/high defects or blocked scenarios.)

## Indicators

| Indicator | Value |
|---|---|
| Scenarios | 16 |
| Executed (passed + failed) | 14 |
| Passed / Failed / Blocked / Skipped / Not run | 4 / 10 / 0 / 0 / 2 |
| Pass rate | 28.6% |
| Requirements exercised (≥1 executed scenario) | 85.7% |
| Defects (critical/high/medium/low) | 0/3/3/2 |
| Questions / Improvements / Environment | 4 / 0 / 0 |
| Evidence files | 50 |

## Traceability

| Req | Requirement | Coverage | Scenarios | Findings |
|---|---|---|---|---|
| REQ-001 | Usuário com status bloqueado não deve conseguir acessar o sistema | Failing | SCN-002 (failed) | FND-003 |
| REQ-002 | Senha incorreta deve exibir uma mensagem clara informando que a senha está incorreta | Failing | SCN-003 (failed) | FND-007, FND-008 |
| REQ-003 | O e-mail informado deve ser validado, incluindo espaços em branco no início ou no fim | Failing | SCN-004 (failed) | FND-001, FND-009 |
| REQ-004 | O botão de entrar só deve ficar habilitado quando e-mail e senha estiverem preenchidos | Failing | SCN-005 (failed), SCN-006 (failed) | FND-010 |
| REQ-005 | O formato do e-mail deve ser validado antes do envio do formulário | Failing | SCN-007 (failed) | FND-011 |
| REQ-006 | Usuário sem permissão de acesso deve ver uma mensagem clara, nunca uma tela vazia | Failing | SCN-008 (failed) | FND-006 |
| REQ-007 | Uma conta suspensa deve ser barrada no login, com uma mensagem clara explicando o motivo | Verified | SCN-009 (passed) | — |
| REQ-008 | Depois de sair da conta, voltar no navegador não deve mostrar novamente uma tela autenticada | Verified | SCN-010 (passed) | — |
| REQ-009 | A opção "Lembrar-me" deve realmente manter a sessão ativa por mais tempo quando marcada | Failing | SCN-011 (failed) | FND-002, FND-012 |
| REQ-010 | Uma conta em primeiro acesso deve ser obrigada a trocar a senha antes de continuar usando o sistema | Failing | SCN-012 (failed) | FND-005 |
| REQ-011 | Um cadastro pendente de regularização não deve dar acesso ao restante do sistema até ser regularizado | Failing | SCN-013 (failed) | FND-004 |
| REQ-012 | Depois de regularizar o cadastro, o status pendente não deve voltar a aparecer nos próximos logins | Planned, not run | SCN-014 (not_run) | — |
| REQ-013 | Um cadastro pendente de regularização não deve conseguir finalizar compras acessando rotas diretamente pela URL | Planned, not run | SCN-015 (not_run) | — |
| REQ-014 | Uma conta ativa com credenciais válidas acessa a área logada | Verified | SCN-001 (passed), SCN-016 (passed) | — |

## Scenarios

| ID | Scenario | Type | Result | Execution | Evidence |
|---|---|---|---|---|---|
| SCN-001 | Conta ativa com credenciais válidas acessa a área logada | functional/web | Passed | EXE-001 | 2 |
| SCN-002 | Usuário bloqueado é barrado no login | negative/web | Failed | EXE-002 | 4 |
| SCN-003 | Senha incorreta informa claramente que a senha está incorreta | negative/web | Failed | EXE-007 | 4 |
| SCN-004 | E-mail com espaços no início e no fim é tratado pela validação | boundary/web | Failed | EXE-008 | 4 |
| SCN-005 | Botão Entrar fica desabilitado com e-mail e senha vazios | functional/web | Failed | EXE-009 | 4 |
| SCN-006 | Botão Entrar continua desabilitado com apenas o e-mail preenchido | boundary/web | Failed | EXE-010 | 4 |
| SCN-007 | Formato de e-mail inválido é barrado antes do envio do formulário | negative/web | Failed | EXE-011 | 4 |
| SCN-008 | Usuário sem permissão vê uma mensagem clara, nunca uma tela vazia | negative/web | Failed | EXE-003 | 4 |
| SCN-009 | Conta suspensa é barrada com mensagem explicando o motivo | negative/web | Passed | EXE-004 | 2 |
| SCN-010 | Depois de sair, voltar no navegador não mostra tela autenticada | security/web | Passed | EXE-012 | 2 |
| SCN-011 | Sem 'Lembrar-me', a sessão não sobrevive ao reinício do navegador | functional/web | Failed | EXE-013 | 6 |
| SCN-012 | Conta em primeiro acesso é obrigada a trocar a senha antes de continuar | functional/web | Failed | EXE-005 | 4 |
| SCN-013 | Cadastro pendente não acessa o restante do sistema antes de regularizar | security/web | Failed | EXE-006 | 4 |
| SCN-014 | Após regularizar o cadastro, o status pendente não volta nos próximos logins | regression/web | Not run | — | 0 |
| SCN-015 | Cadastro pendente não finaliza compra acessando o checkout pela URL | security/web | Not run | — | 0 |
| SCN-016 | Da página inicial à área logada com conta e créditos visíveis | e2e/web | Passed | EXE-014 | 2 |

## Defects

### FND-003 Conta bloqueada consegue acessar a área logada (high)

- Expected: Acesso negado; usuário permanece em /login
- Actual: Redireciona para /app e exibe o dashboard da conta QA-0002
- Links: REQ-001, SCN-002, EXE-002
- Rationale: Contradiz REQ-001 de forma direta. Falha de controle de acesso para um grupo de usuários (tabela de severidade: high). Impacto relacionado: todos os laboratórios logados (Loja, Carrinho, Checkout) ficam disponíveis para a conta bloqueada.

### FND-004 Cadastro pendente acessa a área logada pelo link 'Continuar mesmo assim' (high)

- Expected: Sem regularizar, o restante do sistema permanece inacessível
- Actual: Redireciona para /app com dashboard completo
- Links: REQ-011, SCN-013, EXE-006
- Rationale: Contradiz REQ-011. A tela de regularização aparece, mas oferece um desvio que anula a regra. Reforça a prioridade de SCN-015 (checkout por URL com cadastro pendente), ainda não executado.

### FND-005 Conta em primeiro acesso entra direto sem ser obrigada a trocar a senha (high)

- Expected: Fluxo obrigatório de troca de senha antes de usar o sistema
- Actual: Redireciona para /app (conta QA-0016) sem qualquer pedido de troca de senha
- Links: REQ-010, SCN-012, EXE-005
- Rationale: Contradiz REQ-010. Regra de segurança de conta contornada para todo usuário em primeiro acesso. Relacionado: Recuperação de Senha (mesmo mecanismo de troca).

### FND-006 Usuário sem permissão vê uma área logada vazia, sem nenhuma mensagem (medium)

- Expected: Mensagem clara informando a falta de permissão
- Actual: Área principal em branco; só a barra lateral e o rodapé aparecem
- Links: REQ-006, SCN-008, EXE-003
- Rationale: Contradiz REQ-006 ('nunca uma tela vazia'). O acesso está, de fato, restrito, então o impacto é de comunicação: medium.

### FND-008 Senha incorreta exibe 'Usuário não encontrado' para uma conta existente (medium)

- Expected: Mensagem clara de que a senha está incorreta
- Actual: Mensagem 'Usuário não encontrado'
- Links: REQ-002, SCN-003, EXE-007
- Rationale: Contradiz REQ-002 e engana o usuário sobre a existência da conta. Antes de corrigir, responder FND-007 (risco de enumeração de contas).

### FND-009 E-mail válido com espaços nas pontas é tratado como 'Usuário não encontrado' (medium)

- Expected: Remover os espaços e autenticar, ou avisar sobre o formato do e-mail
- Actual: Mensagem 'Usuário não encontrado'
- Links: REQ-003, SCN-004, EXE-008
- Rationale: A forma exata de tratar os espaços está em aberto (FND-001), mas as duas interpretações aceitáveis falharam: a conta existe e o sistema diz que não. Mensagem enganosa: medium.

### FND-010 Botão Entrar fica habilitado com campos obrigatórios vazios (low)

- Expected: Botão desabilitado até e-mail e senha estarem preenchidos
- Actual: Botão habilitado nos dois estados
- Links: REQ-004, SCN-005, SCN-006, EXE-009, EXE-010
- Rationale: Contradiz REQ-004. Impacto funcional baixo: o envio gera uma mensagem de erro, sem efeito colateral.

### FND-011 Formato de e-mail não é validado antes do envio do formulário (low)

- Expected: Aviso de formato de e-mail inválido antes de autenticar
- Actual: O formulário é enviado e retorna 'Usuário não encontrado'
- Links: REQ-005, SCN-007, EXE-011
- Rationale: Contradiz REQ-005. Campo é type=text, sem validação de formato no cliente. Impacto baixo.

## Questions

### FND-001 REQ-003: espaços no e-mail devem ser removidos automaticamente ou rejeitados com mensagem?

- Links: REQ-003
- Rationale: O requisito pede validação mas não define o resultado esperado; o cenário SCN-004 aceita as duas saídas e só rejeita tratar a conta como inexistente.

### FND-002 REQ-009: por quanto tempo a sessão deve durar com e sem 'Lembrar-me', e a sessão sem a opção deve sobreviver ao reinício do navegador?

- Links: REQ-009
- Rationale: Sem duração definida, o teste só consegue comparar os dois modos; adotou-se a interpretação usual (sem a opção, a sessão termina ao fechar o navegador).

### FND-007 Mensagem de 'senha incorreta' pode permitir enumeração de contas: produto e segurança concordam com o REQ-002?

- Links: REQ-002, SCN-003
- Rationale: Boa prática de segurança (OWASP) recomenda mensagem genérica para não revelar quais e-mails existem. O REQ-002 pede o oposto. Recomenda-se confirmar a decisão antes de corrigir o defeito associado.

### FND-012 Sessão sem 'Lembrar-me' continua ativa após reiniciar o navegador: é o comportamento desejado?

- Links: REQ-009, SCN-011, EXE-013
- Rationale: Observado (EXE-013): com a opção desmarcada, a sessão é restaurada a partir do localStorage após o reinício. Se isso for intencional, 'Lembrar-me' não muda nada e o REQ-009 fica sem efeito prático; se não for, é um defeito. Depende da resposta à FND-002 sobre a duração esperada. O modo marcado não foi testado.

## Recommendations

- 2 requirement(s) have scenarios that were not executed: REQ-012, REQ-013. _(computed)_
- 3 critical/high defect(s) open: release is not recommended until they are fixed or formally accepted. _(computed)_
- 4 open question(s) need an answer from product/development: FND-001, FND-002, FND-007, FND-012. _(computed)_
- Corrigir os 3 defeitos high de controle de acesso (FND-003, FND-004, FND-005) antes de qualquer liberação: eles permitem que contas sem direito usem todo o sistema. _(analyst, REC-001)_
- Executar SCN-015 na próxima rodada com prioridade: FND-004 mostra que o cadastro pendente já alcança a área logada, o que aumenta a chance de o checkout por URL também estar aberto. _(analyst, REC-002)_
- Responder FND-002/FND-012 (duração da sessão) e FND-007 (enumeração de contas) antes de corrigir FND-008 e o comportamento de 'Lembrar-me', para não corrigir na direção errada. _(analyst, REC-003)_
- Repetir a suíte em Firefox e WebKit: esta rodada cobriu apenas o Chromium. _(analyst, REC-004)_
- Abrir uma sessão exploratória para logout + voltar em navegadores reais (cache de página): o cenário automatizado SCN-010 passou no Chromium, mas não cobre todas as formas de cache do navegador. _(analyst, REC-005)_

_All indicators were computed from run.json by QA Orchestrator._
