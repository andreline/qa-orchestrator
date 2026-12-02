#!/usr/bin/env bash
# Triage for "QARENA · Login, sessão e identidade (rodada 2)". Decisions made AFTER reading each failed
# execution's screenshot and error, and BEFORE opening the answer key. Severity and priority are judged
# separately (references/quality-standards.md §3). Context: QARENA is evaluated as if it were a real product.
set -euo pipefail
cd "$(dirname "$0")/.."
QA="node ../../scripts/qa.mjs"
RUN=$(ls .qa-orchestrator/runs | grep rodada)
F() { $QA finding add --run "$RUN" "$@" > /dev/null; }

$QA run phase triage in_progress --run "$RUN"

# ---- questions inherited from requirements analysis
F --kind question --title "REQ-003: espaços no e-mail devem ser removidos automaticamente ou rejeitados com mensagem?" --reqs REQ-003 \
  --rationale "O requisito pede validação mas não define o resultado; o cenário aceita as duas saídas e só rejeita tratar a conta como inexistente."
F --kind question --title "REQ-009: quanto tempo a sessão deve durar com e sem 'Lembrar-me'?" --reqs REQ-009 \
  --rationale "Sem duração definida, o teste compara os dois modos com a interpretação usual (sem a opção, a sessão termina ao fechar o navegador)."

# ---- access control (severity: who gets what access; priority: business control at stake)
F --kind defect --tags security --severity high --priority P1 --title "Conta bloqueada consegue acessar a área logada" \
  --reqs REQ-001 --scenarios SCN-002 --executions EXE-020 \
  --steps $'1. Abrir /login\n2. Entrar com usuario.bloqueado@qazero.com e a senha pública de treino' \
  --expected "Acesso negado; permanece em /login" --actual "Redireciona para /app com o dashboard da conta QA-0002" \
  --severity-rationale "Uma regra de controle de acesso é contornada para todas as contas bloqueadas, com uso completo do sistema (inclusive compras com os créditos da conta). Não é crítica: exige a senha correta da própria conta e não expõe dados de outros usuários." \
  --priority-rationale "Bloqueio costuma ser controle de fraude ou inadimplência; enquanto falhar, o negócio perde o controle. Corrigir antes da liberação." \
  --rationale "Vulnerabilidade comprovada: o cenário de segurança falhou com evidência."
F --kind defect --tags security --severity high --priority P1 --title "Cadastro pendente finaliza compra acessando o checkout pela URL" \
  --reqs REQ-013 --scenarios SCN-015 --executions EXE-018 \
  --steps $'1. Entrar com usuario.pendente@qazero.com (cai em /regularizacao)\n2. Digitar /app/loja, adicionar um produto\n3. Digitar /app/checkout e finalizar' \
  --expected "Compra bloqueada até a regularização" --actual "Pedido criado com sucesso (checkout-sucesso)" \
  --severity-rationale "A regularização protege uma regra de negócio (dados obrigatórios antes de comprar) e é contornada sem nenhum desvio técnico, só digitando a rota. Transação financeira concluída por conta irregular. Não é crítica porque o valor é debitado corretamente da própria conta." \
  --priority-rationale "Afeta transação e conformidade do cadastro; precisa ser corrigida antes da liberação, junto com FND do REQ-011." \
  --rationale "Rotas protegidas verificam apenas se há sessão, não o status do cadastro."
F --kind defect --tags security --severity medium --priority P2 --title "Cadastro pendente acessa a área logada pelo link 'Continuar mesmo assim'" \
  --reqs REQ-011 --scenarios SCN-013 --executions EXE-024 \
  --steps $'1. Entrar com usuario.pendente@qazero.com\n2. Na tela /regularizacao, clicar em "Continuar mesmo assim"' \
  --expected "Sem regularizar, o restante do sistema permanece inacessível" --actual "Redireciona para /app com o dashboard completo" \
  --severity-rationale "A regra é anulada por um link oferecido na própria tela. Avaliada como média, e não alta, porque o dano concreto (comprar) já é tratado no defeito do REQ-013; aqui o impacto adicional é navegação e leitura da própria conta." \
  --priority-rationale "Deve ser corrigido junto com o REQ-013 (mesma regra), mas sozinho não bloqueia a liberação." \
  --rationale "Mesma causa provável do defeito do REQ-013: o status do cadastro não é checado no acesso."
F --kind defect --tags security --severity medium --priority P2 --title "Conta em primeiro acesso entra sem ser obrigada a trocar a senha" \
  --reqs REQ-010 --scenarios SCN-012 --executions EXE-023 \
  --steps "1. Entrar com usuario.primeiroacesso@qazero.com" --expected "Troca de senha obrigatória antes de usar o sistema" \
  --actual "Redireciona para /app (conta QA-0016) sem pedir troca de senha" \
  --severity-rationale "Enfraquece a segurança da conta: a senha inicial (normalmente enviada por terceiros ou compartilhada) continua válida. Não há exposição imediata: quem entra é o próprio titular, e explorar exige conhecer a senha inicial." \
  --priority-rationale "Corrigir no próximo ciclo; vira P1 se a senha inicial for padrão ou enviada em canal inseguro (pergunta para produto)." \
  --rationale "Reavaliado em relação à rodada 1 (era high): o impacto depende de como a senha inicial é distribuída, informação que o requisito não traz."

