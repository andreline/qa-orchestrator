#!/usr/bin/env bash
# Triage for "QARENA · Cadastro, compra e administração". Decisions made AFTER reading the evidence and BEFORE
# opening the answer key. Severity and priority judged separately (references/quality-standards.md §3).
# Test-design note: the first exploratory execution used the success modal as the oracle for "registration
# completed"; triage showed it mixed two causes (REQ-006 is precisely about that message), so the oracle was
# changed to "the account really exists" before this recorded execution.
set -euo pipefail
cd "$(dirname "$0")/.."
QA="node ../../scripts/qa.mjs"
RUN=20261201-qarena-cadastro-compra-e-administracao
F() { $QA finding add --run "$RUN" "$@" > /dev/null; }
$QA run phase triage in_progress --run "$RUN"

# ---------------- Cadastro
F --kind defect --severity high --priority P1 --title "Conta é criada sem o aceite dos termos" --reqs REQ-001 --scenarios SCN-002 --executions EXE-002 \
  --steps "1. Preencher o cadastro com dados válidos e o aceite desmarcado  2. Criar conta  3. Entrar com o e-mail e a senha" \
  --expected "Cadastro não concluído" --actual "A conta é criada e consegue entrar" \
  --severity-rationale "Regra que protege o negócio (consentimento) é ignorada para todo novo usuário; exposição legal (termos e LGPD) sem impacto técnico imediato." \
  --priority-rationale "Contas sem aceite acumulam passivo a cada cadastro; corrigir antes da liberação." --rationale "Verificado pelo oráculo 'conta existe', não pela mensagem."
F --kind defect --severity medium --priority P2 --title "CPF com dígito verificador inválido é aceito no cadastro" --reqs REQ-002 --scenarios SCN-003 --executions EXE-003 \
  --steps "1. Cadastrar com um CPF gerado válido e com o último dígito trocado  2. Entrar com a conta" --expected "CPF recusado" --actual "Conta criada" \
  --severity-rationale "Dado de identificação inválido entra na base; facilita cadastros falsos, mas não expõe dados de terceiros." \
  --priority-rationale "Corrigir no próximo ciclo; vira P1 se o CPF for usado em pagamento ou nota fiscal." --rationale "Checksum mod 11 não aplicado no cadastro."
F --kind defect --severity medium --priority P2 --title "Cadastro é concluído com senha e confirmação diferentes" --reqs REQ-003 --scenarios SCN-004 --executions EXE-004 \
  --steps "1. Cadastrar com senha QA@123456 e confirmação Outra@123456  2. Entrar" --expected "Cadastro recusado" --actual "Conta criada e acessível" \
  --severity-rationale "O usuário pode ficar com uma senha diferente da que pretendia e perder o acesso; recuperação existe como contorno." \
  --priority-rationale "Gera chamados de suporte; próximo ciclo." --rationale "A validação de confirmação não bloqueia o envio."
F --kind defect --severity medium --priority P2 --title "Telefone celular perde o nono dígito" --reqs REQ-004 --scenarios SCN-005 --executions EXE-005 \
  --steps "1. Digitar 81987654321 no telefone" --expected "(81) 98765-4321" --actual "(81) 9876-5432" \
  --severity-rationale "Dado de contato corrompido para todo celular brasileiro (11 dígitos); comunicação com o cliente falha." \
  --priority-rationale "Afeta todos os cadastros novos, sem contorno; próximo ciclo." --rationale "Máscara limitada a 10 dígitos."
F --kind defect --severity medium --priority P2 --title "Mensagem de sucesso aparece quando o cadastro não é concluído" --reqs REQ-005,REQ-006 --scenarios SCN-006 --executions EXE-006 \
  --steps "1. Cadastrar com um e-mail já existente e uma senha nova  2. Ver a mensagem  3. Entrar com a senha nova" \
  --expected "Sem mensagem de sucesso; aviso de e-mail já cadastrado" --actual "Modal 'Conta criada' com número; login com a senha nova falha" \
  --severity-rationale "Mensagem falsa: o usuário acha que tem conta e não consegue entrar." --priority-rationale "Próximo ciclo; decidir antes a forma do aviso por causa da enumeração (ver execução de Login)." \
  --rationale "Mesmo comportamento observado na execução de Login (SCN-019)."
