#!/usr/bin/env bash
# Triage decisions for the QARENA demo run. They were made AFTER reading each failed execution's
# screenshot and error (see TRIAGE.md). Execution ids refer to run 20261201-qarena-login-e-perfis-de-acesso.
set -euo pipefail
cd "$(dirname "$0")/.."
QA="node ../../scripts/qa.mjs"
$QA run phase triage in_progress
$QA finding add --kind defect --severity high --title "Conta bloqueada consegue acessar a área logada" --reqs REQ-001 --scenarios SCN-002 --executions EXE-002 \
  --steps $'1. Abrir /login\n2. Informar usuario.bloqueado@qazero.com e a senha pública de treino\n3. Clicar em Entrar' \
  --expected "Acesso negado; usuário permanece em /login" --actual "Redireciona para /app e exibe o dashboard da conta QA-0002" \
  --rationale "Contradiz REQ-001 de forma direta. Falha de controle de acesso para um grupo de usuários (tabela de severidade: high). Impacto relacionado: todos os laboratórios logados (Loja, Carrinho, Checkout) ficam disponíveis para a conta bloqueada."
$QA finding add --kind defect --severity high --title "Cadastro pendente acessa a área logada pelo link 'Continuar mesmo assim'" --reqs REQ-011 --scenarios SCN-013 --executions EXE-006 \
  --steps $'1. Entrar com usuario.pendente@qazero.com\n2. Na tela /regularizacao, clicar em \'Continuar mesmo assim\'' \
  --expected "Sem regularizar, o restante do sistema permanece inacessível" --actual "Redireciona para /app com dashboard completo" \
  --rationale "Contradiz REQ-011. A tela de regularização aparece, mas oferece um desvio que anula a regra. Reforça a prioridade de SCN-015 (checkout por URL com cadastro pendente), ainda não executado."
$QA finding add --kind defect --severity high --title "Conta em primeiro acesso entra direto sem ser obrigada a trocar a senha" --reqs REQ-010 --scenarios SCN-012 --executions EXE-005 \
  --steps "1. Entrar com usuario.primeiroacesso@qazero.com" --expected "Fluxo obrigatório de troca de senha antes de usar o sistema" \
  --actual "Redireciona para /app (conta QA-0016) sem qualquer pedido de troca de senha" \
  --rationale "Contradiz REQ-010. Regra de segurança de conta contornada para todo usuário em primeiro acesso. Relacionado: Recuperação de Senha (mesmo mecanismo de troca)."
$QA finding add --kind defect --severity medium --title "Usuário sem permissão vê uma área logada vazia, sem nenhuma mensagem" --reqs REQ-006 --scenarios SCN-008 --executions EXE-003 \
  --steps "1. Entrar com usuario.sempermissao@qazero.com" --expected "Mensagem clara informando a falta de permissão" \
  --actual "Área principal em branco; só a barra lateral e o rodapé aparecem" \
  --rationale "Contradiz REQ-006 ('nunca uma tela vazia'). O acesso está, de fato, restrito, então o impacto é de comunicação: medium."
$QA finding add --kind question --title "Mensagem de 'senha incorreta' pode permitir enumeração de contas: produto e segurança concordam com o REQ-002?" --reqs REQ-002 --scenarios SCN-003 \
  --rationale "Boa prática de segurança (OWASP) recomenda mensagem genérica para não revelar quais e-mails existem. O REQ-002 pede o oposto. Recomenda-se confirmar a decisão antes de corrigir o defeito associado."
$QA finding add --kind defect --severity medium --title "Senha incorreta exibe 'Usuário não encontrado' para uma conta existente" --reqs REQ-002 --scenarios SCN-003 --executions EXE-007 \
  --steps $'1. Abrir /login\n2. Informar usuario.sucesso@qazero.com com uma senha errada\n3. Clicar em Entrar' \
  --expected "Mensagem clara de que a senha está incorreta" --actual "Mensagem 'Usuário não encontrado'" \
  --rationale "Contradiz REQ-002 e engana o usuário sobre a existência da conta. Antes de corrigir, responder FND-007 (risco de enumeração de contas)."