# ---- account state and messages
F --kind defect --severity medium --priority P2 --title "Status pendente volta a aparecer depois de regularizar o cadastro" \
  --reqs REQ-012 --scenarios SCN-014 --executions EXE-017 \
  --steps $'1. Entrar com usuario.pendente@qazero.com\n2. Preencher CPF, telefone e endereço fictícios e regularizar\n3. Sair e entrar de novo' \
  --expected "Logins seguintes vão direto à área logada" --actual "A tela /regularizacao aparece de novo" \
  --severity-rationale "O usuário que fez tudo certo fica preso na tela de pendência a cada login; o único contorno é um link que é ele mesmo um defeito (REQ-011)." \
  --priority-rationale "Afeta todo usuário que regulariza, mas não bloqueia quem já está regular; próximo ciclo." \
  --rationale "A regularização não persiste o novo status (ou ele é recalculado no login)."
F --kind defect --severity medium --priority P3 --title "Usuário sem permissão vê a área principal vazia, sem mensagem" \
  --reqs REQ-006 --scenarios SCN-008 --executions EXE-021 \
  --steps "1. Entrar com usuario.sempermissao@qazero.com" --expected "Mensagem clara sobre a falta de permissão" --actual "Área principal em branco" \
  --severity-rationale "O acesso continua corretamente restrito; o problema é a comunicação, que parece erro do sistema e gera chamados." \
  --priority-rationale "Afeta só o perfil sem permissão e não expõe dados; pode esperar outras correções." \
  --rationale "Contradiz REQ-006 ('nunca uma tela vazia')."
F --kind question --tags security --title "REQ-002 pede 'senha incorreta': produto e segurança aceitam o risco de enumeração de contas?" \
  --reqs REQ-002,REQ-015 --scenarios SCN-003,SCN-017 \
  --rationale "Hoje o login NÃO enumera (SCN-017: mesma mensagem e tempo para conta existente e inexistente). Atender o REQ-002 ao pé da letra criaria enumeração, contra a OWASP Authentication Cheat Sheet (Authentication Responses). Decidir antes de corrigir o defeito do REQ-002."
F --kind defect --severity low --priority P3 --title "Senha incorreta exibe 'Usuário não encontrado' para uma conta existente" \
  --reqs REQ-002 --scenarios SCN-003 --executions EXE-025 \
  --steps $'1. Entrar com usuario.sucesso@qazero.com e uma senha errada' --expected "Mensagem clara de senha incorreta (REQ-002)" --actual "'Usuário não encontrado'" \
  --severity-rationale "Mensagem imprecisa, sem impacto funcional: a conta continua protegida." \
  --priority-rationale "Depende da decisão de segurança registrada como dúvida; corrigir agora poderia introduzir enumeração." \
  --rationale "Reavaliado em relação à rodada 1 (era medium): o comportamento atual é o recomendado pela OWASP; o conflito está no requisito."
F --kind defect --severity medium --priority P3 --title "E-mail válido com espaços nas pontas é tratado como inexistente" \
  --reqs REQ-003 --scenarios SCN-004 --executions EXE-026 \
  --steps "1. Entrar com '  usuario.sucesso@qazero.com  ' e a senha correta" --expected "Remover os espaços e autenticar, ou avisar sobre o e-mail" --actual "'Usuário não encontrado'" \
  --severity-rationale "Fluxo principal falha para quem cola o e-mail com espaços, com contorno simples (redigitar) e mensagem enganosa." \
  --priority-rationale "Frequência baixa e contorno fácil." \
  --rationale "As duas interpretações aceitáveis (FND sobre REQ-003) falharam."
F --kind defect --severity low --priority P3 --title "Botão Entrar fica habilitado com campos obrigatórios vazios" \
  --reqs REQ-004 --scenarios SCN-005,SCN-006 --executions EXE-027,EXE-028 \
  --steps "1. Abrir /login sem preencher nada, ou só o e-mail" --expected "Botão desabilitado" --actual "Botão habilitado nos dois estados" \
  --severity-rationale "Sem efeito colateral: o envio vazio só gera mensagem de erro." --priority-rationale "Cosmético/UX." \
  --rationale "Contradiz REQ-004."
F --kind defect --severity low --priority P3 --title "Formato de e-mail não é validado antes do envio" \
  --reqs REQ-005 --scenarios SCN-007 --executions EXE-029 \
  --steps "1. Entrar com 'usuario.sucesso.qazero.com' (sem @)" --expected "Aviso de formato antes de autenticar" --actual "Formulário enviado; 'Usuário não encontrado'" \
  --severity-rationale "Validação ausente, sem impacto além da mensagem." --priority-rationale "Baixa frequência, sem risco." \
  --rationale "Campo type=text sem validação no cliente."