F --kind defect --tags accessibility --severity medium --priority P2 --title "Ordem do Tab no cadastro não segue a ordem visual e pula o aceite dos termos" --reqs REQ-007 --scenarios SCN-007 --executions EXE-007 \
  --steps "1. Focar o nome  2. Pressionar Tab seis vezes" --expected "nome → e-mail → CPF → telefone → senha → confirmação → termos" --actual "nome → telefone → e-mail → confirmação → CPF → senha → (sai do formulário)" \
  --severity-rationale "Barreira para quem navega por teclado ou leitor de tela (WCAG 2.4.3, ordem de foco): o aceite dos termos fica fora da sequência." \
  --priority-rationale "Acessibilidade é requisito de produto e legal; próximo ciclo." --rationale "Provável tabindex manual nos campos."

# ---------------- Carrinho
F --kind defect --severity critical --priority P1 --title "Total do carrinho ignora a quantidade dos itens" --reqs REQ-009 --scenarios SCN-009 --executions EXE-009 \
  --steps "1. Adicionar Caneca Bug Hunter (39,90) e Adesivo Não Reproduz (9,90)  2. Aumentar o adesivo para 3" --expected "R$ 69,60" --actual "R$ 49,80" \
  --severity-rationale "Valor monetário errado no fluxo principal de compra para qualquer carrinho com quantidade > 1 (guia: dinheiro calculado errado = crítico)." \
  --priority-rationale "Afeta receita diretamente; corrigir antes de qualquer liberação." --rationale "O total soma preços unitários sem multiplicar pela quantidade."
F --kind defect --tags security --severity high --priority P1 --title "Carrinho de uma conta aparece para outra conta no mesmo navegador" --reqs REQ-011 --scenarios SCN-011 --executions EXE-011 \
  --steps "1. Conta A adiciona a Mochila QArena  2. Sai  3. Conta B entra e abre o carrinho" --expected "Carrinho vazio para a conta B" --actual "A mochila da conta A aparece no carrinho da conta B" \
  --severity-rationale "Dados de uma conta expostos a outra (computador compartilhado) e risco de compra de itens alheios; volume de dados limitado ao carrinho." \
  --priority-rationale "Privacidade entre contas; corrigir antes da liberação." --rationale "Vulnerabilidade comprovada: o cenário de segurança falhou com evidência. O carrinho não é associado à conta."
F --kind defect --severity low --priority P3 --title "Quantidade pode chegar a 0 com o item ainda no carrinho" --reqs REQ-008 --scenarios SCN-008 --executions EXE-008 \
  --steps "1. Item com quantidade 1  2. Clicar em diminuir" --expected "Quantidade continua 1" --actual "Quantidade 0 com o item listado" \
  --severity-rationale "Estado incoerente, sem cobrança errada demonstrada." --priority-rationale "Baixo impacto." --rationale "Limite mínimo não aplicado ao botão de diminuir."
F --kind defect --severity low --priority P3 --title "Contador do carrinho não diminui ao remover um item" --reqs REQ-010 --scenarios SCN-010 --executions EXE-010 \
  --steps "1. Adicionar 2 produtos  2. Remover 1" --expected "Contador 1" --actual "Contador continua 2" \
  --severity-rationale "Informação incorreta na navegação; o carrinho em si está correto." --priority-rationale "Cosmético funcional." --rationale "Contador não é recalculado na remoção."

# ---------------- Cupom e Checkout
F --kind defect --severity critical --priority P1 --title "Compra é concluída sem créditos suficientes e o saldo fica negativo" --reqs REQ-018 --scenarios SCN-018 --executions EXE-018 \
  --steps "1. Conta com 1000 créditos  2. Comprar a Camiseta Edição Limitada (1.299,00)  3. Finalizar" --expected "Compra recusada" --actual "Pedido criado; saldo -299" \
  --severity-rationale "Venda sem pagamento: perda financeira direta e saldo negativo, sem contorno." \
  --priority-rationale "Bloqueia a liberação." --rationale "Validação de saldo ausente no checkout."
F --kind defect --severity critical --priority P1 --title "Cupom QA10 concede 5% em vez de 10%" --reqs REQ-013 --scenarios SCN-013 --executions EXE-013 \
  --steps "1. Subtotal 39,90  2. Aplicar QA10" --expected "Desconto 3,99" --actual "Desconto 2,00" \
  --severity-rationale "Valor cobrado diferente do anunciado em toda compra com o cupom (dinheiro calculado errado; exposição a reclamações de consumidor)." \
  --priority-rationale "Promoção ativa; corrigir antes da liberação." --rationale "Percentual aplicado diferente do cadastrado."
F --kind defect --severity high --priority P1 --title "Cupom vencido (PROMOEXPIRADA) é aceito" --reqs REQ-014 --scenarios SCN-014 --executions EXE-014 \
  --steps "1. Aplicar PROMOEXPIRADA (validade 31/12/2023)" --expected "Cupom recusado" --actual "Aplicado com 20% de desconto" \
  --severity-rationale "Desconto indevido para qualquer pessoa que conheça o código; perda financeira limitada ao percentual do cupom." \
  --priority-rationale "Exploração trivial; corrigir antes da liberação." --rationale "Validade não é verificada."