$QA finding add --kind defect --severity medium --title "E-mail válido com espaços nas pontas é tratado como 'Usuário não encontrado'" --reqs REQ-003 --scenarios SCN-004 --executions EXE-008 \
  --steps $'1. Informar \'  usuario.sucesso@qazero.com  \' (dois espaços antes e depois) e a senha correta\n2. Clicar em Entrar' \
  --expected "Remover os espaços e autenticar, ou avisar sobre o formato do e-mail" --actual "Mensagem 'Usuário não encontrado'" \
  --rationale "A forma exata de tratar os espaços está em aberto (FND-001), mas as duas interpretações aceitáveis falharam: a conta existe e o sistema diz que não. Mensagem enganosa: medium."
$QA finding add --kind defect --severity low --title "Botão Entrar fica habilitado com campos obrigatórios vazios" --reqs REQ-004 --scenarios SCN-005,SCN-006 --executions EXE-009,EXE-010 \
  --steps $'1. Abrir /login sem preencher nada (ou preenchendo só o e-mail)\n2. Observar o botão Entrar' \
  --expected "Botão desabilitado até e-mail e senha estarem preenchidos" --actual "Botão habilitado nos dois estados" \
  --rationale "Contradiz REQ-004. Impacto funcional baixo: o envio gera uma mensagem de erro, sem efeito colateral."
$QA finding add --kind defect --severity low --title "Formato de e-mail não é validado antes do envio do formulário" --reqs REQ-005 --scenarios SCN-007 --executions EXE-011 \
  --steps $'1. Informar \'usuario.sucesso.qazero.com\' (sem @) e a senha\n2. Clicar em Entrar' \
  --expected "Aviso de formato de e-mail inválido antes de autenticar" --actual "O formulário é enviado e retorna 'Usuário não encontrado'" \
  --rationale "Contradiz REQ-005. Campo é type=text, sem validação de formato no cliente. Impacto baixo."
$QA finding add --kind question --title "Sessão sem 'Lembrar-me' continua ativa após reiniciar o navegador: é o comportamento desejado?" --reqs REQ-009 --scenarios SCN-011 --executions EXE-013 \
  --rationale "Observado (EXE-013): com a opção desmarcada, a sessão é restaurada a partir do localStorage após o reinício. Se isso for intencional, 'Lembrar-me' não muda nada e o REQ-009 fica sem efeito prático; se não for, é um defeito. Depende da resposta à FND-002 sobre a duração esperada. O modo marcado não foi testado."
$QA run phase triage done --notes "8 defeitos (3 high, 3 medium, 2 low) e 4 dúvidas. Nenhuma falha foi atribuída ao teste ou ao ambiente: todas reproduzem o comportamento observado na exploração."

$QA recommend --text "Corrigir os 3 defeitos high de controle de acesso (FND-003, FND-004, FND-005) antes de qualquer liberação: eles permitem que contas sem direito usem todo o sistema." --basis FND-003,FND-004,FND-005
$QA recommend --text "Executar SCN-015 na próxima rodada com prioridade: FND-004 mostra que o cadastro pendente já alcança a área logada, o que aumenta a chance de o checkout por URL também estar aberto." --basis FND-004,SCN-015
$QA recommend --text "Responder FND-002/FND-012 (duração da sessão) e FND-007 (enumeração de contas) antes de corrigir FND-008 e o comportamento de 'Lembrar-me', para não corrigir na direção errada." --basis FND-002,FND-012,FND-007,FND-008
$QA recommend --text "Repetir a suíte em Firefox e WebKit: esta rodada cobriu apenas o Chromium." --basis SCN-001,SCN-016
$QA recommend --text "Abrir uma sessão exploratória para logout + voltar em navegadores reais (cache de página): o cenário automatizado SCN-010 passou no Chromium, mas não cobre todas as formas de cache do navegador." --basis SCN-010