F --kind question --title "Sem 'Lembrar-me', a sessão continua ativa após reiniciar o navegador: é o comportamento desejado?" \
  --reqs REQ-009 --scenarios SCN-011 --executions EXE-030 \
  --rationale "Observado em EXE-030. Se for intencional, a opção não muda nada; se não for, é defeito. Depende da dúvida sobre a duração da sessão. O modo marcado não foi testado."

# ---- identity (OWASP WSTG-IDNT-04)
F --kind defect --tags security --severity medium --priority P2 --title "Recuperação de senha revela quais e-mails têm conta (enumeração)" \
  --reqs REQ-016 --scenarios SCN-018 --executions EXE-002 \
  --steps $'1. /esqueci-senha com usuario.sucesso@qazero.com\n2. /esqueci-senha com um e-mail inexistente\n3. Comparar as respostas' \
  --expected "Mesma mensagem para os dois casos (OWASP Forgot Password Cheat Sheet)" --actual "'Enviamos um link de recuperação…' × 'E-mail não cadastrado.'" \
  --severity-rationale "Divulga a existência de contas para qualquer pessoa, sem autenticação e sem limite aparente; facilita phishing direcionado e ataques de senha. Não dá acesso a nenhuma conta por si só." \
  --priority-rationale "Exploração trivial e automatizável; corrigir no próximo ciclo, antes de qualquer exposição pública ampla." \
  --rationale "Vulnerabilidade comprovada: cenário de segurança falhou com evidência dos dois lados. Achado fora dos requisitos funcionais, derivado da verificação OWASP para funcionalidades de identidade."
F --kind risk --tags security --severity medium --priority P2 --title "Identificador de conta diferencia maiúsculas e minúsculas (normalização)" \
  --reqs REQ-018 --scenarios SCN-020 --executions EXE-004 \
  --rationale "Observado: USUARIO.SUCESSO@QAZERO.COM é tratado como outra conta no login e na recuperação. Risco (OWASP WSTG-IDNT-04, colisão de identificadores): se o cadastro também diferenciar, podem existir duas contas para o mesmo e-mail, com redefinição de senha enviada à conta errada. A colisão NÃO foi demonstrada nesta execução; próximo passo: cadastrar a variante em maiúsculas em ambiente autorizado. Para o usuário, também é uma falha de usabilidade (não entra digitando com maiúsculas)."
F --kind defect --severity medium --priority P2 --title "Cadastro com e-mail já existente não avisa e exibe mensagem de sucesso" \
  --reqs REQ-017 --scenarios SCN-019 --executions EXE-003 \
  --steps "1. Cadastrar com usuario.sucesso@qazero.com e dados válidos" --expected "Aviso de e-mail já cadastrado (Cadastro #5)" --actual "Modal 'Conta criada' com número de conta; nenhum aviso" \
  --severity-rationale "Mensagem falsa de sucesso: o usuário acredita ter criado a conta e não consegue entrar (confirmado na execução de compras, SCN-006)." \
  --priority-rationale "Afeta todo cadastro repetido; próximo ciclo, junto com a decisão de segurança abaixo." \
  --rationale "Efeito colateral para a segurança: como a resposta é igual para e-mail novo e repetido, hoje o cadastro NÃO enumera. Ver a dúvida sobre o requisito Cadastro #5."
F --kind question --tags security --title "Cadastro #5 pede aviso de 'e-mail já cadastrado': como atender sem permitir enumeração?" \
  --reqs REQ-017 --scenarios SCN-019 \
  --rationale "O aviso explícito revelaria quais e-mails têm conta. A OWASP sugere mensagem genérica com confirmação por e-mail, ou CAPTCHA quando a mensagem genérica não for viável. Decisão de produto e segurança."

$QA run phase triage done --run "$RUN" --notes "Severidade e prioridade reavaliadas individualmente; segurança graduada em dúvida, risco e vulnerabilidade."

# ---- recommendations (analyst)
R() { $QA recommend --run "$RUN" "$@" > /dev/null; }
R --text "Corrigir primeiro os dois defeitos P1 de controle de acesso (conta bloqueada e compra de cadastro pendente): verificar o status da conta em toda rota protegida, não só a existência de sessão." --basis REQ-001,REQ-013
R --text "Unificar as respostas da recuperação de senha e normalizar o e-mail (trim + minúsculas) em uma única função usada no cadastro, no login e na recuperação (OWASP WSTG-IDNT-04)." --basis REQ-016,REQ-018
R --text "Risco residual de sessão: logout + voltar, rotas diretas e captura imediata passaram em Chromium, Firefox e WebKit automatizados. O comportamento de cache de navegadores reais usados no dia a dia não foi coberto; validar com sessão exploratória manual." --basis REQ-008,SCN-010,SCN-021,SCN-022,SCN-023
R --text "Responder as dúvidas de segurança sobre REQ-002 e Cadastro #5 antes de corrigir os defeitos ligados a eles, para não introduzir enumeração de contas." --basis REQ-002,REQ-017