F --kind defect --severity high --priority P2 --title "Remover o cupom não remove o desconto" --reqs REQ-017 --scenarios SCN-017 --executions EXE-017 \
  --steps "1. Aplicar QA10  2. Remover o cupom" --expected "Desconto 0 e total igual ao subtotal" --actual "Desconto continua aplicado" \
  --severity-rationale "Total final errado após uma ação comum; o valor indevido é limitado ao do cupom já concedido (por isso alta, e não crítica)." \
  --priority-rationale "Próximo ciclo; vira P1 se for possível acumular com outro cupom (não testado)." --rationale "Estado do desconto não é limpo na remoção."
F --kind defect --severity low --priority P3 --title "Cupom em letras minúsculas não é reconhecido" --reqs REQ-015 --scenarios SCN-015 --executions EXE-015 \
  --steps "1. Aplicar qa10" --expected "Cupom aplicado" --actual "Nada acontece" --severity-rationale "Contorno simples (digitar em maiúsculas)." \
  --priority-rationale "Baixo impacto, mas soma com a falta de mensagem (REQ-016)." --rationale "Comparação sensível a maiúsculas."
F --kind defect --severity low --priority P3 --title "Cupom inexistente não exibe nenhuma mensagem" --reqs REQ-016 --scenarios SCN-016 --executions EXE-016 \
  --steps "1. Aplicar CUPOMQUENAOEXISTE" --expected "Mensagem de código não encontrado" --actual "Nenhuma mensagem; nada muda" \
  --severity-rationale "Usuário fica sem retorno; sem impacto financeiro." --priority-rationale "UX." --rationale "Erro silencioso."

# ---------------- Meus Pedidos
F --kind defect --tags security --severity high --priority P1 --title "Pedido de uma conta aparece em Meus Pedidos de outra conta" --reqs REQ-020 --scenarios SCN-020 --executions EXE-020 \
  --steps "1. Conta A finaliza um pedido  2. Sai  3. Conta B abre Meus Pedidos" --expected "Pedido da conta A não aparece" --actual "O pedido da conta A aparece para a conta B" \
  --severity-rationale "Exposição de dados de compra entre contas (privacidade). Alta e não crítica: limitado ao mesmo navegador nesta aplicação." \
  --priority-rationale "Privacidade; corrigir antes da liberação." --rationale "Vulnerabilidade comprovada; mesma causa provável do carrinho compartilhado (dados não associados à conta)."
F --kind defect --severity medium --priority P2 --title "Pedido mostra o subtotal em vez do total pago com cupom" --reqs REQ-022 --scenarios SCN-022 --executions EXE-022 \
  --steps "1. Comprar a Mochila (149,90) com BEMVINDO15  2. Abrir Meus Pedidos" --expected "R$ 127,42" --actual "R$ 149,90" \
  --severity-rationale "Registro financeiro exibido errado para o cliente; o valor debitado está correto." \
  --priority-rationale "Gera dúvida e contestação; próximo ciclo." --rationale "A lista usa o subtotal."
F --kind defect --severity low --priority P3 --title "Pedidos aparecem do mais antigo para o mais recente" --reqs REQ-021 --scenarios SCN-021 --executions EXE-021 \
  --steps "1. Abrir Meus Pedidos" --expected "Mais recente primeiro" --actual "Ordem crescente de data" --severity-rationale "Usabilidade." --priority-rationale "Baixo impacto." --rationale "Ordenação invertida."
F --kind defect --severity low --priority P3 --title "Filtro de status 'Entregue' mostra pedidos com outros status" --reqs REQ-023 --scenarios SCN-023 --executions EXE-023 \
  --steps "1. Meus Pedidos  2. Filtrar por Entregue" --expected "Somente pedidos Entregue" --actual "Inclui pedido Enviado (PED-1003)" --severity-rationale "Informação de acompanhamento incorreta, sem efeito financeiro." \
  --priority-rationale "Baixo impacto." --rationale "Filtro com critério diferente do status exibido."

# ---------------- Área Administrativa
F --kind defect --tags security --severity high --priority P1 --title "Cliente e usuário sem permissão acessam a área administrativa pela URL" --reqs REQ-024 --scenarios SCN-024,SCN-025 --executions EXE-024,EXE-025 \
  --steps "1. Entrar como cliente (ou sem permissão)  2. Digitar /admin" --expected "Acesso negado" --actual "Painel administrativo completo, com botões de editar e excluir" \
  --severity-rationale "Escalada de privilégio na interface. Alta e não crítica porque a execução não demonstrou o cliente salvando uma alteração; se salvar, vira crítica." \
  --priority-rationale "Controle de acesso administrativo; corrigir antes da liberação." --rationale "Vulnerabilidade comprovada (acesso). Próximo passo: verificar se a edição feita por cliente persiste."
F --kind defect --severity high --priority P1 --title "Preço editado pelo administrador não chega aos clientes" --reqs REQ-025 --scenarios SCN-026 --executions EXE-026 \
  --steps "1. Admin altera o preço da Caneca Café e Bugs para 33,33  2. Cliente abre a loja" --expected "R$ 33,33" --actual "R$ 29,90" \
  --severity-rationale "O catálogo administrado não controla o que é vendido; preços e promoções ficam fora de controle." \
  --priority-rationale "Função central do admin; antes da liberação." --rationale "Alteração não propagada para a vitrine."
F --kind defect --severity high --priority P2 --title "Preço negativo é salvo no cadastro de produto" --reqs REQ-026 --scenarios SCN-027 --executions EXE-027 \
  --steps "1. Editar produto com preço -10  2. Salvar" --expected "Valor recusado" --actual "Salvo; listagem mostra -R$ 10,00" \
  --severity-rationale "Permite produto com preço negativo (crédito para o comprador). Alta e não crítica porque exige acesso de administrador e, hoje, a alteração não chega à vitrine (ver defeito anterior)." \
  --priority-rationale "Vira P1 quando a propagação admin → cliente for corrigida." --rationale "Validação de faixa ausente."
F --kind defect --severity medium --priority P2 --title "Produto marcado como esgotado continua no carrinho do cliente" --reqs REQ-029 --scenarios SCN-030 --executions EXE-030 \
  --steps "1. Cliente adiciona a Caneca Testado em Produção  2. Admin marca como esgotado  3. Cliente abre o carrinho" --expected "Item removido" --actual "Item continua no carrinho" \
  --severity-rationale "Permite vender item indisponível; depende do checkout validar o estoque (não verificado)." --priority-rationale "Próximo ciclo." --rationale "Integração admin → carrinho ausente."
F --kind defect --severity medium --priority P2 --title "Exclusão de produto acontece sem confirmação" --reqs REQ-030 --scenarios SCN-031 --executions EXE-031 \
  --steps "1. Clicar no ícone de excluir de um produto" --expected "Pedido de confirmação" --actual "Produto excluído imediatamente" \
  --severity-rationale "Perda de dado do catálogo por um clique acidental, sem desfazer." --priority-rationale "Próximo ciclo." --rationale "Ação destrutiva sem proteção."
F --kind defect --severity low --priority P3 --title "Campo de estoque aceita letras" --reqs REQ-027 --scenarios SCN-028 --executions EXE-028 \
  --steps "1. Editar produto  2. Digitar abc no estoque" --expected "Somente números" --actual "Aceita 'abc'" --severity-rationale "Validação de entrada; impacto depende do salvamento (não verificado)." \
  --priority-rationale "Baixo impacto." --rationale "Campo type=text sem filtro."
F --kind defect --severity low --priority P3 --title "Painel resumo não atualiza após alterar o estoque" --reqs REQ-031 --scenarios SCN-032 --executions EXE-032 \
  --steps "1. Marcar a Mochila como esgotada" --expected "Sem estoque: 3" --actual "Sem estoque: 2" --severity-rationale "Indicador desatualizado para o administrador." --priority-rationale "Baixo impacto." --rationale "Resumo não recalculado."

$QA run phase triage done --run "$RUN" --notes "27 defeitos: 3 críticos, 8 altos, 8 médios, 8 baixos; 3 vulnerabilidades comprovadas (segurança)."

R() { $QA recommend --run "$RUN" "$@" > /dev/null; }
R --text "Bloquear a liberação até corrigir os 3 defeitos críticos de dinheiro (total do carrinho, compra sem saldo, cupom QA10) e os acessos indevidos (área admin por URL, carrinho e pedidos entre contas)." --basis REQ-009,REQ-018,REQ-013,REQ-024,REQ-011,REQ-020
R --text "Associar carrinho e pedidos à conta logada resolve duas falhas de privacidade de uma vez (mesma causa provável)." --basis REQ-011,REQ-020
R --text "Antes de corrigir o preço negativo, corrigir a propagação admin → cliente; na ordem inversa, o preço negativo passa a chegar à vitrine." --basis REQ-025,REQ-026
R --text "Risco residual: o cliente na área admin só foi verificado visualmente; testar se uma edição salva por cliente persiste. Somente Chromium foi usado nesta execução." --basis REQ-024,SCN-024,SCN-025
